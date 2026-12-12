/**
 * calco — de una imagen a contornos que una fresa puede seguir. Sin librerías.
 *
 * Cuando la persona quiere que su proyecto lleve una forma exacta (un logo, una silueta, un dibujo), no la dibuja la IA a
 * ojo mirando una foto: la calca Talla, con código. La IA decide solo en qué pieza va, dónde y de qué tamaño.
 *
 * El camino:
 *   1. La máscara: qué es dibujo y qué es fondo. En una imagen con transparencia, el dibujo es lo que no es transparente
 *      (un logo blanco sobre fondo transparente se calca igual que uno negro). En una imagen sin transparencia se separa
 *      por lo claro u oscuro que es cada punto, con el umbral de Otsu, y el fondo es lo que domina en la orilla.
 *   2. Los contornos: se sigue la frontera entre dibujo y fondo (marching squares), interpolando entre puntos vecinos:
 *      así la orilla no sale en escalera. Cada contorno sale cerrado. Los de afuera van en sentido antihorario y los
 *      huecos (el centro de una «O») en sentido horario.
 *   3. La limpieza: se botan las motas, y cada contorno se deja con los puntos que hacen falta (Douglas-Peucker).
 *   4. La medida: todo queda en una caja cuyo lado mayor mide K.LADO, con el centro en el origen y la Y hacia arriba,
 *      como el contorno de una pieza. El tamaño de verdad se lo da después quien lo pone en una pieza.
 *
 * Aquí no hay ninguna pantalla: entra {ancho, alto, datos} (los puntos RGBA de un lienzo) y salen números. Así se prueba
 * con formas conocidas (pruebas/calco.mjs). Nunca lanza: una imagen que no se entiende devuelve un calco sin contornos.
 */
(function () {
  "use strict";
  const K = {};

  //: El lado mayor de un calco, en sus propias unidades. Lo mismo que CALCO_LADO en bin/receta_formato.py.
  K.LADO = 1000;
  //: Cuántos contornos y cuántos puntos lleva un calco, a lo más (CALCO en bin/receta_formato.py). Si salen más contornos
  //: quedan los más grandes; si salen más puntos, se calca con menos detalle.
  K.MAX_CONTORNOS = 40;
  K.MAX_PUNTOS = 2000;
  //: El lado mayor, en puntos, de la imagen que se calca. La interfaz la achica a esto antes: más grande no mejora el
  //: calco y lo hace lento.
  K.LIENZO = 640;
  //: El detalle: de 1 (pocas rectas) a 5 (sigue cada curva). Es cuánto se puede apartar el calco de la orilla de verdad,
  //: en puntos de la imagen.
  K.DETALLE = [1, 5, 3];
  K.APARTA = [2.4, 1.6, 1, 0.6, 0.35];
  //: Desde qué opacidad (0 a 255) un punto cuenta como dibujo en una imagen con transparencia.
  K.OPACO = 128;
  //: Cuánta de la imagen tiene que ser transparente para calcar por transparencia y no por claro u oscuro.
  K.TRANSPARENTE = 0.02;

  const entero = (x, a, b, f) => (Number.isFinite(x) ? Math.max(a, Math.min(b, Math.round(x))) : f);

  /** Lo claro que es un punto, de 0 a 255. */
  const luz = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

  /**
   * El umbral de Otsu sobre una cuenta de 256 casillas: el que mejor separa dos grupos. Cuando varios umbrales separan
   * igual de bien (una imagen de solo negro y blanco: cualquiera entre los dos sirve), va el del medio. Con el primero,
   * un logo negro puro sobre blanco puro quedaba con el umbral en 0 y no se calcaba nada.
   */
  function otsu(cuenta, total) {
    let suma = 0;
    for (let i = 0; i < 256; i++) suma += i * cuenta[i];
    let sumaB = 0, pesoB = 0, desde = 127, hasta = 127, max = -1;
    for (let t = 0; t < 256; t++) {
      pesoB += cuenta[t];
      if (!pesoB) continue;
      const pesoF = total - pesoB;
      if (!pesoF) break;
      sumaB += t * cuenta[t];
      const mB = sumaB / pesoB, mF = (suma - sumaB) / pesoF, entre = pesoB * pesoF * (mB - mF) * (mB - mF);
      if (entre > max * (1 + 1e-12)) { max = entre; desde = hasta = t; } else if (entre >= max * (1 - 1e-12)) hasta = t;
    }
    return Math.max(1, Math.min(254, Math.round((desde + hasta) / 2)));
  }

  /**
   * La máscara de una imagen: un campo con un número por punto, positivo donde hay dibujo y negativo donde hay fondo.
   * `o.umbral` (1 a 254) manda si viene; si no, se elige solo. Con `o.invertir` se calca lo otro: lo que Talla tomó por
   * fondo. En lo que devuelve, `invertido` dice que el dibujo es lo claro (o, por transparencia, lo transparente).
   * Devuelve {campo, ancho, alto, umbral, invertido, porAlfa} o null si la imagen no se entiende.
   */
  K.mascara = function (img, o) {
    o = o || {};
    const w = img && img.ancho, h = img && img.alto, d = img && img.datos;
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 2 || h < 2 || !d || d.length < w * h * 4) return null;
    const n = w * h, campo = new Float32Array(n);
    let transparentes = 0;
    for (let i = 0; i < n; i++) if (d[i * 4 + 3] < K.OPACO) transparentes++;
    const porAlfa = transparentes / n >= K.TRANSPARENTE && transparentes < n;
    let umbral, invertido;
    if (porAlfa) {
      // El dibujo es lo que no es transparente, del color que sea.
      umbral = entero(o.umbral, 1, 254, K.OPACO);
      invertido = !!o.invertir;
      for (let i = 0; i < n; i++) campo[i] = ((d[i * 4 + 3] - umbral) / 255) * (invertido ? -1 : 1);
    } else {
      const cuenta = new Uint32Array(256);
      for (let i = 0; i < n; i++) cuenta[Math.round(luz(d, i * 4))]++;
      umbral = entero(o.umbral, 1, 254, otsu(cuenta, n));
      // El fondo es lo que domina en la orilla de la imagen: si la orilla es clara, el dibujo es lo oscuro.
      let claros = 0, orilla = 0;
      const mira = (x, y) => { orilla++; if (luz(d, (y * w + x) * 4) > umbral) claros++; };
      for (let x = 0; x < w; x++) { mira(x, 0); mira(x, h - 1); }
      for (let y = 1; y < h - 1; y++) { mira(0, y); mira(w - 1, y); }
      const fondoClaro = claros * 2 >= orilla;
      invertido = !fondoClaro !== !!o.invertir;       // sobre fondo claro el dibujo es lo oscuro; con `invertir`, lo otro
      for (let i = 0; i < n; i++) campo[i] = ((umbral - luz(d, i * 4)) / 255) * (invertido ? -1 : 1);
    }
    return { campo, ancho: w, alto: h, umbral, invertido, porAlfa };
  };

  /**
   * Los contornos de una máscara: la frontera entre lo positivo y lo negativo, como lazos cerrados de puntos [x, y] en
   * puntos de la imagen (la Y hacia abajo, como en un lienzo). Fuera de la imagen todo es fondo, así que un dibujo que
   * toca la orilla igual cierra. El dibujo queda siempre del mismo lado de cada lazo.
   */
  K.lazos = function (m) {
    const w = m.ancho, h = m.alto, f = m.campo, W = w + 2;
    const FUERA = -0.5;
    // El valor en (i, j), con una fila y una columna de fondo alrededor. i de -1 a w, j de -1 a h.
    const v = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? FUERA : f[j * w + i] || -1e-6);
    // Cada cruce de la frontera con un lado de la cuadrícula tiene un nombre fijo: así dos celdas vecinas hablan del mismo
    // punto sin comparar decimales. 0: el lado horizontal que parte en (i, j); 1: el vertical.
    const llave = (i, j, vertical) => ((j + 1) * W + (i + 1)) * 2 + (vertical ? 1 : 0);
    const sigue = new Map(), punto = new Map();
    const cruce = (i, j, vertical) => {
      const k = llave(i, j, vertical);
      if (!punto.has(k)) {
        const a = v(i, j), b = vertical ? v(i, j + 1) : v(i + 1, j), t = a / (a - b);
        punto.set(k, vertical ? [i, j + t] : [i + t, j]);
      }
      return k;
    };
    for (let j = -1; j < h; j++) {
      for (let i = -1; i < w; i++) {
        const a = v(i, j), b = v(i + 1, j), c = v(i + 1, j + 1), d = v(i, j + 1);
        const caso = (a > 0 ? 1 : 0) | (b > 0 ? 2 : 0) | (c > 0 ? 4 : 0) | (d > 0 ? 8 : 0);
        if (caso === 0 || caso === 15) continue;
        // Los cuatro lados de la celda y las esquinas que une cada uno. 0 arriba, 1 derecha, 2 abajo, 3 izquierda.
        const lados = [() => cruce(i, j, false), () => cruce(i + 1, j, true), () => cruce(i, j + 1, false), () => cruce(i, j, true)];
        const esquinas = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        // Une dos lados, dejando la esquina `e` del lado que le toca: el dibujo si `tinta`, el fondo si no.
        const une = (l1, l2, e, tinta) => {
          const k1 = lados[l1](), k2 = lados[l2](), p = punto.get(k1), q = punto.get(k2), r = esquinas[e];
          const giro = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
          // El dibujo queda siempre a un mismo lado: con la Y hacia arriba, a la izquierda de quien camina.
          if ((giro < 0) === tinta) sigue.set(k1, k2); else sigue.set(k2, k1);
        };
        const corta = { 1: [3, 0, 0], 2: [0, 1, 1], 4: [1, 2, 2], 8: [2, 3, 3] };      // una sola esquina de dibujo
        const junta = { 14: [3, 0, 0], 13: [0, 1, 1], 11: [1, 2, 2], 7: [2, 3, 3] };   // una sola esquina de fondo
        if (corta[caso]) une(corta[caso][0], corta[caso][1], corta[caso][2], true);
        else if (junta[caso]) une(junta[caso][0], junta[caso][1], junta[caso][2], false);
        else if (caso === 3) une(3, 1, 0, true);         // arriba dibujo, abajo fondo
        else if (caso === 12) une(3, 1, 3, true);
        else if (caso === 6) une(0, 2, 1, true);         // derecha dibujo
        else if (caso === 9) une(0, 2, 0, true);
        else {
          // Dos esquinas opuestas de dibujo: se mira el centro para saber si el dibujo pasa de una a otra.
          const centro = (a + b + c + d) / 4 > 0;
          if (caso === 5) {            // dibujo en la esquina 0 y en la 2
            if (centro) { une(0, 1, 1, false); une(2, 3, 3, false); } else { une(3, 0, 0, true); une(1, 2, 2, true); }
          } else if (centro) { une(3, 0, 0, false); une(1, 2, 2, false); } else { une(0, 1, 1, true); une(2, 3, 3, true); }
        }
      }
    }
    const lazos = [], visto = new Set();
    for (const k0 of sigue.keys()) {
      if (visto.has(k0)) continue;
      const lazo = [];
      let k = k0, pasos = 0;
      while (k !== undefined && !visto.has(k) && pasos++ <= sigue.size) {
        visto.add(k);
        lazo.push(punto.get(k));
        k = sigue.get(k);
      }
      if (k === k0 && lazo.length >= 3) lazos.push(lazo);
    }
    return lazos;
  };

  /** El área con signo de un lazo (positiva si gira en sentido antihorario con la Y hacia arriba). */
  K.area = function (p) {
    let s = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      s += a[0] * b[1] - b[0] * a[1];
    }
    return s / 2;
  };

  /** Una línea abierta con menos puntos, sin apartarse más de `eps` (Douglas-Peucker, sin recursión). */
  function menosPuntos(p, eps) {
    const n = p.length;
    if (n < 3) return p.slice();
    const queda = new Uint8Array(n);
    queda[0] = queda[n - 1] = 1;
    const pila = [[0, n - 1]];
    while (pila.length) {
      const [a, b] = pila.pop();
      const ax = p[a][0], ay = p[a][1], dx = p[b][0] - ax, dy = p[b][1] - ay, l2 = dx * dx + dy * dy;
      let lejos = 0, cual = -1;
      for (let i = a + 1; i < b; i++) {
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((p[i][0] - ax) * dx + (p[i][1] - ay) * dy) / l2)) : 0;
        const d = Math.hypot(p[i][0] - ax - t * dx, p[i][1] - ay - t * dy);
        if (d > lejos) { lejos = d; cual = i; }
      }
      if (cual >= 0 && lejos > eps) { queda[cual] = 1; pila.push([a, cual], [cual, b]); }
    }
    return p.filter((_, i) => queda[i]);
  }

  /** Un lazo cerrado con menos puntos: se parte en dos líneas por sus dos puntos más lejanos y se limpia cada una. */
  K.simplificar = function (lazo, eps) {
    const n = lazo.length;
    if (n < 4) return lazo.slice();
    let b = 0, lejos = -1;
    for (let i = 1; i < n; i++) {
      const d = Math.hypot(lazo[i][0] - lazo[0][0], lazo[i][1] - lazo[0][1]);
      if (d > lejos) { lejos = d; b = i; }
    }
    const ida = menosPuntos(lazo.slice(0, b + 1), eps), vuelta = menosPuntos([...lazo.slice(b), lazo[0]], eps);
    return [...ida.slice(0, -1), ...vuelta.slice(0, -1)];
  };

  const red = (x) => Math.round(x * 10) / 10 || 0;

  /**
   * El calco de una imagen: {contornos, ancho, alto, puntos, islas, umbral, invertido, porAlfa, detalle}.
   *   · contornos: cada uno como los comandos de un contorno de pieza ([["M", x, y], ["L", x, y], …, ["Z"]]), en una caja
   *     de lado mayor K.LADO con el centro en el origen y la Y hacia arriba. Primero los de afuera, del más grande al más
   *     chico, y después los huecos.
   *   · ancho, alto: lo que mide esa caja (el mayor es K.LADO).
   *   · islas: si algún contorno queda adentro de otro (el centro de una «O»). Un calco así no se puede calar: lo de
   *     adentro se cae.
   * `o`: {umbral, invertir, detalle}. Sin dibujo que calcar, `contornos` viene vacío. Nunca lanza.
   */
  K.calcar = function (img, o) {
    o = o || {};
    const detalle = entero(o.detalle, K.DETALLE[0], K.DETALLE[1], K.DETALLE[2]);
    const vacio = { contornos: [], ancho: 0, alto: 0, puntos: 0, islas: false, umbral: 0, invertido: false, porAlfa: false, detalle };
    try {
      const m = K.mascara(img, o);
      if (!m) return vacio;
      const base = { ...vacio, umbral: m.umbral, invertido: m.invertido, porAlfa: m.porAlfa };
      // A una imagen más chica que K.LIENZO se le pide lo mismo en proporción.
      const escala = Math.max(m.ancho, m.alto) / K.LIENZO;
      // Con la Y hacia arriba: los de afuera quedan antihorarios (área positiva) y los huecos horarios.
      const crudos = K.lazos(m).map((l) => l.map((q) => [q[0], m.alto - 1 - q[1]]));
      let eps = K.APARTA[detalle - 1] * Math.max(escala, 0.25), lazos = [];
      for (let intento = 0; intento < 12; intento++) {
        const mota = Math.max(4, 36 * eps * eps);
        lazos = crudos.filter((l) => Math.abs(K.area(l)) >= mota).map((l) => K.simplificar(l, eps))
          .filter((l) => l.length >= 3 && Math.abs(K.area(l)) >= mota);
        lazos.sort((a, b) => Math.abs(K.area(b)) - Math.abs(K.area(a)));
        lazos = lazos.slice(0, K.MAX_CONTORNOS);
        if (lazos.reduce((s, l) => s + l.length, 0) <= K.MAX_PUNTOS) break;
        eps *= 1.5;
      }
      // Un hueco sin el contorno que lo rodea no es nada: si su dueño no quedó, se va.
      const afuera = lazos.filter((l) => K.area(l) > 0), huecos = lazos.filter((l) => K.area(l) < 0);
      if (!afuera.length) return base;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const l of afuera) for (const q of l) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
      const lado = Math.max(x1 - x0, y1 - y0);
      if (!(lado > 0)) return base;
      const u = K.LADO / lado, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const contornos = [];
      for (const l of [...afuera, ...huecos]) {
        const pts = [];
        for (const q of l) {
          const p = [red((q[0] - cx) * u), red((q[1] - cy) * u)], ant = pts[pts.length - 1];
          if (!ant || ant[0] !== p[0] || ant[1] !== p[1]) pts.push(p);
        }
        if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
        if (pts.length >= 3) contornos.push([["M", pts[0][0], pts[0][1]], ...pts.slice(1).map((p) => ["L", p[0], p[1]]), ["Z"]]);
      }
      return { ...base, contornos, ancho: red((x1 - x0) * u), alto: red((y1 - y0) * u),
        puntos: contornos.reduce((s, c) => s + c.length - 1, 0), islas: huecos.length > 0 };
    } catch (_) {
      return vacio;
    }
  };

  /** Los puntos de un contorno de calco ([[x, y], …]), leídos de sus comandos. [] si no se entiende. */
  K.puntos = function (cmds) {
    const p = [];
    for (const c of Array.isArray(cmds) ? cmds : []) {
      if (Array.isArray(c) && (c[0] === "M" || c[0] === "L") && Number.isFinite(c[1]) && Number.isFinite(c[2])) p.push([c[1], c[2]]);
    }
    return p.length >= 3 ? p : [];
  };

  /**
   * El calco como el `d` de un trazo SVG, para mostrarlo: la Y hacia abajo, en una caja de `ancho` × `alto` unidades que
   * parte de (0, 0). Se rellena con la regla par-impar, y así los huecos se ven huecos.
   */
  K.trazo = function (calco) {
    if (!calco || !Array.isArray(calco.contornos)) return "";
    const mx = (calco.ancho || K.LADO) / 2, my = (calco.alto || K.LADO) / 2;
    return calco.contornos.map((c) => {
      const p = K.puntos(c);
      return p.length ? "M" + p.map((q) => `${red(q[0] + mx)} ${red(my - q[1])}`).join("L") + "Z" : "";
    }).join("");
  };

  globalThis.TallaCalco = K;
  if (typeof module !== "undefined" && module.exports) module.exports = K;
})();
