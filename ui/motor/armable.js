// ¿Esta receta se puede armar de verdad? La segunda capa de validación de Talla.
//
// La primera (bin/receta_formato.py) revisa el FORMATO: que los campos existan, que los números estén en rango, que cada copia
// esté en el ensamble. Pasarla no significa nada sobre la pieza: una receta perfecta en formato puede tener una caja que no
// recibe ninguna espiga, un hueco fuera de la pieza o un mueble más grande que la plancha.
//
// Esto se revisa aquí, con el mismo motor que dibuja (geometria.js), y se corre ANTES de aplicar una receta que llega de la IA o
// de otra persona: si no se puede armar, no se aplica y se dice por qué. Las pruebas (pruebas/recetas.mjs) corren esto mismo
// sobre las recetas de ejemplo, así que lo que protege a la persona es lo que está probado, no una copia parecida.
//
// Expone globalThis.TallaArmable. En Node: require("ui/motor/geometria.js") primero.
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const A = {};

  const rad = (g) => (g * Math.PI) / 180;

  /** Un punto de una pieza (x, y en su contorno; z en su grueso) puesto en el espacio del mueble: modelo = T · Rz · Ry · Rx. */
  A.puntoGlobal = function (p, z, pos, rot) {
    const [rx, ry, rz] = (rot || [0, 0, 0]).map(rad);
    let [x, y, w] = [p[0], p[1], z];
    let t = y * Math.cos(rx) - w * Math.sin(rx);
    w = y * Math.sin(rx) + w * Math.cos(rx);
    y = t;
    t = x * Math.cos(ry) + w * Math.sin(ry);
    w = -x * Math.sin(ry) + w * Math.cos(ry);
    x = t;
    t = x * Math.cos(rz) - y * Math.sin(rz);
    y = x * Math.sin(rz) + y * Math.cos(rz);
    x = t;
    return [x + pos[0], y + pos[1], w + pos[2]];
  };

  /** La caja envolvente de una copia, en el espacio del mueble. */
  A.caja = function (pieza, grueso, pos, rot) {
    const pts = G.leerContorno(pieza.contorno);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const q of pts) {
      for (const z of [0, grueso]) {
        const g = A.puntoGlobal(q, z, pos, rot);
        for (let i = 0; i < 3; i++) {
          min[i] = Math.min(min[i], g[i]);
          max[i] = Math.max(max[i], g[i]);
        }
      }
    }
    return { min, max };
  };

  /** El radio de la fresa que nombra una operación, sacado de su id («recta-6» → 3). Una fresa que no se entiende cuenta 0. */
  const radioDe = (id) => {
    const m = /^(?:recta|espiral|compresion|broca|avellanador|grabador)-(\d+(?:\.\d+)?)$/.exec(String(id || ""));
    return m ? Number(m[1]) / 2 : 0;
  };

  const dentroCaja = (q, c, tol) => q.every((v, i) => v >= c.min[i] - tol && v <= c.max[i] + tol);

  /** Un problema: la frase en español (que es su clave de traducción) y sus valores. La interfaz hace Tp(frase, valores). */
  const malo = (frase, valores) => ({ frase, valores: valores || {} });
  /** La frase en español, ya con sus valores: para las pruebas y para quien no traduce. */
  A.texto = (p) => String(p.frase).replace(/\{(\w+)\}/g, (_, k) => (k in p.valores ? p.valores[k] : `{${k}}`));

  /**
   * Lista de problemas (vacía si la receta se puede armar). Cada uno es {frase, valores}: la frase en español es su clave de
   * traducción y la interfaz la arma con Tp; `A.texto(p)` la da ya armada, en español.
   * Nunca lanza: una receta rara es una receta mala.
   */
  A.revisar = function (receta) {
    const e = [];
    try {
      if (!receta || typeof receta !== "object") return [malo("la receta no es un objeto")];
      const grueso = (receta.material || {}).grueso;
      const plancha = (receta.material || {}).plancha || [];
      const piezas = Array.isArray(receta.piezas) ? receta.piezas : [];
      const ensamble = Array.isArray(receta.ensamble) ? receta.ensamble : [];
      if (!grueso || piezas.length === 0 || ensamble.length === 0) return [malo("la receta no trae piezas o material")];

      const porId = new Map();
      for (const p of piezas) {
        const nombre = p && p.id;
        let pts;
        try {
          pts = G.leerContorno(p.contorno);
        } catch {
          e.push(malo("{pieza}: no pude leer su contorno", { pieza: nombre }));
          continue;
        }
        if (pts.length < 3) {
          e.push(malo("{pieza}: el contorno no llega a tres puntos", { pieza: nombre }));
          continue;
        }
        if (Math.abs(G.area(pts)) < 1) {
          e.push(malo("{pieza}: el contorno no encierra nada", { pieza: nombre }));
          continue;
        }
        const caja = G.caja(pts);
        const [pw, ph] = plancha;
        const entra = (caja.ancho <= pw && caja.alto <= ph) || (caja.alto <= pw && caja.ancho <= ph);
        if (!entra) {
          e.push(malo("{pieza}: mide {ancho} × {alto} mm y no entra en la plancha de {pw} × {ph} mm",
            { pieza: nombre, ancho: Math.round(caja.ancho), alto: Math.round(caja.alto), pw: Math.round(pw), ph: Math.round(ph) }));
        }

        // Los huecos: dentro de la pieza y sin pisarse entre ellos.
        const huecos = (p.huecos || []).map((h) => G.leerContorno(h));
        for (let i = 0; i < huecos.length; i++) {
          const hc = G.caja(huecos[i]);
          const centro = [hc.x + hc.ancho / 2, hc.y + hc.alto / 2];
          if (!G.dentro(centro, pts)) e.push(malo("{pieza}: el hueco {n} queda fuera de la pieza", { pieza: nombre, n: i + 1 }));
          if (Math.abs(G.area(huecos[i])) < 0.5) e.push(malo("{pieza}: el hueco {n} no encierra nada", { pieza: nombre, n: i + 1 }));
          for (let j = i + 1; j < huecos.length; j++) {
            const oc = G.caja(huecos[j]);
            if (hc.x < oc.x + oc.ancho && oc.x < hc.x + hc.ancho && hc.y < oc.y + oc.alto && oc.y < hc.y + hc.alto) {
              e.push(malo("{pieza}: los huecos {a} y {b} se pisan", { pieza: nombre, a: i + 1, b: j + 1 }));
            }
          }
        }

        // El recorrido de cada operación: una fresa que baja hasta el otro lado de la plancha tiene que ir por un hueco, y por
        // UNO solo. Si el recorrido salta de un hueco al otro, en el camino corta el macizo que había entre ellos y la pieza
        // queda con una ranura abierta de lado a lado. Eso no se ve en el dibujo de la pieza, porque los huecos dicen una cosa
        // y el recorrido corta otra: por eso se revisa aquí.
        for (const [k, o] of (p.operaciones || []).entries()) {
          const ruta = Array.isArray(o.ruta) ? o.ruta : null;
          if (!ruta || ruta.length < 1) continue;
          const radio = radioDe(o.fresa);
          const pasa = (o.profundidad || 0) >= grueso - 0.05;
          if (pasa) {
            let cual = -1, salta = false;
            for (const q of ruta) {
              const i = huecos.findIndex((h) => {
                const c = G.caja(h);
                return q[0] >= c.x + radio - 0.05 && q[0] <= c.x + c.ancho - radio + 0.05
                    && q[1] >= c.y + radio - 0.05 && q[1] <= c.y + c.alto - radio + 0.05;
              });
              if (i < 0) { cual = -2; break; }
              if (cual >= 0 && i !== cual) { salta = true; break; }
              cual = i;
            }
            if (cual === -2) {
              e.push(malo("{pieza}: la operación {n} atraviesa la plancha fuera de un hueco, así que corta el macizo",
                { pieza: nombre, n: k + 1 }));
            } else if (salta) {
              e.push(malo("{pieza}: la operación {n} atraviesa la plancha saltando de un hueco a otro, y en el camino los une",
                { pieza: nombre, n: k + 1 }));
            }
          } else {
            for (const q of ruta) {
              if (!G.dentro(q, pts)) {
                e.push(malo("{pieza}: la operación {n} sale del borde de la pieza", { pieza: nombre, n: k + 1 }));
                break;
              }
            }
          }
        }

        // La malla: si no se puede construir, no se puede dibujar ni cortar.
        const v = G.extruir({ contorno: p.contorno, huecos: p.huecos, grueso });
        if (!v.length || v.length % G.POR_VERTICE !== 0) e.push(malo("{pieza}: no pude armar su forma en 3D", { pieza: nombre }));
        else if (!Array.prototype.every.call(v, Number.isFinite)) e.push(malo("{pieza}: su forma en 3D tiene números imposibles", { pieza: nombre }));
        porId.set(nombre, { pieza: p, pts });
      }
      if (e.length) return e;

      // El ensamble: cada copia en su lugar, y ninguna encima de otra.
      const cuerpos = [];
      for (const x of ensamble) {
        const d = porId.get(x.pieza);
        if (!d) continue;
        cuerpos.push({ e: x, pieza: d.pieza, caja: A.caja(d.pieza, grueso, x.pos, x.rot) });
      }
      for (let i = 0; i < cuerpos.length; i++) {
        for (let j = i + 1; j < cuerpos.length; j++) {
          const a = cuerpos[i].e, b = cuerpos[j].e;
          if (a.pos[0] === b.pos[0] && a.pos[1] === b.pos[1] && a.pos[2] === b.pos[2]
              && JSON.stringify(a.rot || [0, 0, 0]) === JSON.stringify(b.rot || [0, 0, 0])) {
            e.push(malo("«{a}» y «{b}» están puestas en el mismo lugar", { a: a.pieza, b: b.pieza }));
          }
        }
      }

      // Lo que de verdad importa: cada caja recibe su espiga. El centro del hueco, a media altura de su pieza, tiene que caer
      // dentro de otra pieza del mueble. Si no, el encaje no existe y el mueble no se arma.
      if (receta.union !== "pegado") {
        for (const c of cuerpos) {
          for (const [i, h] of (c.pieza.huecos || []).entries()) {
            const hc = G.caja(G.leerContorno(h));
            const centro = A.puntoGlobal([hc.x + hc.ancho / 2, hc.y + hc.alto / 2], grueso / 2, c.e.pos, c.e.rot);
            const pasa = cuerpos.some((o) => o !== c && o.e.pieza !== c.e.pieza && dentroCaja(centro, o.caja, 0.01));
            if (!pasa) e.push(malo("{pieza}: la caja {n} no recibe ninguna espiga", { pieza: c.e.pieza, n: i + 1 }));
          }
        }
      }

      // El armado: pasos en orden y piezas que existen.
      (receta.armado || []).forEach((a, i) => {
        if (a.paso !== i + 1) e.push(malo("el paso {n} del armado está numerado {dice}", { n: i + 1, dice: a.paso }));
        for (const p of a.piezas || []) if (!porId.has(p)) e.push(malo("el paso {n} nombra «{pieza}», que no existe", { n: a.paso, pieza: p }));
      });
      // Si el armado dice qué pieza va en algún paso, tiene que decirlo de todas: una pieza que no se nombra en ningún paso no
      // aparece nunca al mirar el armado paso a paso, y quien arma no se entera de dónde va. Un armado sin ninguna pieza
      // nombrada («lija el canto», «pégalo a la reja») es otra cosa y se deja pasar.
      const nombradas = new Set((receta.armado || []).flatMap((a) => a.piezas || []));
      if (nombradas.size) {
        for (const p of porId.keys()) if (!nombradas.has(p)) e.push(malo("ningún paso del armado dice dónde va «{pieza}»", { pieza: p }));
      }
    } catch (ex) {
      e.push(malo("no pude revisar la receta: {detalle}", { detalle: (ex && ex.message) || "error" }));
    }
    return e;
  };

  globalThis.TallaArmable = A;
  if (typeof module !== "undefined" && module.exports) module.exports = A;
})();
