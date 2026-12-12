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
// Lo que NO corta la CNC también cuenta: una barra de fierro que cruza un agujero lo «recibe» igual que una espiga, y un
// agujero más chico que la barra es un proyecto que no se arma. Eso viene de ui/motor/cuerpos.js (extras y cuerpos sueltos).
//
// Expone globalThis.TallaArmable. En Node: require("ui/motor/geometria.js") primero, y cuerpos.js si la receta trae extras.
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const A = {};
  const Cu = () => globalThis.TallaCuerpos;      // se busca tarde: puede cargarse después de este archivo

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

  //: Cuánto material tiene que quedar, por lo menos, entre un hueco y el borde de su pieza (mm).
  A.BORDE = 2;
  //: Cuánto puede diferir del grueso del material el ancho de un hueco para que todavía tenga forma de caja, en mm.
  A.COMO_CAJA = 1;

  /** Lo más angosto de un contorno, en mm: se mide de lado a lado, perpendicular a cada uno de sus bordes, y queda el menor. */
  function angosto(pts) {
    let menor = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 1e-9) continue;
      const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      let lo = Infinity, hi = -Infinity;
      for (const q of pts) { const d = q[0] * nx + q[1] * ny; if (d < lo) lo = d; if (d > hi) hi = d; }
      if (hi - lo < menor) menor = hi - lo;
    }
    return menor;
  }
  /**
   * ¿El hueco `i` de la pieza es una caja, o una abertura?
   *
   * Una CAJA es un encaje: tiene que recibir la espiga de otra pieza. Lo es el hueco que la receta corta con su propia
   * cajera o ranura (el recorrido de la operación cae adentro), y también el que mide de ancho lo que el grueso del
   * material: tiene forma de caja aunque le falte la operación, y darlo por abertura sería dejar pasar un encaje perdido.
   * Lo demás es una ABERTURA: el ojo de un aro, una ventana, una manilla. Es parte de la forma de la pieza, se corta con
   * la fresa del contorno y no espera a nadie.
   * `grueso` es un número o la lista de los gruesos del proyecto: en una base de terciado de 15, la caja donde entra una
   * pantalla de acrílico de 5 mide 5, el grueso de la pieza que entra.
   */
  A.esCaja = function (pieza, i, grueso) {
    const h = G.leerContorno(((pieza || {}).huecos || [])[i] || []);
    if (h.length < 3) return false;
    const propia = ((pieza || {}).operaciones || []).some((o) => o && (o.tipo === "cajera" || o.tipo === "ranura")
      && Array.isArray(o.ruta) && o.ruta.length && o.ruta.every((q) => Array.isArray(q) && G.dentro(q, h)));
    const ancho = angosto(h);
    return propia || (Array.isArray(grueso) ? grueso : [grueso]).some((g) => Math.abs(ancho - g) <= A.COMO_CAJA);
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
      // Cada pieza con el grueso de su material (G.materialDe). Un hueco tiene forma de caja si mide uno de los gruesos
      // del proyecto: el de la pieza que entra, que puede ser de otro material.
      const gruesoDe = (p) => G.materialDe(receta, p).grueso || grueso;
      const gruesos = [...new Set(G.materiales(receta).map((m) => m.grueso).filter((g) => g > 0))];
      const piezas = Array.isArray(receta.piezas) ? receta.piezas : [];
      const ensamble = Array.isArray(receta.ensamble) ? receta.ensamble : [];
      if (!grueso || piezas.length === 0 || ensamble.length === 0) return [malo("la receta no trae piezas o material")];

      const porId = new Map();
      for (const p of piezas) {
        const nombre = p && p.id;
        const gp = gruesoDe(p);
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
        const [pw, ph] = G.materialDe(receta, p).plancha || plancha;     // la plancha del material de esa pieza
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
          else {
            // Entero adentro y con material alrededor. Un hueco pegado al borde es una muesca: va en el contorno. Como hueco no
            // se puede dibujar ni cortar, y lo que quedaría entre él y el borde es una astilla que se quiebra.
            const aire = huecos[i].every((q) => G.dentro(q, pts)) ? G.separacion(huecos[i], pts) : 0;
            if (aire < A.BORDE - 1e-6) {
              e.push(malo("{pieza}: el hueco {n} toca el borde o queda a menos de {mm} mm de él. Si es una muesca, va dibujada en el contorno",
                { pieza: nombre, n: i + 1, mm: A.BORDE }));
            }
          }
          if (Math.abs(G.area(huecos[i])) < 0.5) e.push(malo("{pieza}: el hueco {n} no encierra nada", { pieza: nombre, n: i + 1 }));
          for (let j = i + 1; j < huecos.length; j++) {
            // Por la forma de verdad, no por el rectángulo que la envuelve: el ojo redondo de un aro tiene esquinas
            // vacías en su rectángulo, y ahí puede ir la caja de una espiga sin tocarlo.
            const oc = G.caja(huecos[j]);
            if (!(hc.x < oc.x + oc.ancho && oc.x < hc.x + hc.ancho && hc.y < oc.y + oc.alto && oc.y < hc.y + hc.alto)) continue;
            const seTocan = G.separacion(huecos[i], huecos[j]) < G.JUNTA
              || G.dentro(huecos[j][0], huecos[i]) || G.dentro(huecos[i][0], huecos[j]);
            if (seTocan) e.push(malo("{pieza}: los huecos {a} y {b} se pisan", { pieza: nombre, a: i + 1, b: j + 1 }));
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
          const pasa = (o.profundidad || 0) >= gp - 0.05;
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
        const v = G.extruir({ contorno: p.contorno, huecos: p.huecos, grueso: gp });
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
        cuerpos.push({ e: x, pieza: d.pieza, caja: A.caja(d.pieza, gruesoDe(d.pieza), x.pos, x.rot) });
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

      // Lo que no corta la CNC: los extras de la receta (una barra, un tubo, un listón) y los cuerpos sueltos de una muestra
      // (un tornillo). Ocupan lugar igual que una pieza, así que también pueden ser lo que un hueco recibe.
      const extras = new Map();
      for (const x of Array.isArray(receta.extras) ? receta.extras : []) {
        if (!x || !x.id) continue;
        extras.set(x.id, x);
        if (!Cu() || !Cu().seccion(x.forma, x.medidas) || !(x.largo > 0)) {
          e.push(malo("{pieza}: no pude armar su forma con esas medidas", { pieza: x.id }));
        }
      }
      const otros = [];
      if (Cu()) {
        for (const c of Cu().de(receta)) if (!c.cnc) otros.push({ c, caja: Cu().caja(c), extra: extras.get(c.id) });
      }

      // Lo que de verdad importa: cada caja recibe su espiga. El centro del hueco, a media altura de su pieza, tiene que caer
      // dentro de otra pieza del mueble. Si no, el encaje no existe y el mueble no se arma. Una abertura (A.esCaja dice
      // cuál es cuál) no espera a nadie.
      if (receta.union !== "pegado") {
        for (const c of cuerpos) {
          for (const [i, h] of (c.pieza.huecos || []).entries()) {
            const hc = G.caja(G.leerContorno(h));
            const centro = A.puntoGlobal([hc.x + hc.ancho / 2, hc.y + hc.alto / 2], gruesoDe(c.pieza) / 2, c.e.pos, c.e.rot);
            const pasa = cuerpos.some((o) => o !== c && o.e.pieza !== c.e.pieza && dentroCaja(centro, o.caja, 0.01));
            const cruza = otros.find((o) => dentroCaja(centro, o.caja, 0.01));
            if (!pasa && !cruza && A.esCaja(c.pieza, i, gruesos)) e.push(malo("{pieza}: la caja {n} no recibe ninguna espiga", { pieza: c.e.pieza, n: i + 1 }));
            // Una barra tiene que CABER por su agujero. Se comparan los dos lados de cada uno, del menor al mayor: una barra
            // de 10 mm no pasa por un agujero de 8, por mucho que el centro coincida.
            if (!pasa && cruza && cruza.extra) {
              const sec = Cu().anchoSeccion(cruza.extra.forma, cruza.extra.medidas).slice().sort((a, b) => a - b);
              const hue = [hc.ancho, hc.alto].sort((a, b) => a - b);
              if (sec[0] > hue[0] + 0.05 || sec[1] > hue[1] + 0.05) {
                e.push(malo("{pieza}: el hueco {n} mide {a} × {b} mm y «{extra}» mide {c} × {d} mm: no pasa",
                  { pieza: c.e.pieza, n: i + 1, a: Math.round(hue[0] * 10) / 10, b: Math.round(hue[1] * 10) / 10,
                    extra: cruza.c.id, c: Math.round(sec[0] * 10) / 10, d: Math.round(sec[1] * 10) / 10 }));
              }
            }
          }
        }
      }

      // El armado: pasos en orden y piezas que existen.
      (receta.armado || []).forEach((a, i) => {
        if (a.paso !== i + 1) e.push(malo("el paso {n} del armado está numerado {dice}", { n: i + 1, dice: a.paso }));
        for (const p of a.piezas || []) {
          if (!porId.has(p) && !extras.has(p)) e.push(malo("el paso {n} nombra «{pieza}», que no existe", { n: a.paso, pieza: p }));
        }
      });
      // Si el armado dice qué pieza va en algún paso, tiene que decirlo de todas: una pieza que no se nombra en ningún paso no
      // aparece nunca al mirar el armado paso a paso, y quien arma no se entera de dónde va. Un armado sin ninguna pieza
      // nombrada («lija el canto», «pégalo a la reja») es otra cosa y se deja pasar.
      const nombradas = new Set((receta.armado || []).flatMap((a) => a.piezas || []));
      if (nombradas.size) {
        for (const p of [...porId.keys(), ...extras.keys()]) {
          if (!nombradas.has(p)) e.push(malo("ningún paso del armado dice dónde va «{pieza}»", { pieza: p }));
        }
      }
    } catch (ex) {
      e.push(malo("no pude revisar la receta: {detalle}", { detalle: (ex && ex.message) || "error" }));
    }
    return e;
  };

  /**
   * Las piezas que se atraviesan: pares que ocupan el mismo lugar. Devuelve [{a, b, puntos}], vacío si ninguna se pisa.
   * Una espiga dentro de su caja no cuenta, porque la caja es un vacío. Dos piezas que solo se tocan tampoco.
   *
   * No es parte de `revisar`, a propósito. Una cajera ciega (una ranura que no atraviesa la plancha) no es un hueco en el
   * modelo: su lengüeta se lee como metida en el macizo, y bloquear por eso rechazaría encajes que sí funcionan. Sirve donde
   * se sabe que todos los encajes atraviesan: las recetas de ejemplo (pruebas/recetas.mjs).
   *
   * Se mide con puntos del interior de cada cuerpo, en una rejilla corrida para que no caiga justo sobre un canto.
   */
  A.sePisan = function (receta) {
    const C = Cu();
    if (!C) return [];
    const cs = C.de(receta).filter((c) => c.cnc || c.clase === "extra");
    const cajas = cs.map((c) => C.caja(c));
    const pares = new Map();
    // Un aro curvo trae miles de puntos y la rejilla pregunta decenas de miles de veces: con G.dentro, la lámpara de techo
    // demoraba más de un segundo. Lo que lo acelera no cambia ninguna respuesta. Cada contorno va con su índice
    // (G.dentroDe, lo mismo que G.dentro), el giro de cada cuerpo se calcula una vez (C.aGlobal, la cuenta de
    // C.puntoGlobal), y un cuerpo cuya caja no toca la de los puntos de la pieza no contiene ninguno, así que no se le
    // pregunta. Los puntos y los cuerpos se recorren en el mismo orden, y los pares salen en el mismo orden.
    // pruebas/recetas.mjs lo compara, pregunta por pregunta, con la cuenta de G.dentro.
    cs.forEach((a, i) => {
      const pts = G.leerContorno(a.contorno), ca = G.caja(pts), en = G.dentroDe(pts);
      const huecos = (a.huecos || []).map((h) => G.dentroDe(G.leerContorno(h)));
      const paso = Math.max(2.3, Math.max(ca.ancho, ca.alto) / 120);
      const capas = Math.max(3, Math.ceil(a.grueso / 6));
      const aGlobal = C.aGlobal(a.pos, a.rot), xy = [0, 0];
      let qs = new Float64Array(3 * 1024), n = 0;
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (let x = ca.x + paso * 0.37; x < ca.x + ca.ancho; x += paso) {
        for (let y = ca.y + paso * 0.37; y < ca.y + ca.alto; y += paso) {
          xy[0] = x; xy[1] = y;
          if (!en(xy) || huecos.some((h) => h(xy))) continue;
          for (let k = 0; k < capas; k++) {
            const q = aGlobal(xy, (a.grueso * (k + 0.5)) / capas);
            if (n === qs.length) { const m = new Float64Array(2 * n); m.set(qs); qs = m; }
            for (let d = 0; d < 3; d++) { qs[n++] = q[d]; if (q[d] < min[d]) min[d] = q[d]; if (q[d] > max[d]) max[d] = q[d]; }
          }
        }
      }
      const otros = [];
      cs.forEach((b, j) => {
        const c = cajas[j];
        if (j !== i && c.min.every((v, d) => v <= max[d]) && c.max.every((v, d) => v >= min[d])) otros.push(j);
      });
      if (!otros.length) return;
      const q = [0, 0, 0];
      for (let s = 0; s < n; s += 3) {
        q[0] = qs[s]; q[1] = qs[s + 1]; q[2] = qs[s + 2];
        for (const j of otros) {
          // dentroCaja(q, cajas[j], 0), sin la vuelta por cada eje.
          const b = cs[j], mn = cajas[j].min, mx = cajas[j].max;
          if (!(q[0] >= mn[0] && q[0] <= mx[0] && q[1] >= mn[1] && q[1] <= mx[1] && q[2] >= mn[2] && q[2] <= mx[2])) continue;
          if (!C.contiene(b, q, 0.5)) continue;
          const clave = [`${a.id}#${a.copia}`, `${b.id}#${b.copia}`].sort().join(" | ");
          const par = pares.get(clave) || { a: a.id, b: b.id, puntos: 0 };
          par.puntos++;
          pares.set(clave, par);
        }
      }
    });
    return [...pares.values()].filter((p) => p.puntos >= 3);
  };

  globalThis.TallaArmable = A;
  if (typeof module !== "undefined" && module.exports) module.exports = A;
})();
