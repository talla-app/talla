/**
 * arregla — lo que Talla arregla sola en un diseño, sin volver a preguntarle a la IA. Sin librerías.
 *
 * Un diseño de la IA demora minutos. Devolvérselo por algo que tiene UNA sola respuesta correcta es perder esos minutos, y
 * a veces ni siquiera puede arreglarlo: si la app le dijo «usa la fresa de 6» y el encaje mide 5, la IA no tiene salida.
 * Aquí va lo que se resuelve con cuentas, y solo eso. Ningún arreglo cambia la forma de una pieza:
 *
 *   · la profundidad de lo que atraviesa: el contorno de una pieza y el corte de un hueco bajan el grueso del material;
 *   · la fresa y la pasada de lo que atraviesa: las elige ui/motor/fresas.js, no la IA, y se elige mirando el diseño de
 *     verdad. Si la fresa de siempre no entra en un encaje o en un rincón, se prueba la que sigue hacia abajo y gana la
 *     más gruesa con la que el plan de corte (ui/motor/corte.js) no encuentra nada que no pueda cortar;
 *   · con «varias fresas» (lo elige la persona; por omisión es una sola): si el diseño obligó a bajar a una fresa fina,
 *     las piezas que no tienen nada fino vuelven a la fresa de siempre, que corta más rápido. Son dos fresas y más
 *     programas, con un cambio de fresa entre uno y otro;
 *   · la forma de la fresa en una ranura que no atraviesa: ahí el diámetro ES el ancho de la ranura y no se toca, pero la
 *     forma (cuántos filos, hacia dónde saca la viruta) es la del material;
 *   · el alivio de una caja con esquinas vivas: hueso de perro, que es lo que el pedido le dice a la IA;
 *   · los puentes de un contorno que trae menos de dos;
 *   · los números de los pasos del armado, y los nombres de pieza que no existen.
 *
 * Lo que NO arregla: nada que haya que decidir (dónde va una pieza que ningún paso nombra, qué hacer con una caja sin
 * espiga, cómo acortar una pieza que no cabe). Eso vuelve a la IA, o lo decide la persona.
 *
 * Devuelve la receta arreglada (una copia) y la lista de lo que hizo, para decirlo: nada se cambia a escondidas.
 */
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const Fr = () => globalThis.TallaFresas;
  const Co = () => globalThis.TallaCorte;
  const Le = () => globalThis.TallaLecciones;
  const R = {};

  //: Lo que se arregla cambiando de fresa: las lecciones de ui/motor/lecciones.js que dependen del diámetro o de su forma.
  R.DE_LA_FRESA = ["fresa", "esquina", "fresa-no-entra"];
  //: Cada cuántos milímetros de contorno va un puente, y entre cuántos se queda.
  R.PUENTE_CADA = 250;
  R.PUENTES = [2, 8];

  const copia = (x) => JSON.parse(JSON.stringify(x));
  const esRuta = (o) => o.tipo === "contorno" || o.tipo === "cajera" || o.tipo === "ranura";
  const pts = (c) => { try { return G.leerContorno(c); } catch { return []; } };

  /** ¿La operación corta de lado a lado? El contorno de la pieza, un contorno por dentro, y la cajera o ranura de un hueco. */
  function atraviesa(o, huecos) {
    if (o.tipo === "contorno") return (o.lado || "fuera") !== "encima";
    if (o.tipo !== "cajera" && o.tipo !== "ranura") return false;
    const ruta = Array.isArray(o.ruta) ? o.ruta : [];
    return ruta.length > 0 && huecos.some((h) => h.length >= 3 && ruta.every((p) => Array.isArray(p) && G.dentro(p, h)));
  }
  const perimetro = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + Math.hypot(b[0] - a[0], b[1] - a[1]); }, 0);

  /** Los problemas de la receta que dependen de la fresa, contados: los del plan de corte y los de fresas.js. */
  function pegas(receta, opc) {
    const L = Le(), C = Co(), F = Fr();
    const de = (ps) => ps.filter((p) => p.gravedad === "bloquea" && R.DE_LA_FRESA.includes(L.de(p))).length;
    return de(C.plan(receta, opc && opc.tablas && opc.tablas.length ? { tablas: opc.tablas } : undefined).problemas) + de(F.revisar(receta));
  }

  /**
   * Pone en cada operación que atraviesa la fresa de `d` mm que corresponde al material, con su pasada. Devuelve cuántas
   * operaciones cambió, o -1 si para ese diámetro no hay fresa que sirva (no existe en esa forma, o no llega al fondo).
   */
  function ponerFresa(receta, d, clave) {
    const F = Fr();
    let cambios = 0;
    for (const p of receta.piezas) {
      // Con varios materiales, solo las piezas de ese material (`clave`): cada material va con su fresa.
      const m = G.materialDe(receta, p);
      if (clave !== undefined && m.clave !== clave) continue;
      const huecos = (p.huecos || []).map(pts);
      for (const o of p.operaciones || []) {
        if (!esRuta(o) || !atraviesa(o, huecos)) continue;
        const e = F.elegir(m.tipo, o.tipo, { profundidad: o.profundidad, grueso: m.grueso, ancho: d });
        if (!e || !e.corte || e.diametro > d + 1e-9) return -1;
        if (o.fresa !== e.id || o.pasada !== e.corte.pasada) cambios++;
        o.fresa = e.id;
        o.pasada = e.corte.pasada;
      }
    }
    return cambios;
  }

  /**
   * Arregla lo que tiene una sola respuesta. `opc.tablas`: las tablas del taller, si el diseño se pidió con lo que hay.
   * `opc.varias`: la persona corta con varias fresas (ver arriba).
   * {receta, arreglos: [{clave, ...datos}]}. Las claves: "hondo", "fresa", "fresa-fina", "varias", "forma", "alivio",
   * "puentes", "armado".
   * Nunca lanza: si algo no se puede leer, esa parte queda como vino y los motores dirán qué le pasa.
   */
  R.arreglar = function (receta, opc) {
    const arreglos = [];
    let r;
    try { r = copia(receta); } catch { return { receta, arreglos }; }
    try {
      const F = Fr(), m0 = r && r.material;
      if (!m0 || !F.MATERIALES[m0.tipo] || !(m0.grueso > 0) || !Array.isArray(r.piezas)) return { receta: r, arreglos };
      // Con varios materiales, cada pieza con el suyo: la base de terciado de 15 y la pantalla de acrílico de 5.
      const varios = G.variosMateriales(r);
      const deMaterial = (m) => (varios ? { material: m.tipo, grueso: m.grueso } : {});

      // 1. La profundidad de lo que atraviesa. Un hueco de la receta va de lado a lado por definición: así se dibuja.
      const hondos = new Map();
      for (const p of r.piezas) {
        const md = G.materialDe(r, p), grueso = md.grueso;
        if (!(grueso > 0)) continue;
        const huecos = (p.huecos || []).map(pts);
        for (const o of p.operaciones || []) {
          if (esRuta(o) && atraviesa(o, huecos) && Math.abs((o.profundidad || 0) - grueso) > 0.01) {
            o.profundidad = grueso;
            hondos.set(md.clave, { m: md, n: ((hondos.get(md.clave) || {}).n || 0) + 1 });
          }
        }
      }
      for (const { m, n } of hondos.values()) arreglos.push({ clave: "hondo", n, grueso: m.grueso, ...deMaterial(m) });

      // 2. La fresa de lo que atraviesa, material por material. Parte por la de siempre para ese material y ese grueso, y
      //    baja de diámetro solo si con esa el plan de corte encuentra algo que no puede cortar. Una sola fresa para todo lo
      //    de un material: un solo programa por paño.
      for (const m of G.materiales(r)) {
      if (!F.MATERIALES[m.tipo] || !(m.grueso > 0) || !r.piezas.some((p) => G.materialDe(r, p).clave === m.clave)) continue;
      const grueso = m.grueso, deEste = (p) => G.materialDe(r, p).clave === m.clave;
      const base = F.elegir(m.tipo, "contorno", { profundidad: grueso, grueso });
      // La más gruesa con que venía lo que atraviesa: «va con la de 4 y no con la de 6» se dice solo si el diseño obligó a
      // bajar de la fresa de siempre Y la receta venía con una más gruesa. Si ya venía con la fina, no hay nada que contar.
      const venia = Math.max(0, ...r.piezas.filter(deEste).flatMap((p) => {
        const huecos = (p.huecos || []).map(pts);
        return (p.operaciones || []).filter((o) => esRuta(o) && atraviesa(o, huecos)).map((o) => F.leer(o.fresa).diametro || 0);
      }));
      if (base && base.diametro) {
        const candidatos = [base.diametro, ...F.DIAMETROS.filter((d) => d < base.diametro - 1e-9).sort((a, b) => b - a)];
        let mejor = null;
        const vistos = new Set();
        for (const d of candidatos) {
          const prueba = copia(r);
          const cambios = ponerFresa(prueba, d, m.clave);
          if (cambios < 0) continue;
          const real = (prueba.piezas.filter((p) => G.materialDe(prueba, p).clave === m.clave).flatMap((p) => p.operaciones || [])
            .find((o) => o.tipo === "contorno") || {}).fresa || "";
          if (vistos.has(real)) continue;                       // dos diámetros vecinos pueden dar la misma fresa
          vistos.add(real);
          const malos = pegas(prueba, opc);
          if (!mejor || malos < mejor.malos) mejor = { d, malos, prueba, cambios, fresa: real };
          if (!malos) break;
        }
        if (mejor && mejor.cambios > 0) {
          r = mejor.prueba;
          const dReal = F.leer(mejor.fresa).diametro || mejor.d;
          const fina = dReal < base.diametro - 1e-9 && dReal < venia - 1e-9;
          arreglos.push(fina ? { clave: "fresa-fina", d: dReal, era: base.diametro, n: mejor.cambios, ...deMaterial(m) }
            : { clave: "fresa", n: mejor.cambios, ...deMaterial(m) });
        } else if (mejor) r = mejor.prueba;

        // 2b. Con varias fresas: cada pieza se prueba sola con la fresa de siempre. La que no tiene nada fino se queda
        //     con ella; las demás siguen con la fina. Nunca más de dos fresas para lo que atraviesa. Si el conjunto queda
        //     peor que con una sola, no se toca.
        const dFina = mejor ? (F.leer(mejor.fresa).diametro || mejor.d) : base.diametro;
        if (opc && opc.varias && mejor && dFina < base.diametro - 1e-9) {
          const prueba = copia(r);
          let gruesas = 0;
          const suyas = prueba.piezas.filter((p) => G.materialDe(prueba, p).clave === m.clave);
          for (const p of suyas) {
            const sola = { ...prueba, piezas: [{ ...copia(p), cantidad: 1 }], ensamble: [], armado: [], extras: [] };
            if (ponerFresa(sola, base.diametro) <= 0 || pegas(sola)) continue;
            p.operaciones = sola.piezas[0].operaciones;
            gruesas++;
          }
          if (gruesas && gruesas < suyas.length && pegas(prueba, opc) <= mejor.malos) {
            r = prueba;
            arreglos.push({ clave: "varias", n: gruesas, gruesa: base.diametro, fina: dFina, ...deMaterial(m) });
          }
        }
      }
      }

      // 3. Una ranura o una cajera que no atraviesa: el diámetro es su ancho y se respeta; la forma es la del material.
      let formas = 0;
      for (const p of r.piezas) {
        const huecos = (p.huecos || []).map(pts);
        const md = G.materialDe(r, p);
        if (!F.MATERIALES[md.tipo]) continue;
        for (const o of p.operaciones || []) {
          if ((o.tipo !== "cajera" && o.tipo !== "ranura") || atraviesa(o, huecos)) continue;
          const era = F.leer(o.fresa);
          if (!era.diametro || !F.DIAMETROS.some((d) => Math.abs(d - era.diametro) < 1e-9)) continue;
          const e = F.elegir(md.tipo, o.tipo, { profundidad: o.profundidad, grueso: md.grueso, ancho: era.diametro });
          if (!e || !e.corte || Math.abs(e.diametro - era.diametro) > 1e-9) continue;
          const pasada = Math.min(o.pasada || e.corte.pasada, e.corte.pasada);
          if (o.fresa !== e.id || o.pasada !== pasada) formas++;
          o.fresa = e.id;
          o.pasada = pasada;
        }
      }
      if (formas) arreglos.push({ clave: "forma", n: formas });

      // 4. El alivio de las cajas con esquinas vivas. Lo dice el propio revisor de fresas: aquí no se repite su cuenta.
      let alivios = 0;
      for (const x of F.revisar(r)) {
        if (x.gravedad !== "bloquea" || !String(x.frase).includes("tiene esquinas vivas")) continue;
        const p = r.piezas.find((q) => q.id === x.valores.pieza), o = p && (p.operaciones || [])[x.valores.n - 1];
        if (o && (!o.alivio || o.alivio === "ninguno")) { o.alivio = "hueso-de-perro"; alivios++; }
      }
      if (alivios) arreglos.push({ clave: "alivio", n: alivios });

      // 5. Los puentes: un contorno con menos de dos suelta la pieza al terminar. Van según el largo del contorno.
      let puentes = 0;
      for (const p of r.piezas) {
        const o = (p.operaciones || []).find((x) => x.tipo === "contorno" && (x.lado || "fuera") === "fuera");
        if (!o || o.puentes >= 2) continue;
        const largo = perimetro(pts(p.contorno));
        o.puentes = Math.max(R.PUENTES[0], Math.min(R.PUENTES[1], Math.ceil(largo / R.PUENTE_CADA)));
        puentes++;
      }
      if (puentes) arreglos.push({ clave: "puentes", n: puentes });

      // 6. El armado: los pasos van 1, 2, 3…, y un paso no puede nombrar una pieza que no existe.
      if (Array.isArray(r.armado)) {
        const hay = new Set([...r.piezas.map((p) => p.id), ...((r.extras || []).map((x) => x.id))]);
        let pasos = 0;
        r.armado.forEach((a, i) => {
          if (!a || typeof a !== "object") return;
          if (a.paso !== i + 1) { a.paso = i + 1; pasos++; }
          if (Array.isArray(a.piezas) && a.piezas.some((id) => !hay.has(id))) { a.piezas = a.piezas.filter((id) => hay.has(id)); pasos++; }
        });
        if (pasos) arreglos.push({ clave: "armado", n: pasos });
      }
    } catch { /* lo que no se pudo arreglar queda como vino: los motores lo revisan igual */ }
    return { receta: r, arreglos };
  };

  globalThis.TallaArregla = R;
  if (typeof module !== "undefined" && module.exports) module.exports = R;
})();
