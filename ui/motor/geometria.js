// Geometría de Talla: contornos en MILÍMETROS, offsets, triangulación con huecos y extrusión.
//
// Nace de pieza/docs/portada3d.js (leerContorno, normales, desplazar, sinLazos, triangular, extruir), con tres diferencias que
// importan: aquí las unidades son milímetros de verdad (portada3d normalizaba a 0–1, y las tolerancias venían de ahí), los
// contornos aceptan arcos elípticos y bézier además de M/L/A/Z, y la triangulación soporta HUECOS, que es lo que hace falta para
// una pieza con agujeros.
//
// Lo de aquí es la vista previa: aproximada y al instante. El código G lo arma el host, exacto, y pruebas/contrato_app.py revisa
// que los dos digan lo mismo. Nada de este archivo decide un corte.
(function () {
  "use strict";

  const G = {};
  const TAU = Math.PI * 2;

  // Tolerancias en mm. CUERDA es cuánto se permite que una curva discretizada se separe de la curva real.
  G.CUERDA = 0.05;
  G.JUNTA = 1e-4;        // dos puntos más cerca que esto son el mismo punto
  const EPS = 1e-9;

  /* ---------- Básicos ---------- */

  // Área con signo (shoelace): positiva si el contorno va en sentido antihorario.
  G.area = function (p) {
    let a = 0;
    for (let i = 0, n = p.length; i < n; i++) {
      const q = p[i], r = p[(i + 1) % n];
      a += q[0] * r[1] - r[0] * q[1];
    }
    return a / 2;
  };

  G.perimetro = function (p) {
    let l = 0;
    for (let i = 0, n = p.length; i < n; i++) {
      const q = p[i], r = p[(i + 1) % n];
      l += Math.hypot(r[0] - q[0], r[1] - q[1]);
    }
    return l;
  };

  G.caja = function (p) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of p) {
      if (q[0] < x0) x0 = q[0];
      if (q[1] < y0) y0 = q[1];
      if (q[0] > x1) x1 = q[0];
      if (q[1] > y1) y1 = q[1];
    }
    return { x: x0, y: y0, ancho: x1 - x0, alto: y1 - y0 };
  };

  // Deja el contorno en el sentido pedido (true = antihorario) sin copiarlo si ya está.
  G.orientar = function (p, antihorario) {
    return G.area(p) < 0 === !!antihorario ? p.slice().reverse() : p;
  };

  // ¿El punto está dentro del contorno? Cruces de rayo, con los bordes contados de forma consistente.
  G.dentro = function (q, p) {
    let d = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const a = p[i], b = p[j];
      if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) d = !d;
    }
    return d;
  };

  /* ---------- Leer un contorno de la receta ---------- */

  // Cuántos tramos para que una curva de este radio no se separe más de `cuerda` de la real.
  function tramos(radio, barrido, cuerda) {
    if (!(radio > 0)) return 1;
    const c = Math.min(cuerda, radio * 0.999);
    const paso = 2 * Math.acos(1 - c / radio);
    return Math.max(1, Math.min(720, Math.ceil(Math.abs(barrido) / paso)));
  }

  // Arco elíptico de SVG, de (x0,y0) a (x,y). Parametrización por centro, según la especificación (F.6.5), así que acepta
  // elipses y rotación, no solo círculos.
  function arco(pts, x0, y0, rx, ry, giro, grande, sentido, x, y, cuerda) {
    rx = Math.abs(rx);
    ry = Math.abs(ry);
    if (rx < EPS || ry < EPS || (Math.abs(x - x0) < EPS && Math.abs(y - y0) < EPS)) {
      pts.push([x, y]);
      return;
    }
    const f = (giro * Math.PI) / 180, cf = Math.cos(f), sf = Math.sin(f);
    const dx = (x0 - x) / 2, dy = (y0 - y) / 2;
    const x1 = cf * dx + sf * dy, y1 = -sf * dx + cf * dy;
    const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
    if (lam > 1) {
      const s = Math.sqrt(lam);
      rx *= s;
      ry *= s;
    }
    const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
    const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
    let k = den > EPS ? Math.sqrt(Math.max(0, num / den)) : 0;
    if (!!grande === !!sentido) k = -k;
    const cx1 = (k * rx * y1) / ry, cy1 = (-k * ry * x1) / rx;
    const cx = cf * cx1 - sf * cy1 + (x0 + x) / 2, cy = sf * cx1 + cf * cy1 + (y0 + y) / 2;

    const ux = (x1 - cx1) / rx, uy = (y1 - cy1) / ry;
    const vx = (-x1 - cx1) / rx, vy = (-y1 - cy1) / ry;
    const t0 = Math.atan2(uy, ux);
    let dt = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    if (!sentido && dt > 0) dt -= TAU;
    if (sentido && dt < 0) dt += TAU;

    const n = tramos(Math.max(rx, ry), dt, cuerda);
    for (let s = 1; s <= n; s++) {
      const t = t0 + (dt * s) / n, ct = Math.cos(t), st = Math.sin(t);
      pts.push([cx + rx * cf * ct - ry * sf * st, cy + rx * sf * ct + ry * cf * st]);
    }
  }

  // Bézier cúbica y cuadrática: los tramos salen del largo del polígono de control, que siempre es mayor o igual que la curva.
  function bezier(pts, p0, c1, c2, p3, cuerda) {
    const l = Math.hypot(c1[0] - p0[0], c1[1] - p0[1]) + Math.hypot(c2[0] - c1[0], c2[1] - c1[1])
            + Math.hypot(p3[0] - c2[0], p3[1] - c2[1]);
    const n = Math.max(1, Math.min(720, Math.ceil(l / Math.max(cuerda * 6, 1e-3))));
    for (let s = 1; s <= n; s++) {
      const t = s / n, u = 1 - t;
      const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      pts.push([a * p0[0] + b * c1[0] + c * c2[0] + d * p3[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p3[1]]);
    }
  }

  /**
   * Convierte el contorno de una receta en puntos, en milímetros.
   * @param {Array} cmds comandos [["M",x,y],["L",x,y],["C",…],["Q",…],["A",rx,ry,giro,grande,sentido,x,y],["Z"]]
   * @param {Object} [opc] {cuerda, antihorario}
   * @returns {Array<[number,number]>} sin repetir el punto de cierre
   */
  G.leerContorno = function (cmds, opc) {
    const o = opc || {}, cuerda = o.cuerda || G.CUERDA;
    if (!Array.isArray(cmds) || !cmds.length) return [];
    const pts = [];
    let x = 0, y = 0;
    for (const cm of cmds) {
      if (!Array.isArray(cm) || !cm.length) continue;
      const c = cm[0];
      if (c === "M" || c === "L") {
        x = cm[1];
        y = cm[2];
        pts.push([x, y]);
      } else if (c === "C") {
        bezier(pts, [x, y], [cm[1], cm[2]], [cm[3], cm[4]], [cm[5], cm[6]], cuerda);
        x = cm[5];
        y = cm[6];
      } else if (c === "Q") {
        // Una cuadrática es una cúbica con los dos controles a dos tercios del punto de control.
        const c1 = [x + (2 / 3) * (cm[1] - x), y + (2 / 3) * (cm[2] - y)];
        const c2 = [cm[3] + (2 / 3) * (cm[1] - cm[3]), cm[4] + (2 / 3) * (cm[2] - cm[4])];
        bezier(pts, [x, y], c1, c2, [cm[3], cm[4]], cuerda);
        x = cm[3];
        y = cm[4];
      } else if (c === "A") {
        arco(pts, x, y, cm[1], cm[2], cm[3], cm[4], cm[5], cm[6], cm[7], cuerda);
        x = cm[6];
        y = cm[7];
      }
      // Z no agrega punto: el contorno se guarda sin repetir el primero.
    }
    // Fuera el punto final si repite el primero, y fuera los puntos pegados.
    const p = [];
    for (const q of pts) {
      const u = p[p.length - 1];
      if (!u || Math.hypot(q[0] - u[0], q[1] - u[1]) > G.JUNTA) p.push(q);
    }
    while (p.length > 1 && Math.hypot(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]) <= G.JUNTA) p.pop();
    return o.antihorario === false ? p : G.orientar(p, true);
  };

  /* ---------- Offsets ---------- */

  // Normal promediada por vértice, con el factor de la esquina: en un pico, la normal se alarga para que el borde desplazado
  // mantenga la distancia. Acotado para que una esquina muy aguda no se vaya al infinito.
  G.normales = function (p) {
    const N = p.length, n = [];
    for (let i = 0; i < N; i++) {
      const a = p[(i - 1 + N) % N], b = p[i], c = p[(i + 1) % N];
      let x1 = b[1] - a[1], y1 = -(b[0] - a[0]);
      const l1 = Math.hypot(x1, y1) || 1;
      x1 /= l1;
      y1 /= l1;
      let x2 = c[1] - b[1], y2 = -(c[0] - b[0]);
      const l2 = Math.hypot(x2, y2) || 1;
      x2 /= l2;
      y2 /= l2;
      let x = x1 + x2, y = y1 + y2;
      const l = Math.hypot(x, y) || 1;
      x /= l;
      y /= l;
      n.push([x, y, 1 / Math.max(0.55, x * x1 + y * y1)]);
    }
    return n;
  };

  // Al meter un contorno hacia adentro se forman lazos chicos en las curvas cerradas: cada lazo se junta en su punto de cruce.
  // Se conserva la cantidad de índices, para que los anillos de la extrusión sigan calzando.
  G.sinLazos = function (p) {
    const N = p.length;
    const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let vuelta = 0; vuelta < 40; vuelta++) {
      let hubo = false;
      for (let i = 0; i < N && !hubo; i++) {
        const a = p[i], b = p[(i + 1) % N];
        for (let k = 2; k < N / 2 && !hubo; k++) {
          const j = (i + k) % N, c = p[j], d = p[(j + 1) % N];
          const d1 = cr(a, b, c), d2 = cr(a, b, d), d3 = cr(c, d, a), d4 = cr(c, d, b);
          if (d1 * d2 < 0 && d3 * d4 < 0) {
            const t = d3 / (d3 - d4), x = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
            for (let m = 1; m <= k; m++) p[(i + m) % N] = x;
            hubo = true;
          }
        }
      }
      if (!hubo) break;
    }
    return p;
  };

  /**
   * Desplaza un contorno `d` milímetros: positivo hacia afuera, negativo hacia adentro.
   * Es la vista previa de la compensación del radio de la fresa, no el corte: el offset exacto lo hace el host.
   */
  G.desplazar = function (p, d, n) {
    const nn = n || G.normales(p);
    return G.sinLazos(p.map((q, i) => [q[0] + nn[i][0] * d * nn[i][2], q[1] + nn[i][1] * d * nn[i][2]]));
  };

  // Quita puntos que no aportan forma: guarda uno cuando la curva ya giró lo suficiente o el tramo se hizo largo.
  G.simplificar = function (p, giroMax, largoMax) {
    if (p.length < 4) return p.slice();
    const gm = giroMax || 0.09, lm = largoMax || 8;
    const res = [p[0]];
    let acum = 0, largo = 0;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], c = p[(i + 1) % p.length];
      const t1 = Math.atan2(b[1] - a[1], b[0] - a[0]), t2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
      let g = t2 - t1;
      if (g > Math.PI) g -= TAU;
      if (g < -Math.PI) g += TAU;
      acum += g;
      largo += Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (Math.abs(acum) > gm || largo > lm) {
        res.push(b);
        acum = 0;
        largo = 0;
      }
    }
    return res;
  };

  /* ---------- Triangulación, con huecos ---------- */

  const cruz = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

  function cortan(a, b, c, d) {
    const d1 = cruz(a, b, c), d2 = cruz(a, b, d), d3 = cruz(c, d, a), d4 = cruz(c, d, b);
    return d1 * d2 < -EPS && d3 * d4 < -EPS;
  }

  // Oreja a oreja (ear clipping) sobre un polígono simple antihorario, cóncavo incluido.
  function orejas(p, idx) {
    const tri = [];
    const dentroTri = (q, a, b, c) => cruz(a, b, q) > EPS && cruz(b, c, q) > EPS && cruz(c, a, q) > EPS;
    let guardia = 0;
    while (idx.length > 3 && guardia++ < 60000) {
      let corto = false;
      for (let i = 0; i < idx.length; i++) {
        const ia = idx[(i - 1 + idx.length) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
        const a = p[ia], b = p[ib], c = p[ic];
        if (cruz(a, b, c) <= EPS) continue;
        let oreja = true;
        for (const j of idx) {
          if (j === ia || j === ib || j === ic) continue;
          const q = p[j];
          if ((q[0] === a[0] && q[1] === a[1]) || (q[0] === c[0] && q[1] === c[1])) continue;
          if (dentroTri(q, a, b, c)) {
            oreja = false;
            break;
          }
        }
        if (!oreja) continue;
        tri.push(ia, ib, ic);
        idx.splice(i, 1);
        corto = true;
        break;
      }
      if (!corto) break;
    }
    if (idx.length === 3) tri.push(idx[0], idx[1], idx[2]);
    return tri;
  }

  /**
   * Triangula una cara con huecos. Cada hueco se une al contorno exterior por un puente (el segmento más corto que no cruza
   * nada), con lo que el polígono con agujeros queda convertido en uno simple y las orejas ya sirven.
   * @returns {{puntos: Array, triangulos: Array<number>}} puntos incluye los vértices duplicados de los puentes
   */
  G.triangular = function (contorno, huecos) {
    let p = G.orientar(contorno, true).slice();
    let aro = p.map((_, i) => i);
    const hs = (huecos || []).filter((h) => h && h.length >= 3).map((h) => G.orientar(h, false));

    // Los huecos entran de derecha a izquierda: el puente de uno nunca tapa al siguiente.
    hs.sort((a, b) => G.caja(b).x + G.caja(b).ancho - (G.caja(a).x + G.caja(a).ancho));

    for (const h of hs) {
      const base = p.length;
      for (const q of h) p.push(q);
      const indicesH = h.map((_, i) => base + i);

      // Aristas que el puente no puede cruzar: el aro actual y los huecos ya metidos, más este hueco.
      const aristas = [];
      for (let i = 0; i < aro.length; i++) aristas.push([aro[i], aro[(i + 1) % aro.length]]);
      for (let i = 0; i < indicesH.length; i++) aristas.push([indicesH[i], indicesH[(i + 1) % indicesH.length]]);

      let mejor = null;
      for (const ih of indicesH) {
        for (const ia of aro) {
          const a = p[ih], b = p[ia];
          const largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (mejor && largo >= mejor.largo) continue;
          let libre = true;
          for (const [u, v] of aristas) {
            if (u === ih || v === ih || u === ia || v === ia) continue;
            if (cortan(a, b, p[u], p[v])) {
              libre = false;
              break;
            }
          }
          if (libre) mejor = { ih, ia, largo };
        }
      }
      if (!mejor) continue;              // hueco que no se pudo unir: se deja fuera antes que romper la cara

      // Cortar el aro en `ia` y meter el hueco entero, volviendo por el mismo puente.
      const corte = aro.indexOf(mejor.ia);
      const desdeH = indicesH.indexOf(mejor.ih);
      const vuelta = [];
      for (let i = 0; i <= indicesH.length; i++) vuelta.push(indicesH[(desdeH + i) % indicesH.length]);
      aro = aro.slice(0, corte + 1).concat(vuelta, [mejor.ia], aro.slice(corte + 1));
    }

    return { puntos: p, triangulos: orejas(p, aro.slice()) };
  };

  /* ---------- Extrusión ---------- */

  /**
   * Una pieza plana en 3D: cara de arriba en z = grueso, cara de abajo en z = 0, y las paredes del contorno y de cada hueco.
   * Devuelve vértices intercalados: posición (3), normal (3), cara (1: 1 arriba, 0 canto, -1 abajo).
   * @param {Object} pieza {contorno, huecos, grueso, cuerda}
   */
  G.extruir = function (pieza) {
    const grueso = pieza.grueso > 0 ? pieza.grueso : 1;
    const cuerda = pieza.cuerda || G.CUERDA;
    const fuera = G.leerContorno(pieza.contorno, { cuerda });
    if (fuera.length < 3) return new Float32Array(0);
    const huecos = (pieza.huecos || []).map((h) => G.leerContorno(h, { cuerda })).filter((h) => h.length >= 3);

    const v = [];
    const pon = (x, y, z, nx, ny, nz, cara) => v.push(x, y, z, nx, ny, nz, cara);

    // Paredes. El contorno exterior mira hacia afuera; los huecos, hacia adentro.
    const pared = (p, haciaAfuera) => {
      const N = p.length;
      for (let i = 0; i < N; i++) {
        const a = p[i], b = p[(i + 1) % N];
        let nx = b[1] - a[1], ny = -(b[0] - a[0]);
        const l = Math.hypot(nx, ny) || 1;
        nx = (nx / l) * (haciaAfuera ? 1 : -1);
        ny = (ny / l) * (haciaAfuera ? 1 : -1);
        const q = [[a, 0], [b, 0], [b, grueso], [a, grueso]];
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const [pt, z] = q[k];
          pon(pt[0], pt[1], z, nx, ny, 0, 0);
        }
      }
    };
    pared(G.orientar(fuera, true), true);
    for (const h of huecos) pared(G.orientar(h, false), false);

    // Caras: la de arriba con los triángulos tal cual, la de abajo con el orden invertido para que mire al otro lado.
    const { puntos, triangulos } = G.triangular(fuera, huecos);
    for (let i = 0; i < triangulos.length; i += 3) {
      const t = [triangulos[i], triangulos[i + 1], triangulos[i + 2]];
      for (const k of t) pon(puntos[k][0], puntos[k][1], grueso, 0, 0, 1, 1);
      for (const k of [t[0], t[2], t[1]]) pon(puntos[k][0], puntos[k][1], 0, 0, 0, -1, -1);
    }
    return new Float32Array(v);
  };

  G.POR_VERTICE = 7;        // posición (3) + normal (3) + cara (1)

  globalThis.TallaGeo = G;
})();
