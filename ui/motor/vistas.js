// Las vistas de un diseño: el proyecto armado, dibujado desde cuatro lados en una sola hoja, para que la IA mire lo que
// escribió. La IA diseña con números y nunca ve el resultado: una pata al revés o una pantalla lejos de su base se ven en
// un dibujo y no en un JSON.
//
// Cómo se dibuja, sin librerías y sin el 3D (así sale igual en un equipo sin WebGL y en las pruebas):
//   · Cada cuerpo es la misma malla del visor (TallaGeo.extruir), puesta en su lugar (TallaCuerpos.aGlobal).
//   · Cada vista es una proyección paralela, con la cámara de ui/motor/dibujo.js. Los triángulos se pintan punto por punto
//     con una memoria de profundidad: lo que queda detrás no se ve, sin ordenar nada. El dibujo en líneas ordena los
//     cuerpos de atrás hacia adelante, y con piezas que se meten unas en otras se equivoca; aquí eso no puede pasar.
//   · Va una línea oscura donde cambia el cuerpo, donde la superficie se quiebra y donde hay un salto de profundidad.
//   · Los números, las medidas y los nombres de las piezas los escribe quien pinta la hoja en un lienzo (Vi.pintar).
//
// Nada de esto va a la máquina ni cambia la receta: es para mirar.
//
// Expone globalThis.TallaVistas. En Node: require geometria.js y cuerpos.js primero (y adornos.js, para los calados).
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const C = globalThis.TallaCuerpos;
  const Vi = {};

  //: Las cuatro vistas de la hoja, en su orden (arriba a la izquierda, arriba a la derecha, abajo a la izquierda, abajo a
  //: la derecha). `giro` y `alza` son los de la cámara de ui/motor/dibujo.js. El frente del proyecto es el lado de −y.
  //:   perspectiva: la vista de siempre del 3D.
  //:   frente: x hacia la derecha, z hacia arriba.
  //:   lado: desde la derecha (+x). y hacia la derecha (el frente queda a la izquierda), z hacia arriba.
  //:   arriba: x hacia la derecha, y hacia arriba (el frente queda abajo).
  //: `ejes`: las dos medidas del proyecto que se leen en esa vista.
  Vi.VISTAS = [
    { id: "perspectiva", giro: 0.62, alza: 0.5, ejes: [0, 1, 2] },
    { id: "frente", giro: 0, alza: 0, ejes: [0, 2] },
    { id: "lado", giro: -Math.PI / 2, alza: 0, ejes: [1, 2] },
    { id: "arriba", giro: 0, alza: Math.PI / 2, ejes: [0, 1] },
  ];
  //: La hoja, en puntos: cuatro cuadros iguales. El lado mayor es el tope de una foto (bin/foto_formato.py).
  Vi.HOJA = { ancho: 1600, alto: 1200 };
  //: El aire alrededor del dibujo en cada cuadro, y la franja de arriba, donde van el número y las medidas.
  Vi.MARGEN = 52;
  Vi.CABEZA = 46;
  //: Dos caras vecinas del mismo cuerpo llevan una línea entre ellas si giran más que esto. Menos es una curva.
  Vi.QUIEBRE = Math.cos((28 * Math.PI) / 180);
  //: A lo más cuántas piezas llevan su nombre en la perspectiva: las que más se ven.
  Vi.MAX_ROTULOS = 16;
  //: La letra de un nombre (alto en puntos; el ancho de cada letra, en partes de ese alto: es una letra de ancho fijo).
  Vi.LETRA = { alto: 17, ancho: 0.62, aire: 5 };
  //: Los colores: el papel, la línea, el suelo, y un cuerpo sin color propio (madera) o que no corta la CNC (metal).
  Vi.COLORES = { papel: [255, 255, 255], linea: [34, 34, 34], suelo: [150, 150, 150], madera: [0.86, 0.72, 0.52], metal: [0.66, 0.69, 0.74] };
  //: De dónde viene la luz, en el espacio del mueble. La misma del visor y del dibujo en líneas.
  const LUZ = (() => { const v = [0.45, -0.55, 0.75], l = Math.hypot(...v); return v.map((x) => x / l); })();
  const EJES = ["x", "y", "z"];

  /** La cámara de ui/motor/dibujo.js: lleva un punto del mueble a [x papel, y papel (hacia abajo), hondo (más es más cerca)]. */
  function camara(giro, alza) {
    const cg = Math.cos(giro), sg = Math.sin(giro);
    const a = -Math.PI / 2 + alza, ca = Math.cos(a), sa = Math.sin(a);
    return (x0, y0, z) => {
      const x = x0 * cg - y0 * sg, y = x0 * sg + y0 * cg;
      return [x, -(y * ca - z * sa), y * sa + z * ca];
    };
  }

  /**
   * Los cuerpos de la receta como triángulos en el espacio del mueble: {id, copia, color, pts: [x, y, z…], nor: una normal
   * por triángulo}. Los cuerpos de una muestra que no son del proyecto (la pared, lo de uso) no van.
   */
  function mallas(receta, colores) {
    const out = [], locales = new Map();
    for (const c of C.de(receta)) {
      if (c.clase === "pared" || c.clase === "uso" || c.clase === "idea") continue;
      // Las copias de una pieza comparten su malla. Dos piezas distintas pueden compartir el contorno (una base y su
      // cubierta, de otro grueso): la malla es de ese contorno con esos huecos y ese grueso.
      const hechas = locales.get(c.contorno) || [];
      let v = (hechas.find((x) => x.huecos === c.huecos && x.grueso === c.grueso) || {}).v;
      if (!v) {
        try { v = G.extruir({ contorno: c.contorno, huecos: c.huecos, grueso: c.grueso }); } catch { v = new Float32Array(0); }
        hechas.push({ huecos: c.huecos, grueso: c.grueso, v });
        locales.set(c.contorno, hechas);
      }
      const P = G.POR_VERTICE, n = Math.floor(v.length / P / 3) * 3;
      if (!n) continue;
      const a = C.aGlobal(c.pos, c.rot);
      const pts = new Float32Array(n * 3), nor = new Float32Array(n);
      let bien = true;
      for (let i = 0; i < n; i++) {
        const q = a([v[i * P], v[i * P + 1]], v[i * P + 2]);
        if (!Number.isFinite(q[0] + q[1] + q[2])) { bien = false; break; }
        pts[i * 3] = q[0]; pts[i * 3 + 1] = q[1]; pts[i * 3 + 2] = q[2];
      }
      if (!bien) continue;
      for (let t = 0; t < n / 3; t++) {
        const d = C.direccion([v[t * 3 * P + 3], v[t * 3 * P + 4], v[t * 3 * P + 5]], c.rot);
        nor[t * 3] = d[0]; nor[t * 3 + 1] = d[1]; nor[t * 3 + 2] = d[2];
      }
      const propio = colores && colores[c.material];
      out.push({ id: String(c.id), copia: c.copia || 0, pts, nor,
        color: Array.isArray(propio) && propio.length >= 3 ? propio : c.cnc === false ? Vi.COLORES.metal : Vi.COLORES.madera });
    }
    return out;
  }

  /** La caja del proyecto armado, en mm: [[x0, y0, z0], [x1, y1, z1]]. */
  function cajaDe(ms) {
    const k = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (const m of ms) for (let i = 0; i < m.pts.length; i++) {
      const e = i % 3, x = m.pts[i];
      if (x < k[0][e]) k[0][e] = x;
      if (x > k[1][e]) k[1][e] = x;
    }
    return k;
  }

  /**
   * Una vista pintada en un cuadro de w × h puntos. Devuelve los colores (rgba), quién se ve en cada punto y cuánto se ve
   * de cada cuerpo. `k` es la escala (puntos por mm).
   */
  function pintarVista(ms, vista, w, h, suelo) {
    const ver = camara(vista.giro, vista.alza);
    // Todo a papel, y el cuadro que lo contiene.
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const pp = ms.map((m) => {
      const p = new Float32Array(m.pts.length);
      for (let i = 0; i < m.pts.length; i += 3) {
        const q = ver(m.pts[i], m.pts[i + 1], m.pts[i + 2]);
        p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2];
        if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0];
        if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1];
      }
      return p;
    });
    const bw = Math.max(1e-6, x1 - x0), bh = Math.max(1e-6, y1 - y0);
    const k = Math.min((w - 2 * Vi.MARGEN) / bw, (h - Vi.CABEZA - 2 * Vi.MARGEN) / bh);
    const ox = (w - bw * k) / 2 - x0 * k, oy = Vi.CABEZA + (h - Vi.CABEZA - bh * k) / 2 - y0 * k;
    const N = w * h;
    const hondo = new Float32Array(N).fill(-Infinity), quien = new Int16Array(N).fill(-1);
    const nx = new Int8Array(N), ny = new Int8Array(N), nz = new Int8Array(N), tono = new Uint8Array(N);
    for (let b = 0; b < ms.length; b++) {
      const p = pp[b], nor = ms[b].nor;
      for (let t = 0; t < nor.length / 3; t++) {
        const n0 = nor[t * 3], n1 = nor[t * 3 + 1], n2 = nor[t * 3 + 2];
        // Una cara que mira para el otro lado no se ve: el cuerpo es un sólido cerrado, y la tapa otra cara suya.
        if (ver(n0, n1, n2)[2] <= 1e-6) continue;
        const i = t * 9;
        const ax = p[i] * k + ox, ay = p[i + 1] * k + oy, az = p[i + 2];
        const bx = p[i + 3] * k + ox, by = p[i + 4] * k + oy, bz = p[i + 5];
        const cx = p[i + 6] * k + ox, cy = p[i + 7] * k + oy, cz = p[i + 8];
        const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (!(Math.abs(area) > 1e-9)) continue;
        const u0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), u1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx)));
        const v0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), v1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
        const luz = Math.max(0, n0 * LUZ[0] + n1 * LUZ[1] + n2 * LUZ[2]);
        const claro = Math.round(255 * (0.56 + 0.44 * luz));
        const q0 = Math.round(n0 * 127), q1 = Math.round(n1 * 127), q2 = Math.round(n2 * 127);
        for (let v = v0; v <= v1; v++) {
          const sy = v + 0.5;
          for (let u = u0; u <= u1; u++) {
            const sx = u + 0.5;
            const wa = ((bx - sx) * (cy - sy) - (by - sy) * (cx - sx)) / area;
            if (wa < -1e-4) continue;
            const wb = ((cx - sx) * (ay - sy) - (cy - sy) * (ax - sx)) / area;
            if (wb < -1e-4) continue;
            const wc = 1 - wa - wb;
            if (wc < -1e-4) continue;
            const d = wa * az + wb * bz + wc * cz, j = v * w + u;
            // Dos caras en el mismo plano (dos piezas que se tocan): queda la que se pintó primero, sin parpadeo.
            if (d <= hondo[j] + 0.01) continue;
            hondo[j] = d; quien[j] = b; nx[j] = q0; ny[j] = q1; nz[j] = q2; tono[j] = claro;
          }
        }
      }
    }
    // Los colores, y cuánto se ve de cada cuerpo.
    const rgba = new Uint8ClampedArray(N * 4), papel = Vi.COLORES.papel, linea = Vi.COLORES.linea;
    const ve = ms.map(() => ({ n: 0, sx: 0, sy: 0 }));
    for (let j = 0; j < N; j++) {
      const b = quien[j], o = j * 4;
      if (b < 0) { rgba[o] = papel[0]; rgba[o + 1] = papel[1]; rgba[o + 2] = papel[2]; rgba[o + 3] = 255; continue; }
      const c = ms[b].color, t = tono[j];
      rgba[o] = c[0] * t; rgba[o + 1] = c[1] * t; rgba[o + 2] = c[2] * t; rgba[o + 3] = 255;
      ve[b].n++; ve[b].sx += j % w; ve[b].sy += (j / w) | 0;
    }
    // El suelo: una raya bajo lo más bajo del proyecto, en las vistas donde arriba es arriba.
    let piso = null;
    if (suelo && vista.alza === 0) {
      piso = Math.min(h - 3, Math.round(y1 * k + oy) + 1);
      const gris = Vi.COLORES.suelo;
      for (let v = piso; v < piso + 2; v++) for (let u = 14; u < w - 14; u++) {
        const j = v * w + u, o = j * 4;
        if (quien[j] < 0) { rgba[o] = gris[0]; rgba[o + 1] = gris[1]; rgba[o + 2] = gris[2]; }
      }
    }
    // Las líneas: entre dos puntos vecinos que no son de la misma cara.
    const salto = 6 / k + 1;
    const borde = (i, j) => {
      const a = quien[i], b = quien[j];
      if (a !== b) return true;
      if (a < 0) return false;
      if ((nx[i] * nx[j] + ny[i] * ny[j] + nz[i] * nz[j]) / 16129 < Vi.QUIEBRE) return true;
      return Math.abs(hondo[i] - hondo[j]) > salto;
    };
    const raya = (j) => { const o = j * 4; rgba[o] = linea[0]; rgba[o + 1] = linea[1]; rgba[o + 2] = linea[2]; };
    let rayas = 0;
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const j = v * w + u;
      if (u + 1 < w && borde(j, j + 1)) { raya(j); raya(j + 1); rayas++; }
      if (v + 1 < h && borde(j, j + w)) { raya(j); raya(j + w); rayas++; }
    }
    return { rgba, quien, ve, k, ox, oy, piso, rayas, caja: [x0 * k + ox, y0 * k + oy, x1 * k + ox, y1 * k + oy] };
  }

  /**
   * Dónde va el nombre de cada pieza en un cuadro ya pintado: junto a la copia que más se ve, sobre el papel y no sobre el
   * dibujo cuando se puede, y sin pisar otro nombre. Devuelve [{texto, ax, ay, x, y, w, h}]: (ax, ay) es un punto de la
   * pieza a la vista; (x, y, w, h), la caja del nombre. Todo en puntos del cuadro.
   */
  function rotular(ms, p, w, h) {
    // De cada pieza, la copia que más se ve; y cuántas copias tiene.
    const mejor = new Map();
    ms.forEach((m, b) => {
      const e = mejor.get(m.id) || { b: -1, n: 0, copias: 0 };
      e.copias++;
      if (p.ve[b].n > e.n) { e.b = b; e.n = p.ve[b].n; }
      mejor.set(m.id, e);
    });
    const elegidas = [...mejor.entries()].filter(([, e]) => e.b >= 0 && e.n >= 12).sort((a, b) => b[1].n - a[1].n).slice(0, Vi.MAX_ROTULOS);
    if (!elegidas.length) return [];
    // El punto de cada una: el que se ve más cerca del centro de lo que se ve de ella.
    const de = new Map(elegidas.map(([id, e]) => [e.b, { id, e, cx: p.ve[e.b].sx / e.n, cy: p.ve[e.b].sy / e.n, d: Infinity, ax: 0, ay: 0 }]));
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const x = de.get(p.quien[v * w + u]);
      if (!x) continue;
      const d = (u - x.cx) * (u - x.cx) + (v - x.cy) * (v - x.cy);
      if (d < x.d) { x.d = d; x.ax = u; x.ay = v; }
    }
    const L = Vi.LETRA, alto = L.alto + L.aire * 2, puestos = [];
    const tapa = (x, y, a, b) => {
      let n = 0;
      for (let i = 0; i <= 4; i++) for (let j = 0; j <= 2; j++) {
        const u = Math.round(x + (a * i) / 4), v = Math.round(y + (b * j) / 2);
        if (u >= 0 && u < w && v >= 0 && v < h && p.quien[v * w + u] >= 0) n++;
      }
      return n;
    };
    // La raya de un rótulo va de su punto a lo más cercano de su caja (como la dibuja Vi.pintar). Para que se lea de qué
    // pieza es cada nombre, una raya no cruza la de otro rótulo ni pasa junto al punto de otra pieza, y una caja no tapa el
    // punto de otra.
    const fin = (x, y, a, b, ax, ay) => [Math.max(x, Math.min(x + a, ax)), Math.max(y, Math.min(y + b, ay))];
    const giro = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const cruzan = (a, b, c, d) => giro(a, b, c) * giro(a, b, d) < 0 && giro(c, d, a) * giro(c, d, b) < 0;
    const lejos = (q, a, b) => {
      const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy;
      const t = l2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * vx + (q[1] - a[1]) * vy) / l2)) : 0;
      return Math.hypot(q[0] - a[0] - vx * t, q[1] - a[1] - vy * t);
    };
    const puntos = [...de.values()];
    const out = [];
    for (const x of de.values()) {
      const texto = x.e.copias > 1 ? `${x.id} ×${x.e.copias}` : x.id;
      const a = Math.ceil(texto.length * L.alto * L.ancho) + L.aire * 2;
      let elegido = null;
      for (const r of [18, 40, 66, 96, 130]) for (let g = 0; g < 8; g++) {
        const dx = Math.cos((g * Math.PI) / 4), dy = Math.sin((g * Math.PI) / 4);
        const px = Math.round(x.ax + dx * r + (dx < -0.5 ? -a : dx > 0.5 ? 0 : -a / 2));
        const py = Math.round(x.ay + dy * r + (dy < -0.5 ? -alto : dy > 0.5 ? 0 : -alto / 2));
        if (px < 6 || py < Vi.CABEZA || px + a > w - 6 || py + alto > h - 6) continue;
        if (puestos.some((q) => px < q.x + q.w + 4 && q.x < px + a + 4 && py < q.y + q.h + 4 && q.y < py + alto + 4)) continue;
        const desde = [x.ax, x.ay], hasta = fin(px, py, a, alto, x.ax, x.ay);
        let pena = tapa(px, py, a, alto) * 10 + r * 0.1;
        for (const q of puestos) if (cruzan(desde, hasta, [q.ax, q.ay], fin(q.x, q.y, q.w, q.h, q.ax, q.ay))) pena += 400;
        for (const q of puntos) {
          if (q === x) continue;
          if (lejos([q.ax, q.ay], desde, hasta) < 9) pena += 300;
          if (q.ax > px - 5 && q.ax < px + a + 5 && q.ay > py - 5 && q.ay < py + alto + 5) pena += 300;
        }
        for (const q of puestos) if (lejos(desde, [q.ax, q.ay], fin(q.x, q.y, q.w, q.h, q.ax, q.ay)) < 9) pena += 300;
        if (!elegido || pena < elegido.pena) elegido = { pena, x: px, y: py };
      }
      if (!elegido) continue;
      const r = { texto, ax: x.ax, ay: x.ay, x: elegido.x, y: elegido.y, w: a, h: alto };
      puestos.push(r);
      out.push(r);
    }
    return out;
  }

  const mm = (x) => String(Math.round(x));

  /**
   * La hoja de un diseño, en números: cuatro cuadros pintados y lo que se escribe encima.
   * @param {Object} receta
   * @param {Object} [opc] {colores: {material: [r, g, b] de 0 a 1}, suelo: true si el proyecto se apoya en el suelo o en una
   *   mesa (va una raya bajo él en las vistas de frente y de lado), ancho, alto: los de la hoja}
   * @returns {Object|null} {ancho, alto, caja: [[x0, y0, z0], [x1, y1, z1]] en mm, mide: [x, y, z] en mm, paneles: [{id, n,
   *   x, y, w, h, rgba, mide: "x 900 · z 450 mm", ejes: [{letra, dx, dy}], rotulos, piso, k}], piezas: ids que se dibujaron,
   *   ocultas: ids que no se ven en ninguna vista, triangulos}. null si no hay nada que dibujar.
   */
  Vi.hoja = function (receta, opc) {
    const o = opc || {};
    let ms;
    try { ms = mallas(receta, o.colores); } catch { ms = []; }
    if (!ms.length) return null;
    const W = o.ancho > 0 ? Math.round(o.ancho) : Vi.HOJA.ancho, H = o.alto > 0 ? Math.round(o.alto) : Vi.HOJA.alto;
    const w = W >> 1, h = H >> 1;
    if (w < 2 * Vi.MARGEN + 40 || h < Vi.CABEZA + 2 * Vi.MARGEN + 40) return null;
    const caja = cajaDe(ms), mide = [0, 1, 2].map((e) => caja[1][e] - caja[0][e]);
    const vistas = new Map();
    const paneles = Vi.VISTAS.map((vista, n) => {
      const p = pintarVista(ms, vista, w, h, !!o.suelo);
      const ver = camara(vista.giro, vista.alza);
      ms.forEach((m, b) => { if (p.ve[b].n > 0) vistas.set(m.id, (vistas.get(m.id) || 0) + p.ve[b].n); });
      return {
        id: vista.id, n: n + 1, x: (n % 2) * w, y: (n >> 1) * h, w, h, rgba: p.rgba, k: p.k, piso: p.piso, rayas: p.rayas,
        dibujo: p.caja,
        mide: vista.ejes.map((e) => `${EJES[e]} ${mm(mide[e])}`).join(" · ") + " mm",
        // Hacia dónde va cada eje en el papel de esta vista (0, 0 si apunta a quien mira).
        ejes: EJES.map((letra, e) => { const q = ver(e === 0 ? 1 : 0, e === 1 ? 1 : 0, e === 2 ? 1 : 0); return { letra, dx: q[0], dy: q[1] }; }),
        rotulos: vista.id === "perspectiva" ? rotular(ms, p, w, h) : [],
        ve: Object.fromEntries([...new Set(ms.map((m) => m.id))].map((id) => [id, ms.reduce((s, m, b) => s + (m.id === id ? p.ve[b].n : 0), 0)])),
      };
    });
    const ids = [...new Set(ms.map((m) => m.id))];
    return { ancho: w * 2, alto: h * 2, caja, mide, paneles, piezas: ids, ocultas: ids.filter((id) => !vistas.get(id)),
      triangulos: ms.reduce((s, m) => s + m.nor.length / 3, 0) };
  };

  /**
   * Pinta la hoja en un lienzo 2D del tamaño de la hoja (hoja.ancho × hoja.alto): los cuatro cuadros, su número, sus
   * medidas, los ejes y el nombre de cada pieza. No usa nada del idioma de la pantalla: números, letras de eje e ids.
   * @param {CanvasRenderingContext2D} ctx
   */
  Vi.pintar = function (ctx, hoja) {
    const fuente = (peso, px) => `${peso} ${px}px ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, hoja.ancho, hoja.alto);
    for (const p of hoja.paneles) {
      const im = ctx.createImageData(p.w, p.h);
      im.data.set(p.rgba);
      ctx.putImageData(im, p.x, p.y);
    }
    ctx.textBaseline = "top";
    ctx.lineJoin = "round";
    for (const p of hoja.paneles) {
      ctx.strokeStyle = "#b9b9b9";
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
      ctx.fillStyle = "#111111";
      ctx.font = fuente(700, 30);
      ctx.fillText(String(p.n), p.x + 14, p.y + 9);
      ctx.font = fuente(500, 18);
      ctx.fillText(p.mide, p.x + 50, p.y + 17);
      // Los ejes, abajo a la izquierda: hacia dónde crece cada medida de la receta en esta vista.
      const ex = p.x + 44, ey = p.y + p.h - 44;
      ctx.font = fuente(600, 15);
      for (const e of p.ejes) {
        const l = Math.hypot(e.dx, e.dy);
        if (l < 0.2) continue;
        const tx = ex + (e.dx / l) * 26 * Math.max(0.55, l), ty = ey + (e.dy / l) * 26 * Math.max(0.55, l);
        ctx.strokeStyle = "#555555";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.fillStyle = "#333333";
        ctx.fillText(e.letra, tx + (e.dx / l) * 9 - 4, ty + (e.dy / l) * 9 - 8);
      }
      // Los nombres de las piezas, cada uno con una raya hasta un punto de su pieza.
      ctx.font = fuente(600, Vi.LETRA.alto);
      for (const r of p.rotulos) {
        const cx = Math.max(r.x, Math.min(r.x + r.w, r.ax)), cy = Math.max(r.y, Math.min(r.y + r.h, r.ay));
        ctx.strokeStyle = "#111111";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(p.x + r.ax, p.y + r.ay); ctx.lineTo(p.x + cx, p.y + cy); ctx.stroke();
        ctx.fillStyle = "#111111";
        ctx.beginPath(); ctx.arc(p.x + r.ax, p.y + r.ay, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(p.x + r.x, p.y + r.y, r.w, r.h);
        ctx.strokeRect(p.x + r.x + 0.5, p.y + r.y + 0.5, r.w - 1, r.h - 1);
        ctx.fillStyle = "#111111";
        ctx.fillText(r.texto, p.x + r.x + Vi.LETRA.aire, p.y + r.y + Vi.LETRA.aire);
      }
    }
  };

  globalThis.TallaVistas = Vi;
  if (typeof module === "object" && module.exports) module.exports = Vi;
})();
