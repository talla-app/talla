// El dibujo en líneas: cualquier conjunto de cuerpos, visto en perspectiva paralela, como SVG.
//
// Es lo que acompaña a cada opción antes de elegirla (ui/motor/muestras.js), y sale de la misma geometría en milímetros que
// usa el visor 3D. Sirve donde el 3D no llega: en las tarjetas chicas, en un equipo sin WebGL y al imprimir.
//
// Cómo se dibuja, sin librerías:
//   · Cada cuerpo es un contorno estirado: una cara de arriba, una de abajo y una pared por cada lado del contorno.
//   · Se proyecta en paralelo (sin fuga): así una traslación en el espacio es una traslación en el papel, y abrir el conjunto
//     en el aire es mover cada grupo del SVG, sin volver a dibujar.
//   · Las caras que miran para el otro lado no se dibujan. Las demás van de atrás hacia adelante, y cada una tapa lo que tiene
//     detrás: eso esconde las líneas ocultas sin calcularlas.
//   · En una curva (un tarugo, una esquina redondeada) no se dibuja la arista de cada tramito: solo las aristas vivas y el
//     borde de la silueta. Si no, un cilindro sale rayado.
//
// Los colores no van aquí: las caras llevan una clase por cuánta luz reciben (s0 a s3) y la hoja de estilos decide. Un cuerpo
// con `color` propio (la muestra de un material) lleva su relleno como atributo, que la CSP permite; un `style` en línea, no.
//
// Expone globalThis.TallaDibujo. En Node: require geometria.js y cuerpos.js primero.
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const C = globalThis.TallaCuerpos;
  const D = {};

  //: La vista de siempre: girada 0,62 rad y mirada desde arriba. La misma con que parte el visor 3D.
  D.VISTA = { giro: 0.62, alza: 0.5 };
  //: Un dibujo con foco (opc.foco) se cierra sobre unos puntos: una espiga, una ranura. Si los puntos están en varios lugares
  //: del mueble (dos cruces iguales), se queda con el lugar más cercano a quien mira: de cerca se entiende uno, de lejos
  //: ninguno. Lo menos que muestra, en partes del dibujo entero; el aire alrededor de los puntos, en partes de lo que
  //: ocupan; y cuán cerca están dos puntos del mismo lugar, en partes de la diagonal del mueble armado.
  D.FOCO_MIN = 0.3;
  D.FOCO_AIRE = 0.6;
  D.FOCO_JUNTA = 0.15;
  D.FOCO_PUNTOS = 600;
  //: Con la opción `fino`, a lo más cuántos puntos seguidos de un contorno se saltan al dibujarlo (D.aligerar).
  D.FINO_SALTO = 400;
  //: De dónde viene la luz, en el espacio del mueble. La misma del visor.
  const LUZ = (() => { const v = [0.45, -0.55, 0.75], l = Math.hypot(...v); return v.map((x) => x / l); })();
  //: Una arista se dibuja si las dos paredes que junta giran más que esto. Menos es una curva.
  const VIVA = Math.cos((28 * Math.PI) / 180);

  const n1 = (x) => (Math.round(x * 10) / 10).toString();
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

  /** La cámara: gira el mundo y lo inclina. Devuelve la función que lleva un punto del mueble a [x papel, y papel, hondo]. */
  function camara(giro, alza) {
    const cg = Math.cos(giro), sg = Math.sin(giro);
    const a = -Math.PI / 2 + alza, ca = Math.cos(a), sa = Math.sin(a);
    return (p) => {
      const x = p[0] * cg - p[1] * sg, y = p[0] * sg + p[1] * cg, z = p[2];
      // Inclinación alrededor del eje x. El papel tiene la y hacia abajo, así que se da vuelta.
      return [x, -(y * ca - z * sa), y * sa + z * ca];
    };
  }

  /**
   * Un contorno con menos puntos, para dibujarlo: se saltan los que quedan a `tol` mm o menos de la recta entre los que sí
   * van. Una curva leída a pasos finos trae miles de puntos, y cada tramo es una pared con dos trazos: el dibujo de una
   * lámpara de aros pesaba 1,2 MB por tarjeta, y el navegador demoraba segundos en pintarlo cada vez. Las esquinas quedan:
   * un punto que se aparta más que `tol` no se salta. Es solo para mirar: nada de esto va a la máquina.
   * @param {Array} p el contorno, como lo lee TallaGeo.leerContorno
   * @param {number} tol en mm; sin ella, o con un contorno de pocos puntos, devuelve `p` tal cual
   */
  D.aligerar = function (p, tol) {
    if (!(tol > 0) || p.length < 8) return p;
    const cabe = (i, j) => {                              // ¿los puntos entre i y j quedan a tol o menos de la recta i → j?
      const a = p[i], b = p[j], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      for (let k = i + 1; k < j; k++) {
        const u = l2 ? Math.max(0, Math.min(1, ((p[k][0] - a[0]) * dx + (p[k][1] - a[1]) * dy) / l2)) : 0;
        if (Math.hypot(p[k][0] - a[0] - u * dx, p[k][1] - a[1] - u * dy) > tol) return false;
      }
      return true;
    };
    const res = [p[0]];
    for (let i = 0; i < p.length - 1;) {
      let j = i + 1;
      while (j + 1 < p.length && j + 1 - i <= D.FINO_SALTO && cabe(i, j + 1)) j++;
      res.push(p[j]);
      i = j;
    }
    return res.length < 3 ? p : res;
  };

  /** Las caras visibles de un cuerpo, ya en el papel y ordenadas de atrás hacia adelante. Con `fino`, de contornos más livianos. */
  function caras(c, ver, fino) {
    const fuera = D.aligerar(G.leerContorno(c.contorno), fino);
    if (fuera.length < 3) return [];
    const huecos = (c.huecos || []).map((h) => D.aligerar(G.leerContorno(h), fino)).filter((h) => h.length >= 3);
    const pt = (q, z) => ver(C.puntoGlobal(q, z, [0, 0, 0], c.rot));        // sin trasladar: la posición va en el grupo
    const dir = (d) => { const o = ver([0, 0, 0]), p = ver(C.direccion(d, c.rot)); return [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; };
    const luz = (d) => { const g = C.direccion(d, c.rot); return g[0] * LUZ[0] + g[1] * LUZ[1] + g[2] * LUZ[2]; };
    const tono = (l) => (l > 0.6 ? 3 : l > 0.2 ? 2 : l > -0.25 ? 1 : 0);
    const out = [];

    // Las dos tapas. Los huecos van en el mismo trazo: con la regla par-impar quedan abiertos.
    const tapa = (z, normal) => {
      if (dir(normal)[2] <= 1e-6) return;
      const anillos = [fuera, ...huecos].map((a) => a.map((q) => pt(q, z)));
      const hondo = anillos[0].reduce((s, p) => s + p[2], 0) / anillos[0].length;
      const d = anillos.map((a) => "M" + a.map((p) => n1(p[0]) + " " + n1(p[1])).join("L") + "Z").join("");
      out.push({ hondo, relleno: d, lineas: d, tono: tono(luz(normal)), tapa: true });
    };
    tapa(c.grueso, [0, 0, 1]);
    tapa(0, [0, 0, -1]);

    // Las paredes: del contorno hacia afuera, de cada hueco hacia adentro.
    const pared = (p) => {
      const N = p.length, ns = [], ve = [];
      for (let i = 0; i < N; i++) {
        const a = p[i], b = p[(i + 1) % N];
        let nx = b[1] - a[1], ny = -(b[0] - a[0]);
        const l = Math.hypot(nx, ny) || 1;
        nx /= l;
        ny /= l;
        ns.push([nx, ny, 0]);
        ve.push(dir([nx, ny, 0])[2] > 1e-6);
      }
      for (let i = 0; i < N; i++) {
        if (!ve[i]) continue;
        const a = p[i], b = p[(i + 1) % N];
        const q = [pt(a, 0), pt(b, 0), pt(b, c.grueso), pt(a, c.grueso)];
        const hondo = (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4;
        const s = (k) => n1(q[k][0]) + " " + n1(q[k][1]);
        // Los bordes de arriba y de abajo siempre; los verticales solo si son arista viva o silueta.
        let lineas = `M${s(0)}L${s(1)}M${s(3)}L${s(2)}`;
        const antes = (i + N - 1) % N, despues = (i + 1) % N;
        const viva = (j) => !ve[j] || ns[i][0] * ns[j][0] + ns[i][1] * ns[j][1] < VIVA;
        if (viva(antes)) lineas += `M${s(0)}L${s(3)}`;
        if (viva(despues)) lineas += `M${s(1)}L${s(2)}`;
        out.push({ hondo, relleno: `M${s(0)}L${s(1)}L${s(2)}L${s(3)}Z`, lineas, tono: tono(luz(ns[i])) });
      }
    };
    // El contorno va contra el reloj y cada hueco a favor: así la misma cuenta de la normal (a la derecha del avance) apunta
    // siempre hacia donde no hay material, que es desde donde se ve la pared. Dar vuelta además la del hueco dibujaba las
    // paredes de acá, que no se ven, y dejaba sin dibujar las del fondo: una pantalla de lámpara salía como un disco negro.
    pared(G.orientar(fuera, true));
    for (const h of huecos) pared(G.orientar(h, false));

    // Las paredes de atrás hacia adelante, y las tapas al final. Una tapa nunca tapa de más: lo que cubre es justo lo que
    // tiene debajo. Al revés sí falla: la pared de un agujero dibujada después de la tapa se sale por el borde del agujero y
    // el hueco parece un cilindro parado.
    return out.sort((a, b) => (a.tapa ? 1 : 0) - (b.tapa ? 1 : 0) || a.hondo - b.hondo);
  }

  /**
   * De los puntos de foco, los del lugar más cercano a quien mira, como un rectángulo en el papel: {x0, y0, x1, y1}.
   * Dos puntos son del mismo lugar si, con el mueble armado, quedan a `junta` mm o menos, directo o por otros puntos.
   * null si no hay puntos.
   */
  function cercano(focos, junta) {
    if (!focos.length) return null;
    const paso = Math.ceil(focos.length / D.FOCO_PUNTOS), ps = focos.filter((_, i) => i % paso === 0);
    const de = ps.map((_, i) => i);
    const raiz = (i) => { while (de[i] !== i) { de[i] = de[de[i]]; i = de[i]; } return i; };
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i].g, b = ps[j].g;
      if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= junta) de[raiz(i)] = raiz(j);
    }
    const lugares = new Map();
    ps.forEach((p, i) => { const r = raiz(i); if (!lugares.has(r)) lugares.set(r, []); lugares.get(r).push(p); });
    let mejor = null;
    for (const l of lugares.values()) {
      const h = l.reduce((s, p) => s + p.h, 0) / l.length;
      if (!mejor || h > mejor.h + 1e-6) mejor = { h, l };
    }
    const r = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const p of mejor.l) { if (p.X < r.x0) r.x0 = p.X; if (p.X > r.x1) r.x1 = p.X; if (p.Y < r.y0) r.y0 = p.Y; if (p.Y > r.y1) r.y1 = p.Y; }
    return r;
  }

  /** El color de un cuerpo con color propio, según la luz que le llega a esa cara. */
  function sombreado(color, tono) {
    const k = [0.52, 0.7, 0.86, 1][tono];
    return "rgb(" + color.map((v) => Math.round(Math.max(0, Math.min(1, v * k)) * 255)).join(",") + ")";
  }

  /**
   * Los cuerpos puestos en el papel: cada uno con sus caras, dónde va armado y cuánto se corre al abrirse, de atrás hacia
   * adelante. Y el cuadro que los contiene. null si no hay nada que dibujar. De aquí salen el SVG y la figura en números.
   */
  function poner(cuerpos, o) {
    const abre = Math.max(0, Math.min(1, o.abre == null ? 0 : o.abre));
    const ver = camara(o.giro == null ? D.VISTA.giro : o.giro, o.alza == null ? D.VISTA.alza : o.alza);
    const origen = ver([0, 0, 0]);
    const grupos = [];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const focos = [], armado = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (const c of cuerpos || []) {
      let cs;
      try { cs = caras(c, ver, o.fino); } catch { cs = []; }
      if (!cs.length) continue;
      const p = ver(c.pos), e = ver(c.explota || [0, 0, 0]);
      const dx = e[0] - origen[0], dy = e[1] - origen[1], dz = e[2] - origen[2];
      // El foco: los puntos de este cuerpo, en su propio dibujo, que tienen que quedar a la vista.
      let suyos = null, lineas = null;
      try { suyos = o.foco ? o.foco(c) : null; } catch { suyos = null; }
      // Las marcas: trazos del dibujo de este cuerpo que van destacados, sobre la tapa que mira a quien dibuja.
      try { lineas = o.marcas ? o.marcas(c) : null; } catch { lineas = null; }
      const z0 = ver(C.direccion([0, 0, 1], c.rot))[2] - origen[2] > 1e-6 ? c.grueso || 0 : 0;
      const marcas = (lineas || []).filter((m) => m.length > 1).map((m) => "M" + m.map((s) => {
        const q = ver(C.puntoGlobal(s, z0, [0, 0, 0], c.rot));
        return n1(q[0]) + " " + n1(q[1]);
      }).join("L"));
      for (const s of suyos || []) for (const z of [0, c.grueso || 0]) {
        const l = C.puntoGlobal(s, z, [0, 0, 0], c.rot), q = ver(l);
        // g: dónde queda armado, para saber qué puntos son del mismo lugar; X, Y: dónde queda en el papel, abierto.
        focos.push({ g: [l[0] + c.pos[0], l[1] + c.pos[1], l[2] + c.pos[2]], h: q[2] + p[2] - origen[2],
          X: q[0] + p[0] - origen[0] + dx * abre, Y: q[1] + p[1] - origen[1] + dy * abre });
      }
      // El cuadro: las esquinas de la caja del cuerpo, armado y abierto, para que nada se salga al animar.
      const k = C.caja({ ...c, pos: [0, 0, 0] });
      for (const ix of [k.min[0], k.max[0]]) for (const iy of [k.min[1], k.max[1]]) for (const iz of [k.min[2], k.max[2]]) {
        const q = ver([ix, iy, iz]), en = [ix + c.pos[0], iy + c.pos[1], iz + c.pos[2]];
        for (let e = 0; e < 3; e++) { if (en[e] < armado[0][e]) armado[0][e] = en[e]; if (en[e] > armado[1][e]) armado[1][e] = en[e]; }
        for (const t of o.fijo ? [abre] : [0, 1]) {
          const X = q[0] + p[0] - origen[0] + dx * t, Y = q[1] + p[1] - origen[1] + dy * t;
          if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
        }
      }
      // El centro de su caja, no el promedio de sus caras visibles: ese se carga hacia la cámara y desordena las piezas largas.
      const medio = ver([(k.min[0] + k.max[0]) / 2, (k.min[1] + k.max[1]) / 2, (k.min[2] + k.max[2]) / 2])[2];
      grupos.push({
        c, cs, marcas, px: p[0] - origen[0], py: p[1] - origen[1], dx, dy,
        // De atrás hacia adelante según donde queda ABIERTO: armado, las piezas se meten unas en otras y no hay un orden bueno.
        // La pared de una muestra va detrás de todo: es el fondo de donde cuelga, y por el centro de su caja (alta y
        // ancha) quedaría delante de una escuadra.
        hondo: c.clase === "pared" ? -Infinity : medio + p[2] - origen[2] + dz * (o.fijo ? abre : 1),
      });
    }
    if (!grupos.length || !Number.isFinite(x0 + y0 + x1 + y1)) return null;
    grupos.sort((a, b) => a.hondo - b.hondo);
    const f = cercano(focos, Math.hypot(armado[1][0] - armado[0][0], armado[1][1] - armado[0][1], armado[1][2] - armado[0][2]) * D.FOCO_JUNTA);
    if (f) {
      // El cuadro se cierra sobre el foco, con aire, sin pasar del dibujo entero ni quedar más chico que una parte de él.
      let ancho = Math.min(x1 - x0, Math.max((f.x1 - f.x0) * (1 + D.FOCO_AIRE), (x1 - x0) * D.FOCO_MIN));
      let alto = Math.min(y1 - y0, Math.max((f.y1 - f.y0) * (1 + D.FOCO_AIRE), (y1 - y0) * D.FOCO_MIN));
      // Con una forma pedida (ancho / alto), el lado que sobra en la tarjeta se llena con más dibujo y no con papel vacío.
      if (o.forma > 0) {
        if (ancho / alto < o.forma) ancho = Math.min(x1 - x0, alto * o.forma);
        else alto = Math.min(y1 - y0, ancho / o.forma);
      }
      const X = Math.max(x0, Math.min(x1 - ancho, (f.x0 + f.x1) / 2 - ancho / 2));
      const Y = Math.max(y0, Math.min(y1 - alto, (f.y0 + f.y1) / 2 - alto / 2));
      return { abre, grupos, x0: X, y0: Y, x1: X + ancho, y1: Y + alto };
    }
    return { abre, grupos, x0, y0, x1, y1 };
  }

  /**
   * El SVG de un conjunto de cuerpos.
   * @param {Array} cuerpos los de TallaCuerpos.de(receta)
   * @param {Object} [opc] {abre: 0 a 1, giro, alza, margen, titulo, colores: {material: [r,g,b]}, alfa: {material: 0 a 1},
   *   foco: (cuerpo) => [[x, y]…] | null, los puntos del dibujo de ese cuerpo sobre los que se cierra el cuadro,
   *   forma: ancho / alto del cuadro cuando hay foco,
   *   marcas: (cuerpo) => [[[x, y]…]…] | null, trazos del dibujo de ese cuerpo que van destacados (.marca),
   *   fino: mm; los contornos se dibujan con menos puntos, sin apartarse más que eso (D.aligerar)}
   * @returns {string} "" si no hay nada que dibujar
   *
   * Cada cuerpo es un <g class="cuerpo"> con data-dx y data-dy: cuánto se corre en el papel al abrirse del todo. Para animar
   * la apertura basta con cambiar su `transform`; el cuadro del dibujo (viewBox) ya deja lugar para las dos puntas.
   */
  D.svg = function (cuerpos, opc) {
    const o = opc || {};
    const margen = o.margen == null ? 6 : o.margen;
    const v = poner(cuerpos, o);
    if (!v) return "";
    const { abre, x0, y0, x1, y1 } = v;
    const html = v.grupos.map((g) => {
      const c = g.c;
      const color = (o.colores || {})[c.material];
      const alfa = (o.alfa || {})[c.material];
      const cuerpo = g.cs.map((f) => {
        const relleno = color ? ` fill="${sombreado(color, f.tono)}"${alfa < 1 ? ` fill-opacity="${n1(alfa)}"` : ""}` : "";
        return `<path class="cara s${f.tono}${f.tapa ? " tapa" : ""}" fill-rule="evenodd"${relleno} d="${f.relleno}"/>`
          + `<path class="linea" fill="none" d="${f.lineas}"/>`;
      }).join("");
      return `<g class="cuerpo ${esc(c.clase || "pieza")}" data-id="${esc(c.id)}" data-px="${n1(g.px)}" data-py="${n1(g.py)}"`
        + ` data-dx="${n1(g.dx)}" data-dy="${n1(g.dy)}" transform="translate(${n1(g.px + g.dx * abre)} ${n1(g.py + g.dy * abre)})">${cuerpo}</g>`;
    }).join("");
    // Las marcas van encima de todo, cada una con su cuerpo: se abren con él.
    const encima = v.grupos.filter((g) => g.marcas.length).map((g) => `<g class="cuerpo marcas" data-px="${n1(g.px)}" data-py="${n1(g.py)}"`
      + ` data-dx="${n1(g.dx)}" data-dy="${n1(g.dy)}" transform="translate(${n1(g.px + g.dx * abre)} ${n1(g.py + g.dy * abre)})">`
      + `<path class="marca" fill="none" d="${g.marcas.join("")}"/></g>`).join("");
    const ancho = Math.max(1, x1 - x0) + margen * 2, alto = Math.max(1, y1 - y0) + margen * 2;
    return `<svg class="dibujo" xmlns="http://www.w3.org/2000/svg" viewBox="${n1(x0 - margen)} ${n1(y0 - margen)} ${n1(ancho)} ${n1(alto)}"`
      + ` role="img" aria-label="${esc(o.titulo || "")}" data-abre="${n1(abre)}" preserveAspectRatio="xMidYMid meet">`
      + html + encima + "</svg>";
  };

  /**
   * El mismo dibujo, en números: para quien no lee un SVG (el PDF del presupuesto, que escribe bin/presupuesto.py).
   * {caja: [x, y, ancho, alto], caras: [{t, r, l, c}]}, de atrás hacia adelante. `t` es el tono de la cara (0 la más oscura,
   * 3 la que mira a la luz); `r` son sus anillos y `l` sus líneas, cada uno una lista plana [x, y, x, y…] ya con el cuerpo
   * puesto en su lugar; `c: 1` dice que las líneas se cierran (una tapa); `m: 1`, que la cara es de un cuerpo marcado (las
   * piezas de un paso del armado, en el PDF del proyecto). Las medidas son las del papel del dibujo.
   * @param {Object} [opc] las de D.svg; `abre` dice cuán abierto queda (no se anima: es una sola figura); `resalta`:
   *   (cuerpo) => true para marcar sus caras
   * @returns {Object|null} null si no hay nada que dibujar
   */
  D.figura = function (cuerpos, opc) {
    const o = { ...(opc || {}), fijo: true };
    const margen = o.margen == null ? 6 : o.margen;
    const v = poner(cuerpos, o);
    if (!v) return null;
    const r1 = (x) => Math.round(x * 10) / 10;
    // Los trazos de una cara ya vienen escritos como «M x yL x y…Z»: se leen de vuelta, que es lo mismo que se dibuja.
    const lee = (d, tx, ty) => d.split("M").filter(Boolean).map((s) => s.replace("Z", "").split("L").flatMap((par) => {
      const [x, y] = par.split(" ").map(Number);
      return [r1(x + tx), r1(y + ty)];
    }));
    const caras = [];
    for (const g of v.grupos) {
      if (g.c.clase === "pared") continue;                // la pared de una muestra no es parte del proyecto
      const tx = g.px + g.dx * v.abre, ty = g.py + g.dy * v.abre;
      let marca = false;
      try { marca = !!(o.resalta && o.resalta(g.c)); } catch { marca = false; }
      for (const f of g.cs) caras.push({ t: f.tono, r: lee(f.relleno, tx, ty), l: lee(f.lineas, tx, ty), ...(f.tapa ? { c: 1 } : {}), ...(marca ? { m: 1 } : {}) });
    }
    return { caja: [r1(v.x0 - margen), r1(v.y0 - margen), r1(Math.max(1, v.x1 - v.x0) + margen * 2), r1(Math.max(1, v.y1 - v.y0) + margen * 2)], caras };
  };

  /** Mueve los grupos de un dibujo ya puesto en la página: t = 0 armado, 1 abierto. Solo cambia atributos. */
  D.abrir = function (svg, t) {
    if (!svg || !svg.querySelectorAll) return;
    const v = Math.max(0, Math.min(1, t));
    for (const g of svg.querySelectorAll("g.cuerpo")) {
      const px = Number(g.dataset.px) || 0, py = Number(g.dataset.py) || 0;
      const dx = Number(g.dataset.dx) || 0, dy = Number(g.dataset.dy) || 0;
      g.setAttribute("transform", `translate(${n1(px + dx * v)} ${n1(py + dy * v)})`);
    }
  };

  // ── Las fresas ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  // Un nombre («espiral descendente de 6 mm») no le dice nada a quien abre el cajón de fresas por primera vez. El dibujo sí:
  // la fresa puesta en la tuerca del husillo, con la punta hacia abajo como va en la máquina, y con lo que distingue a cada
  // una a la vista: hacia dónde gira el canal, cuántos filos trae y cómo termina. Al lado, hacia dónde sale la viruta; abajo,
  // la punta vista de frente.
  //
  // Dentro del dibujo la escala es de verdad: una de 3 mm se ve más delgada que una de 6, y el vástago es el que trae la
  // fresa que se consigue (3,175 mm bajo los 3 mm, 6 mm hasta los 6, y de ahí su mismo diámetro).
  // Las familias, los filos y hacia dónde va la viruta son los de ui/motor/fresas.js (F.FAMILIAS): aquí solo se dibujan.
  // pruebas/fresas.mjs revisa que ninguna familia quede sin dibujo y que nada se salga del marco.
  const MARCO = [96, 168];
  const camino = (pts) => pts.map((q, i) => (i ? "L" : "M") + n1(q[0]) + " " + n1(q[1])).join("");

  /** Un filo en espiral visto de frente: media vuelta, de un borde al otro. `sube` = 1 sube hacia la derecha (ascendente). */
  function helice(cx, ancho, y0, alto, sube, yMin, yMax) {
    const a = Math.max(0, (y0 - yMax) / alto), b = Math.min(1, (y0 - yMin) / alto);
    if (b - a < 0.05) return "";
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = a + ((b - a) * i) / 12;
      pts.push([cx - sube * (ancho / 2) * Math.cos(Math.PI * t), y0 - t * alto]);
    }
    return camino(pts);
  }
  /** El canal que queda detrás de un filo, como una banda cerrada. Lo que se sale de [yMin, yMax] se pega al borde. */
  function banda(cx, ancho, y0, grosor, alto, sube, yMin, yMax) {
    if (y0 - alto - grosor > yMax || y0 < yMin) return "";
    const dentro = (y) => Math.max(yMin, Math.min(yMax, y));
    const a = [], b = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, x = cx - sube * (ancho / 2) * Math.cos(Math.PI * t), y = y0 - t * alto;
      a.push([x, dentro(y)]);
      b.push([x, dentro(y - grosor)]);
    }
    return camino(a.concat(b.reverse())) + "Z";
  }
  /** Todos los filos de un tramo: {filo, canal}. Sin el canal, el filo parece un rayado y no una espiral. */
  function helices(cx, ancho, yMin, yMax, sube, paso, filos) {
    const alto = paso / 2, entre = paso / filos;
    let filo = "", canal = "";
    for (let y0 = yMax + 2 * paso; y0 > yMin; y0 -= entre) {
      filo += helice(cx, ancho, y0, alto, sube, yMin, yMax);
      canal += banda(cx, ancho, y0, entre * 0.46, alto, sube, yMin, yMax);
    }
    return { filo, canal };
  }
  const FLECHA = {
    arriba: "M80 112L80 66M74 75L80 65L86 75",
    abajo: "M80 66L80 112M74 103L80 113L86 103",
    "las-dos": "M80 56L80 80M75 72L80 81L85 72M80 124L80 100M75 108L80 99L85 108",
  };

  /**
   * El dibujo de una fresa, en SVG. `f` es lo que devuelve TallaFresas.leer(id): {familia, numero, filos, largoUtil, viruta}.
   * opc.titulo: el nombre, para quien no ve el dibujo. Devuelve "" si la familia no se conoce.
   */
  D.fresa = function (f, opc) {
    const o = opc || {};
    const fam = f && f.familia;
    if (!fam) return "";
    const K = 4.2, cx = 38, TOPE = 20, PUNTA = 140;
    const num = Number(f.numero) > 0 ? Number(f.numero) : 6;
    const filos = Number(f.filos) > 0 ? Number(f.filos) : 2;
    const viruta = FLECHA[f.viruta] ? f.viruta : "";
    const justo = (v) => Math.max(3.4, Math.min(52, v * K));
    let contorno = "", filo = "", canal = "", raya = "", ancho = 0, ws = justo(6);

    if (fam === "v") {
      // Un cono: el ángulo es el de la fresa, así una de 60° se ve más aguda que una de 90°.
      const medio = (Math.max(20, Math.min(150, num)) * Math.PI) / 360;
      const wh = 46, cono = Math.min(84, wh / 2 / Math.tan(medio)), yk = PUNTA - cono, yh = yk - 10;
      contorno = camino([[cx - ws / 2, TOPE], [cx + ws / 2, TOPE], [cx + ws / 2, yh - 6], [cx + wh / 2, yh], [cx + wh / 2, yk],
        [cx, PUNTA], [cx - wh / 2, yk], [cx - wh / 2, yh], [cx - ws / 2, yh - 6]]) + "Z";
      // El filo se ve de canto: una placa derecha al medio, de la cabeza a la punta.
      canal = camino([[cx - 2.2, yh + 2], [cx + 2.2, yh + 2], [cx + 0.4, PUNTA - 1], [cx - 0.4, PUNTA - 1]]) + "Z";
      filo = camino([[cx, yh + 2], [cx, PUNTA]]);
      raya = camino([[cx - wh / 2, yk], [cx + wh / 2, yk]]);
      ancho = wh;
    } else if (fam === "grabador") {
      // Media caña que se afina hasta una punta chata: el número es el ancho de esa punta.
      ws = justo(3.175);
      const wp = Math.max(1.4, Math.min(ws, num * K)), yk = PUNTA - 46;
      contorno = camino([[cx - ws / 2, TOPE], [cx + ws / 2, TOPE], [cx + ws / 2, yk], [cx + wp / 2, PUNTA], [cx - wp / 2, PUNTA],
        [cx - ws / 2, yk]]) + "Z";
      canal = camino([[cx, yk - 12], [cx + ws / 2, yk - 12], [cx + ws / 2, yk], [cx + wp / 2, PUNTA], [cx, PUNTA]]) + "Z";
      filo = camino([[cx, yk - 12], [cx, PUNTA]]);
      ancho = wp;
    } else if (fam === "avellanador") {
      // Un cono de 90° más ancho que el vástago, con sus filos a la vista, y la punta chata.
      const wh = Math.max(26, justo(num)), cono = wh / 2 - 2, yk = PUNTA - cono, yh = yk - 9;
      contorno = camino([[cx - ws / 2, TOPE], [cx + ws / 2, TOPE], [cx + ws / 2, yh - 5], [cx + wh / 2, yh], [cx + wh / 2, yk],
        [cx + 2, PUNTA], [cx - 2, PUNTA], [cx - wh / 2, yk], [cx - wh / 2, yh], [cx - ws / 2, yh - 5]]) + "Z";
      canal = camino([[cx - 1, PUNTA], [cx - wh * 0.36, yk], [cx - wh * 0.18, yk]]) + "Z"
        + camino([[cx + 1, PUNTA], [cx + wh * 0.18, yk], [cx + wh * 0.36, yk]]) + "Z";
      filo = camino([[cx - 1, PUNTA], [cx - wh * 0.36, yk]]) + camino([[cx, PUNTA], [cx, yk]]) + camino([[cx + 1, PUNTA], [cx + wh * 0.18, yk]]);
      raya = camino([[cx - wh / 2, yk], [cx + wh / 2, yk]]);
      ancho = wh;
    } else {
      // Las cilíndricas: vástago arriba, la parte que corta abajo, y la punta que le toca a cada familia.
      const wc = justo(num), r = wc / 2;
      ws = justo(num <= 3.175 ? 3.175 : num <= 6 ? 6 : num);
      const util = (Number(f.largoUtil) > 0 ? Number(f.largoUtil) : num * 3.5) * (fam === "broca" ? 1.5 : 1);
      const lc = Math.max(24, Math.min(96, util * K));
      const punta = fam === "ball" ? r : fam === "broca" ? wc * 0.3 : 0;
      const yc = PUNTA - lc, yt = PUNTA - punta, t = Math.abs(ws - wc) > 0.5 ? 7 : 0;
      const baja = fam === "ball" ? `A${n1(r)} ${n1(r)} 0 0 1 ${n1(cx - r)} ${n1(yt)}`
        : fam === "broca" ? `L${n1(cx)} ${n1(PUNTA)}L${n1(cx - r)} ${n1(yt)}` : `L${n1(cx - r)} ${n1(yt)}`;
      contorno = camino([[cx - ws / 2, TOPE], [cx + ws / 2, TOPE], [cx + ws / 2, yc - t], [cx + r, yc], [cx + r, yt]]) + baja
        + `L${n1(cx - r)} ${n1(yc)}L${n1(cx - ws / 2)} ${n1(yc - t)}Z`;
      raya = camino([[cx - r, yc], [cx + r, yc]]);
      ancho = wc;
      if (fam === "recta") {
        // Dos filos derechos: el canal baja a plomo. No hay giro, y eso es lo que la distingue de una espiral.
        const s = Math.max(0.9, wc * 0.17);
        canal = camino([[cx - s, yc + 3], [cx + s, yc + 3], [cx + s, PUNTA], [cx - s, PUNTA]]) + "Z";
        filo = camino([[cx - s, yc + 3], [cx - s, PUNTA]]) + camino([[cx + s, yc + 3], [cx + s, PUNTA]]);
      } else if (fam === "compresion") {
        // Abajo sube y arriba baja: los dos giros se encuentran, y la viruta queda apretada al medio.
        const ym = PUNTA - lc * 0.36, paso = Math.max(16, wc * 3);
        const abajo = helices(cx, wc, ym, PUNTA, 1, paso, filos), arriba = helices(cx, wc, yc, ym, -1, paso, filos);
        filo = abajo.filo + arriba.filo;
        canal = abajo.canal + arriba.canal;
        raya += camino([[cx - r, ym], [cx + r, ym]]);
      } else {
        // Un filo solo (O-flute) da una vuelta larga y abierta; los de dos filos, el doble de apretada.
        const h = helices(cx, wc, yc, yt, f.viruta === "abajo" ? -1 : 1, Math.max(16, wc * (filos === 1 ? 4.4 : 3)), filos);
        filo = h.filo;
        canal = h.canal;
      }
    }

    // La tuerca del husillo, arriba: la fresa se ve como va puesta, no flotando.
    const tw = Math.max(18, ws / 2 + 7);
    const tuerca = camino([[cx - tw, 3], [cx + tw, 3], [cx + tw, 13], [cx + tw - 5, TOPE], [cx - tw + 5, TOPE], [cx - tw, 13]]) + "Z"
      + camino([[cx - tw * 0.36, 3], [cx - tw * 0.36, 13]]) + camino([[cx + tw * 0.36, 3], [cx + tw * 0.36, 13]]);
    // La punta vista de frente: un círculo con sus filos. Los de una espiral se curvan; los de una fresa recta no.
    const ex = 80, ey = 150, er = 11, curva = fam === "recta" || fam === "v" || fam === "grabador" ? 0 : 0.55;
    let frente = "";
    for (let i = 0; i < filos; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / filos;
      const x1 = ex + er * Math.cos(a), y1 = ey + er * Math.sin(a);
      const mx = ex + (er / 2) * Math.cos(a + curva), my = ey + (er / 2) * Math.sin(a + curva);
      frente += `M${n1(ex)} ${n1(ey)}Q${n1(mx)} ${n1(my)} ${n1(x1)} ${n1(y1)}`;
    }
    return `<svg class="fresa-dib" viewBox="0 0 ${MARCO[0]} ${MARCO[1]}" data-familia="${esc(fam)}" data-ancho="${n1(ancho)}" data-viruta="${viruta}"`
      + (o.titulo ? ` role="img" aria-label="${esc(o.titulo)}">` : ` aria-hidden="true">`)
      + `<path class="fd-cuerpo" d="${contorno}"/>`
      + (canal ? `<path class="fd-canal" d="${canal}"/>` : "")
      + (raya ? `<path class="fd-raya" d="${raya}"/>` : "")
      + `<path class="fd-filo" d="${filo}"/>`
      + `<path class="fd-tuerca" d="${tuerca}"/>`
      + (viruta ? `<path class="fd-viruta" d="${FLECHA[viruta]}"/>` : "")
      + `<circle class="fd-frente" cx="${ex}" cy="${ey}" r="${er}"/><path class="fd-filo" d="${frente}"/>`
      + "</svg>";
  };
  D.MARCO_FRESA = MARCO;

  globalThis.TallaDibujo = D;
  if (typeof module !== "undefined" && module.exports) module.exports = D;
})();
