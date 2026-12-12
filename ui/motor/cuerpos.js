// Los cuerpos de un proyecto: todo lo que ocupa lugar, lo corte la CNC o no.
//
// Hasta ahora un proyecto era solo piezas planas de UN material y UN grueso, porque eso es lo que corta la router. Pero una
// repisa de verdad puede llevar una barra de fierro, y un encaje con tarugos lleva tarugos. Esas cosas no se cortan en la
// máquina, y sin ellas el dibujo queda mentiroso: dos tablas flotando en el aire.
//
// Un «cuerpo» es la forma común: un contorno plano, cuánto se estira (su grueso, o el largo de una barra), dónde va y de qué
// es. El visor 3D, el dibujo en líneas y la revisión del encaje trabajan sobre cuerpos, así que una barra entra en un agujero
// con la misma cuenta con que una espiga entra en su caja.
//
// Tres orígenes:
//   · las piezas de la receta (`piezas` + `ensamble`): lo que corta la CNC;
//   · los `extras` de la receta: lo que NO corta la CNC (una barra, un tubo, un listón), con su forma y sus medidas;
//   · `cuerpos` sueltos, solo en las muestras de la interfaz (ui/motor/muestras.js): un tornillo, la idea de una silla,
//     la pared de donde cuelga una repisa.
//
// Las formas y los materiales de los extras son los mismos de bin/receta_formato.py (FORMAS_EXTRA, MATERIALES_EXTRA), y
// pruebas/test_app.py revisa que digan lo mismo.
//
// Expone globalThis.TallaCuerpos. En Node: require("ui/motor/geometria.js") primero.
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const C = {};

  //: Las formas de lo que no corta la CNC, con las medidas de su sección, en orden. El largo va aparte.
  C.FORMAS = {
    "barra-redonda": ["diametro"],
    "tubo-redondo": ["diametro", "pared"],
    "tubo-cuadrado": ["lado", "pared"],
    pletina: ["ancho", "espesor"],
    angulo: ["lado", "espesor"],
    "varilla-roscada": ["diametro"],
    "palo-redondo": ["diametro"],
    liston: ["ancho", "alto"],
    tablero: ["ancho", "espesor"],
  };
  //: De qué puede ser, y qué formas vienen en ese material. Un «palo» de acero es una barra: no se ofrece dos veces.
  C.MATERIALES = {
    acero: ["barra-redonda", "tubo-redondo", "tubo-cuadrado", "pletina", "angulo", "varilla-roscada"],
    aluminio: ["barra-redonda", "tubo-redondo", "tubo-cuadrado", "pletina", "angulo"],
    bronce: ["barra-redonda", "tubo-redondo", "pletina"],
    madera: ["palo-redondo", "liston", "tablero"],
  };
  //: Cómo llega un extra a su largo. No existe «cnc»: una router de madera no corta fierro, y un palo redondo no se puede
  //: sujetar plano en la mesa. Lo que la persona no puede cortar va «entero», del largo que ya tiene.
  C.CORTES = ["mano", "entero"];

  const rad = (g) => (g * Math.PI) / 180;

  /**
   * El paso de lo local al espacio del mueble de un cuerpo, con su giro ya calculado: una función (p, z) => [x, y, z].
   * Sirve para mover miles de puntos del mismo cuerpo (A.sePisan). Es la misma cuenta de C.puntoGlobal, en el mismo orden:
   * da los mismos números.
   */
  C.aGlobal = function (pos, rot) {
    const [rx, ry, rz] = (rot || [0, 0, 0]).map(rad);
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    return function (p, z) {
      let [x, y, w] = [p[0], p[1], z];
      let t = y * cx - w * sx;
      w = y * sx + w * cx;
      y = t;
      t = x * cy + w * sy;
      w = -x * sy + w * cy;
      x = t;
      t = x * cz - y * sz;
      y = x * sz + y * cz;
      x = t;
      return [x + pos[0], y + pos[1], w + pos[2]];
    };
  };
  /** Un punto local (x, y en el contorno; z en lo que se estira) puesto en el espacio del mueble: T · Rz · Ry · Rx. */
  C.puntoGlobal = (p, z, pos, rot) => C.aGlobal(pos, rot)(p, z);
  /** Un punto del espacio del mueble llevado al espacio local de un cuerpo: [x, y, z]. Es el inverso de puntoGlobal. */
  C.puntoLocal = function (p, pos, rot) {
    const [rx, ry, rz] = (rot || [0, 0, 0]).map(rad);
    let x = p[0] - pos[0], y = p[1] - pos[1], w = p[2] - pos[2];
    let t = x * Math.cos(rz) + y * Math.sin(rz);
    y = -x * Math.sin(rz) + y * Math.cos(rz);
    x = t;
    t = x * Math.cos(ry) - w * Math.sin(ry);
    w = x * Math.sin(ry) + w * Math.cos(ry);
    x = t;
    t = y * Math.cos(rx) + w * Math.sin(rx);
    w = -y * Math.sin(rx) + w * Math.cos(rx);
    y = t;
    return [x, y, w];
  };
  /** Una dirección local girada (sin trasladar): para las normales. */
  C.direccion = (d, rot) => C.puntoGlobal([d[0], d[1]], d[2], [0, 0, 0], rot);

  const circulo = (r, cx, cy) => [["M", (cx || 0) + r, cy || 0], ["A", r, r, 0, 1, 1, (cx || 0) - r, cy || 0],
    ["A", r, r, 0, 1, 1, (cx || 0) + r, cy || 0], ["Z"]];
  const rect = (a, b, x, y) => [["M", x, y], ["L", x + a, y], ["L", x + a, y + b], ["L", x, y + b], ["Z"]];
  C.circulo = circulo;
  C.rect = (a, b, x, y) => rect(a, b, x || 0, y || 0);

  /**
   * La sección de un extra, centrada en el origen: {contorno, huecos}. El extra se estira a lo largo de +z.
   * Devuelve null si la forma no existe o las medidas no alcanzan para dibujarla.
   */
  C.seccion = function (forma, medidas) {
    const m = Array.isArray(medidas) ? medidas.map(Number) : [];
    const n = (C.FORMAS[forma] || []).length;
    if (!n || m.length !== n || !m.every((x) => Number.isFinite(x) && x > 0)) return null;
    switch (forma) {
      case "barra-redonda": case "varilla-roscada": case "palo-redondo":
        return { contorno: circulo(m[0] / 2), huecos: [] };
      case "tubo-redondo":
        if (m[1] * 2 >= m[0]) return null;
        return { contorno: circulo(m[0] / 2), huecos: [circulo(m[0] / 2 - m[1])] };
      case "tubo-cuadrado":
        if (m[1] * 2 >= m[0]) return null;
        return { contorno: rect(m[0], m[0], -m[0] / 2, -m[0] / 2),
                 huecos: [rect(m[0] - 2 * m[1], m[0] - 2 * m[1], -m[0] / 2 + m[1], -m[0] / 2 + m[1])] };
      case "pletina": case "liston": case "tablero":
        return { contorno: rect(m[0], m[1], -m[0] / 2, -m[1] / 2), huecos: [] };
      case "angulo": {
        if (m[1] >= m[0]) return null;
        const l = m[0], e = m[1], o = -l / 2;      // centrado en su caja, como las demás formas
        return { contorno: [["M", o, o], ["L", o + l, o], ["L", o + l, o + e], ["L", o + e, o + e], ["L", o + e, o + l],
          ["L", o, o + l], ["Z"]], huecos: [] };
      }
      default: return null;
    }
  };

  /** Lo que mide la sección de un extra, a lo ancho y a lo alto: para saber por qué agujero pasa. */
  C.anchoSeccion = function (forma, medidas) {
    const m = (medidas || []).map(Number);
    if (forma === "pletina" || forma === "liston" || forma === "tablero") return [m[0], m[1]];
    return [m[0], m[0]];
  };

  const sinAdornos = new WeakMap();
  /** Los huecos de una pieza más sus calados y los recortes de sus componentes comprados (ui/motor/adornos.js). La misma lista mientras la pieza no cambie. */
  function huecosDe(p) {
    const Ad = globalThis.TallaAdornos;
    const calados = Ad ? Ad.calados(p) : [];
    if (!calados.length) return p.huecos || [];
    if (!sinAdornos.has(p)) sinAdornos.set(p, [...(p.huecos || []), ...calados]);
    return sinAdornos.get(p);
  }
  C.huecosDe = huecosDe;

  /**
   * Las marcas de los grabados de una receta, como cuerpos muy delgados puestos sobre la cara de arriba de su pieza. Son
   * solo para mirar (el 3D): un grabado no ocupa lugar ni cambia cómo encaja nada, así que no van en `C.de`.
   * Un dibujo calcado se ve con sus huecos: el centro de una «O» queda hueco, y lo que hay adentro de él se ve de nuevo.
   */
  C.marcas = function (receta) {
    const ms = [], Ad = globalThis.TallaAdornos;
    if (!Ad || !receta || typeof receta !== "object") return ms;
    const piezas = new Map();
    for (const p of Array.isArray(receta.piezas) ? receta.piezas : []) {
      if (p && p.id && (Array.isArray(p.adornos) || Array.isArray(p.calcos))) piezas.set(p.id, p);
    }
    const adentro = (h, g) => { const q = G.leerContorno(h.contorno)[0]; return !!q && G.dentro(q, G.leerContorno(g.contorno)); };
    for (const e of Array.isArray(receta.ensamble) ? receta.ensamble : []) {
      const p = e && Array.isArray(e.pos) && piezas.get(e.pieza);
      if (!p) continue;
      const grueso = p.grueso > 0 ? p.grueso : G.materialDe(receta, p).grueso || 15, rot = e.rot || [0, 0, 0];
      const gs = Ad.grabados(p);
      for (const g of gs) {
        if (g.hondo % 2) continue;                      // el hueco de una parte de un calco: va con la parte que lo rodea
        const huecos = g.calco === undefined ? []
          : gs.filter((h) => h.calco === g.calco && h.hondo === g.hondo + 1 && adentro(h, g)).map((h) => h.contorno);
        ms.push({ id: e.pieza, copia: e.copia || 0, contorno: g.contorno, huecos, grueso: C.MARCA,
          pos: C.puntoGlobal([0, 0], grueso - C.MARCA * 0.2, e.pos, rot), rot, explota: e.explota || [0, 0, 0],
          material: "grabado", cnc: false, clase: "grabado" });
      }
    }
    return ms;
  };
  //: Lo que mide de alto la marca de un grabado en el 3D, en mm. No es su profundidad: es para que se vea.
  C.MARCA = 0.4;

  /**
   * Todos los cuerpos de una receta, cada copia en su lugar.
   * [{id, copia, contorno, huecos, grueso, pos, rot, explota, material, cnc, clase}]
   * `cnc` dice si lo corta la máquina; `clase` es solo para el dibujo (un tornillo, la cola, una idea).
   * Nunca lanza: lo que no se entiende se salta.
   */
  C.de = function (receta) {
    const cs = [];
    if (!receta || typeof receta !== "object") return cs;
    const mat = receta.material || {};
    const piezas = new Map();
    for (const p of Array.isArray(receta.piezas) ? receta.piezas : []) if (p && p.id) piezas.set(p.id, p);
    const extras = new Map();
    for (const x of Array.isArray(receta.extras) ? receta.extras : []) if (x && x.id) extras.set(x.id, x);
    for (const e of Array.isArray(receta.ensamble) ? receta.ensamble : []) {
      if (!e || !Array.isArray(e.pos)) continue;
      const base = { id: e.pieza, copia: e.copia || 0, pos: e.pos, rot: e.rot || [0, 0, 0], explota: e.explota || [0, 0, 0] };
      const p = piezas.get(e.pieza);
      if (p) {
        // Un calado de la capa creativa atraviesa la pieza: para todo lo que mira el cuerpo (el 3D, el dibujo, si dos piezas
        // se pisan) es un hueco más. La receta los guarda aparte porque a un hueco le llega una espiga y a un calado no.
        // Cada pieza con su material y su grueso (G.materialDe). Una muestra pone el tipo y el grueso directo en la pieza.
        const md = G.materialDe(receta, p);
        cs.push({ ...base, contorno: p.contorno, huecos: huecosDe(p), grueso: p.grueso > 0 ? p.grueso : md.grueso || 15,
          material: md.clave ? md.tipo : p.material || md.tipo || "mdf", cnc: true, clase: p.clase || "" });
        continue;
      }
      const x = extras.get(e.pieza);
      const s = x && C.seccion(x.forma, x.medidas);
      if (s && x.largo > 0) {
        cs.push({ ...base, contorno: s.contorno, huecos: s.huecos, grueso: x.largo, material: x.material, cnc: false,
          clase: "extra", forma: x.forma });
      }
    }
    // Los cuerpos sueltos de una muestra: ya vienen con todo.
    for (const c of Array.isArray(receta.cuerpos) ? receta.cuerpos : []) {
      if (!c || !Array.isArray(c.contorno) || !Array.isArray(c.pos)) continue;
      cs.push({ id: c.id || "cuerpo", copia: c.copia || 0, contorno: c.contorno, huecos: c.huecos || [],
        grueso: c.grueso > 0 ? c.grueso : 1, pos: c.pos, rot: c.rot || [0, 0, 0], explota: c.explota || [0, 0, 0],
        material: c.material || mat.tipo || "mdf", cnc: false, clase: c.clase || "herraje" });
    }
    return cs;
  };

  /**
   * ¿Ese punto del espacio del mueble cae dentro del material de este cuerpo? Un hueco es vacío: ahí no hay material.
   * `margen` (mm) deja fuera lo que queda pegado a las dos caras: sirve para que dos piezas que solo se tocan no cuenten.
   */
  C.contiene = function (c, p, margen) {
    const m = margen || 0, l = C.puntoLocal(p, c.pos, c.rot);
    if (l[2] < m || l[2] > c.grueso - m) return false;
    // Con el índice de cada contorno (G.dentroDe): A.sePisan pregunta miles de veces por el mismo cuerpo.
    const en = c._en || (c._en = G.dentroDe(G.leerContorno(c.contorno)));
    if (!en(l)) return false;
    const hs = c._enHuecos || (c._enHuecos = (c.huecos || []).map((h) => G.dentroDe(G.leerContorno(h))));
    return !hs.some((h) => h(l));
  };

  /** La caja envolvente de un cuerpo en el espacio del mueble: {min, max}. */
  C.caja = function (c) {
    const pts = G.leerContorno(c.contorno), aGlobal = C.aGlobal(c.pos, c.rot);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const q of pts) {
      for (const z of [0, c.grueso]) {
        const g = aGlobal(q, z);
        for (let i = 0; i < 3; i++) {
          if (g[i] < min[i]) min[i] = g[i];
          if (g[i] > max[i]) max[i] = g[i];
        }
      }
    }
    return { min, max };
  };

  globalThis.TallaCuerpos = C;
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})();
