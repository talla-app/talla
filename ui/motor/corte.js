// Talla: del diseño al corte (TallaCorte). Toma una receta ya revisada y arma lo que va a la máquina:
//
//   1. el acomodo: cada pieza en su paño, con la superficie de corte de la máquina como tope (lo hace alcanza.js);
//   2. los recorridos: por dónde pasa el centro de la fresa. El contorno corrido medio diámetro hacia afuera, los huecos
//      medio diámetro hacia adentro, las pasadas de profundidad, la entrada en rampa, los puentes y los alivios;
//   3. los movimientos: una lista plana de «anda a X Y Z, así de rápido», que es lo que después se escribe como código G.
//
// Todo en milímetros, con X0 Y0 en la esquina de adelante a la izquierda del paño y Z0 ARRIBA del material: lo que corta
// va en Z negativo. Nada de aquí mueve una máquina: arma una lista y la revisa. El que escribe el archivo es otro
// (bin/codigo.py), que vuelve a leer el texto ya escrito y lo revisa con su propia cuenta antes de guardarlo.
//
// Lo que no se sabe hacer, bloquea: una operación que este motor no traduce no se salta en silencio, y la lista de
// problemas lo dice con el nombre de la pieza.
//
// Sin dependencias. Corre igual en el navegador y en node (pruebas/corte.mjs).
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const Fr = () => globalThis.TallaFresas;
  const Al = () => globalThis.TallaAlcanza;
  const Ad = () => globalThis.TallaAdornos;
  const C = {};

  //: Cuánto baja la fresa más allá del material en un corte que atraviesa, en mm. Entra en la tabla de sacrificio.
  C.SOBRE = 0.3;
  //: Altura a la que la fresa viaja en rápido de un corte a otro, en mm sobre el material.
  C.Z_SEGURO = 15;
  //: Hasta dónde baja en rápido antes de entrar cortando, en mm sobre el material.
  C.Z_CERCA = 2;
  //: Un puente: el pedacito de material que se deja sin cortar para que la pieza no se suelte. Alto y largo, en mm.
  C.PUENTE = { alto: 3, largo: 8 };
  //: Milímetros de material que tienen que quedar pegados a un puente, por el lado de afuera, para que sujete de verdad.
  //: Un puente que da al surco de la pieza de al lado no sujeta nada.
  C.NERVIO = 4;
  //: La rampa más parada con que la fresa entra al material, en grados.
  C.RAMPA = 20;
  //: Cuánto se puede alejar del arco de verdad una esquina redonda del recorrido, en mm. Siempre hacia el lado que no
  //: toca la pieza: la fresa deja una centésima de material de más, nunca de menos.
  C.CUERDA = 0.01;
  //: De un anillo al siguiente al vaciar un hueco, en diámetros de fresa. Menos de 0,5 para que no quede una lámina al medio.
  C.PASO = 0.48;
  //: Cuánto material puede quedar sin cortar en un rincón, en diámetros de fresa. Una esquina a escuadra deja 0,21
  //: (es la fresa, que es redonda); más que esto es un rincón donde la fresa no entra.
  C.RESTO = 0.3;
  //: Cuántas planchas se prueban antes de decir que el proyecto no cabe.
  C.MAX_PLANCHAS = 12;
  //: Segundos que espera el husillo antes de bajar, para tomar sus vueltas.
  C.ESPERA = 5;
  //: Velocidad de los movimientos en rápido que se usa SOLO para estimar el tiempo, en mm/min. La de verdad la pone Mach3.
  C.RAPIDO = 3000;
  C.BAJA_MAX = 800;           // mm/min: lo más rápido que la fresa va mientras baja (lo mismo exige el revisor)

  const RAPIDO = 0, CORTE = 1, BAJA = 2;
  C.MODOS = { RAPIDO, CORTE, BAJA };

  const frase = (f, v, g, clave) => ({ frase: f, valores: v || {}, gravedad: g || "bloquea", ...(clave ? { clave } : {}) });
  C.texto = (p) => String(p.frase).replace(/\{(\w+)\}/g, (_, k) => (k in p.valores ? p.valores[k] : `{${k}}`));
  const r3 = (x) => Math.round(x * 1000) / 1000;
  const corto = (x) => String(Math.round(x * 10) / 10).replace(".", ",");

  // ── Geometría chica, propia: aquí un error de signo es una pieza arruinada, así que no depende de nadie ──
  const FINO = 5e-7;          // lo más que se aparta un punto que se quita por no doblar
  const area2 = (p) => { let s = 0; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  const largoDe = (p, cerrado) => { let s = 0; for (let i = 0, n = p.length; i + (cerrado ? 0 : 1) < n; i++) { const a = p[i], b = p[(i + 1) % n]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); } return s; };
  function dSeg(px, py, a, b) {
    const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy;
    let t = L ? ((px - a[0]) * vx + (py - a[1]) * vy) / L : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - a[0] - t * vx, py - a[1] - t * vy);
  }
  /** La distancia de un punto al borde de un polígono (o a una línea abierta). */
  function dPol(px, py, p, abierta) {
    let m = Infinity;
    for (let i = 0, n = p.length; i + (abierta ? 1 : 0) < n; i++) { const d = dSeg(px, py, p[i], p[(i + 1) % n]); if (d < m) m = d; }
    return m;
  }
  function dentro(px, py, p) {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const a = p[i], b = p[j];
      if ((a[1] > py) !== (b[1] > py) && px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  /**
   * Un polígono sin puntos repetidos, sin el cierre repetido y sin puntos que no doblan. Un punto se va solo si él y
   * todos los que ya se fueron desde el último que quedó están a menos de media millonésima del tramo nuevo: quitar
   * puntos de a uno, mirando solo a los vecinos, se come una curva suave entera.
   */
  function limpiar(p, tol) {
    const q = [];
    for (const v of p) { const u = q[q.length - 1]; if (!u || Math.hypot(v[0] - u[0], v[1] - u[1]) > tol) q.push([v[0], v[1]]); }
    while (q.length > 1 && Math.hypot(q[0][0] - q[q.length - 1][0], q[0][1] - q[q.length - 1][1]) <= tol) q.pop();
    const n = q.length;
    if (n < 3) return q;
    // Se parte del punto que más dobla: ese se queda seguro.
    let ini = 0, mayor = -1;
    for (let i = 0; i < n; i++) {
      const a = q[(i + n - 1) % n], b = q[i], c = q[(i + 1) % n];
      const vuelve = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0;
      const desv = vuelve ? Infinity : dSeg(b[0], b[1], a, c);
      if (desv > mayor) { mayor = desv; ini = i; }
    }
    const r = [q[ini]];
    let idos = [];
    for (let k = 1; k < n; k++) {
      const b = q[(ini + k) % n], c = q[(ini + k + 1) % n], a = r[r.length - 1];
      const vuelve = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0;
      if (!vuelve && dSeg(b[0], b[1], a, c) <= FINO && idos.every((x) => dSeg(x[0], x[1], a, c) <= FINO)) idos.push(b);
      else { r.push(b); idos = []; }
    }
    return r;
  }

  // ── Un índice de cajas: medir contra un polígono de miles de puntos sin recorrerlo entero en cada pregunta ──
  // Un aro curvo trae casi 3.000 puntos, y el corrimiento pregunta por cada tramo suyo qué tan lejos queda del polígono y
  // si cae adentro. Recorrer todo el polígono en cada pregunta demoraba minutos. El índice deja fuera solo lo que no puede
  // cambiar la respuesta, y lo que queda se mide con la misma cuenta de siempre (dSeg, el cruce del rayo de `dentro`): la
  // respuesta es la misma, número por número, que recorriendo todo.
  const HOJA = 8;             // cuántos elementos van juntos en la última caja
  const HOLGURA_CAJA = 1e-9;  // mm: una caja queda fuera solo si está más lejos que esto de lo que se pregunta
  /**
   * Un árbol de cajas sobre `n` elementos, en su orden: los seguidos van en la misma rama, y en un polígono los seguidos
   * son los que están cerca. `caja(k, c)` escribe en `c` el [x0, y0, x1, y1] del elemento k.
   */
  function arbol(n, caja) {
    const cj = [], desde = [], hasta = [], hijos = [];
    const c = [0, 0, 0, 0];
    const arma = (a, b) => {
      const id = desde.length;
      desde.push(a); hasta.push(b); hijos.push(null); cj.push(null);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      if (b - a <= HOJA) {
        for (let k = a; k < b; k++) { caja(k, c); if (c[0] < x0) x0 = c[0]; if (c[1] < y0) y0 = c[1]; if (c[2] > x1) x1 = c[2]; if (c[3] > y1) y1 = c[3]; }
      } else {
        const m = (a + b) >> 1, i = arma(a, m), j = arma(m, b), ci = cj[i], cjj = cj[j];
        hijos[id] = [i, j];
        x0 = Math.min(ci[0], cjj[0]); y0 = Math.min(ci[1], cjj[1]); x1 = Math.max(ci[2], cjj[2]); y1 = Math.max(ci[3], cjj[3]);
      }
      cj[id] = [x0, y0, x1, y1];
      return id;
    };
    if (n > 0) arma(0, n);
    return { n, cj, desde, hasta, hijos };
  }
  /** Lo más cerca de (x, y) que puede estar algo que va dentro de la caja `c`. */
  function aCaja(c, x, y) {
    const dx = Math.max(c[0] - x, 0, x - c[2]), dy = Math.max(c[1] - y, 0, y - c[3]);
    return Math.sqrt(dx * dx + dy * dy);
  }
  /** El índice de los tramos de un polígono (o de una línea abierta): los mismos tramos que recorren dPol y dentro. */
  function indice(p, abierta) {
    const n = p.length;
    const t = arbol(Math.max(0, abierta ? n - 1 : n), (k, c) => {
      const a = p[k], b = p[(k + 1) % n];
      c[0] = Math.min(a[0], b[0]); c[1] = Math.min(a[1], b[1]); c[2] = Math.max(a[0], b[0]); c[3] = Math.max(a[1], b[1]);
    });
    t.p = p;
    return t;
  }
  /**
   * ¿Algún tramo queda a menos de `lim` de (x, y)? Devuelve cuál (su número) o -1 si ninguno: lo mismo que
   * dPol(x, y, p) < lim. `pista` es un tramo por donde empezar a mirar, con sus vecinos: el que respondió a la pregunta
   * anterior, que en un recorrido suele ser el que responde la siguiente. No cambia la respuesta, solo el orden.
   */
  function cerca(t, x, y, lim, pista) {
    if (!t.n) return -1;
    const p = t.p, n = p.length, pila = [0];
    if (pista >= 0) {
      for (let k = pista - 2; k <= pista + 2; k++) { const j = ((k % t.n) + t.n) % t.n; if (dSeg(x, y, p[j], p[(j + 1) % n]) < lim) return j; }
    }
    while (pila.length) {
      const id = pila.pop();
      if (aCaja(t.cj[id], x, y) > lim + HOLGURA_CAJA) continue;
      const h = t.hijos[id];
      if (h) {
        // Primero la rama más cercana, que es donde suele estar el tramo que responde.
        if (aCaja(t.cj[h[0]], x, y) <= aCaja(t.cj[h[1]], x, y)) pila.push(h[1], h[0]); else pila.push(h[0], h[1]);
        continue;
      }
      for (let k = t.desde[id], fin = t.hasta[id]; k < fin; k++) if (dSeg(x, y, p[k], p[(k + 1) % n]) < lim) return k;
    }
    return -1;
  }
  /** La distancia de (x, y) al tramo más cercano, o `cota` si ninguno está más cerca: lo mismo que min(cota, dPol(x, y, p)). */
  function minimo(t, x, y, cota) {
    let m = cota === undefined ? Infinity : cota;
    if (!t.n) return m;
    const p = t.p, n = p.length, pila = [0];
    while (pila.length) {
      const id = pila.pop();
      if (aCaja(t.cj[id], x, y) > m + HOLGURA_CAJA) continue;
      const h = t.hijos[id];
      if (h) {
        if (aCaja(t.cj[h[0]], x, y) <= aCaja(t.cj[h[1]], x, y)) pila.push(h[1], h[0]); else pila.push(h[0], h[1]);
        continue;
      }
      for (let k = t.desde[id], fin = t.hasta[id]; k < fin; k++) { const d = dSeg(x, y, p[k], p[(k + 1) % n]); if (d < m) m = d; }
    }
    return m;
  }
  /**
   * ¿(px, py) está dentro del polígono? Lo mismo que dentro(px, py, p): cuenta los mismos cruces del rayo, con la misma
   * cuenta y con cada tramo dado vuelta igual que allá. Una caja que el rayo no puede cruzar no cambia la cuenta: queda
   * entera arriba o abajo del rayo, o entera a su izquierda (con una millonésima de holgura por el redondeo del cruce).
   */
  function adentro(t, px, py) {
    if (!t.n) return false;
    const p = t.p, n = p.length, pila = [0];
    let c = false;
    while (pila.length) {
      const id = pila.pop(), cj = t.cj[id];
      if (py < cj[1] || py >= cj[3] || px > cj[2] + 1e-6) continue;
      const h = t.hijos[id];
      if (h) { pila.push(h[0], h[1]); continue; }
      for (let k = t.desde[id], fin = t.hasta[id]; k < fin; k++) {
        const a = p[(k + 1) % n], b = p[k];
        if ((a[1] > py) !== (b[1] > py) && px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
      }
    }
    return c;
  }
  C._geo = { area2, dPol, dentro, limpiar, largoDe, indice, cerca, minimo, adentro };

  /**
   * Corre un polígono `d` milímetros hacia afuera (lado 1) o hacia adentro (lado -1). Es el recorrido del centro de una
   * fresa de radio `d` que corta justo en el borde. Devuelve {lazos, sueltos}: los lazos cerrados que quedan (puede ser
   * ninguno: la fresa no entra; o varios: el hueco se parte en dos) y `sueltos`, los milímetros de recorrido que no
   * cerraron. `sueltos` distinto de cero es una falla de la cuenta y quien llama tiene que bloquear.
   *
   * Cómo: cada arista se corre entera, las esquinas que se abren se cierran con un arco, y la curva que resulta, que se
   * cruza consigo misma, se parte en todos sus cruces. De cada tramo se mide su punto medio contra el polígono original:
   * se queda solo el que está del lado correcto y a `d` o más del borde. Lo que queda se cose en lazos. La medida final
   * es contra el polígono de verdad, no contra la curva: un tramo que toca la pieza no sobrevive, salga como salga lo demás.
   */
  C.desplazar = function (pol, d, lado) {
    let p = limpiar(pol || [], 1e-7);
    if (p.length < 3 || !(d > 0)) return { lazos: [], sueltos: 0 };
    if (area2(p) < 0) p.reverse();
    const n = p.length, s = lado < 0 ? -1 : 1;
    const dir = [], nor = [];
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
      dir.push([ux, uy]); nor.push([s * uy, -s * ux]);
    }
    const paso = 2 * Math.acos(d / (d + C.CUERDA));
    const crudo = [], abanicos = [];
    for (let i = 0; i < n; i++) {
      const j = (i + n - 1) % n, v = p[i];
      const cr = dir[j][0] * dir[i][1] - dir[j][1] * dir[i][0], dt = dir[j][0] * dir[i][0] + dir[j][1] * dir[i][1];
      if (s * cr > 1e-12) {
        // La esquina se abre: un arco alrededor del vértice, hecho de tangentes (todo punto queda a `d` o más del vértice).
        const giro = Math.atan2(cr, dt), k = Math.max(1, Math.ceil(Math.abs(giro) / paso)), fi = giro / k;
        const a0 = Math.atan2(nor[j][1], nor[j][0]), R = d / Math.cos(fi / 2);
        for (let m = 0; m < k; m++) { const an = a0 + (m + 0.5) * fi; crudo.push([v[0] + R * Math.cos(an), v[1] + R * Math.sin(an)]); }
        abanicos.push([v[0], v[1], a0, fi, k, R]);
      }
      const w = p[(i + 1) % n];
      crudo.push([v[0] + nor[i][0] * d, v[1] + nor[i][1] * d], [w[0] + nor[i][0] * d, w[1] + nor[i][1] * d]);
    }
    const seg = [];
    for (let i = 0, m = crudo.length; i < m; i++) { const a = crudo[i], b = crudo[(i + 1) % m]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-9) seg.push([a, b]); }
    // Los cruces: barrido por X, que con mil tramos son pocos miles de pares de verdad.
    const cortes = seg.map(() => []);
    const cj = seg.map(([a, b]) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]);
    const orden = seg.map((_, i) => i).sort((i, j) => cj[i][0] - cj[j][0]);
    const tt = 1e-9;
    for (let x = 0; x < orden.length; x++) {
      const i = orden[x], ci = cj[i];
      for (let y = x + 1; y < orden.length; y++) {
        const j = orden[y], ck = cj[j];
        if (ck[0] > ci[2] + 1e-9) break;
        if (ck[1] > ci[3] + 1e-9 || ck[3] < ci[1] - 1e-9) continue;
        const a = seg[i][0], b = seg[i][1], c = seg[j][0], e = seg[j][1];
        const rx = b[0] - a[0], ry = b[1] - a[1], sx = e[0] - c[0], sy = e[1] - c[1];
        const den = rx * sy - ry * sx;
        if (Math.abs(den) < 1e-12 * Math.hypot(rx, ry) * Math.hypot(sx, sy)) continue;      // paralelas: no se cruzan
        const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
        if (t < -tt || t > 1 + tt || u < -tt || u > 1 + tt) continue;
        if (t > tt && t < 1 - tt) cortes[i].push(t);
        if (u > tt && u < 1 - tt) cortes[j].push(u);
      }
    }
    // El arco de una esquina va hecho de tangentes, así que pasa hasta una centésima por fuera del círculo de verdad. Un
    // punto entre el círculo y esas tangentes está a `d` o más del vértice, pero quedó por dentro de la curva: tampoco
    // vale. Sin esta cuenta, un tramo que entra por ahí al círculo sobrevive entero y el lazo no cierra.
    const DOS_PI = Math.PI * 2;
    // Un abanico solo alcanza lo que está a menos de R de su vértice: el índice deja fuera los que quedan más lejos.
    const iAb = arbol(abanicos.length, (k, c) => { const ab = abanicos[k]; c[0] = ab[0] - ab[5]; c[1] = ab[1] - ab[5]; c[2] = ab[0] + ab[5]; c[3] = ab[1] + ab[5]; });
    const enAbanico = (x, y) => {
      if (!iAb.n) return false;
      const pila = [0];
      while (pila.length) {
        const id = pila.pop(), c = iAb.cj[id];
        if (x < c[0] - HOLGURA_CAJA || x > c[2] + HOLGURA_CAJA || y < c[1] - HOLGURA_CAJA || y > c[3] + HOLGURA_CAJA) continue;
        const h = iAb.hijos[id];
        if (h) { pila.push(h[0], h[1]); continue; }
        for (let i = iAb.desde[id], fin = iAb.hasta[id]; i < fin; i++) {
          const [vx, vy, a0, fi, k, R] = abanicos[i];
          const dx = x - vx, dy = y - vy, rr = Math.hypot(dx, dy);
          if (rr >= R || rr < 1e-12) continue;
          let rel = (Math.atan2(dy, dx) - a0) * (fi < 0 ? -1 : 1);
          rel -= Math.floor(rel / DOS_PI) * DOS_PI;
          if (rel > DOS_PI - 1e-9) rel -= DOS_PI;
          const f = Math.abs(fi);
          if (rel < -1e-9 || rel > k * f + 1e-9) continue;
          const m = Math.min(k, Math.max(0, Math.round(rel / f)));
          if (rr * Math.cos(rel - m * f) < d - 1e-6) return true;
        }
      }
      return false;
    };
    // Cerca del centro de un hueco grande y curvo, los tramos corridos se cruzan cientos de veces y casi todos los pedazos
    // se botan. Al que bota un pedazo lo bota un tramo vecino del que botó al pedazo anterior: por ahí se empieza a mirar.
    const iP = indice(p);
    const vivos = [];
    let pista = -1;
    for (let i = 0; i < seg.length; i++) {
      const a = seg[i][0], b = seg[i][1], ax = a[0], ay = a[1], bx = b[0] - a[0], by = b[1] - a[1];
      const cs = cortes[i], ts = new Float64Array(cs.length + 2);
      for (let k = 0; k < cs.length; k++) ts[k + 1] = cs[k];
      ts.subarray(1, cs.length + 1).sort();                  // de menor a mayor, como números
      ts[cs.length + 1] = 1;
      for (let k = 0; k + 1 < ts.length; k++) {
        if (ts[k + 1] - ts[k] < 1e-12) continue;
        const x0 = ax + bx * ts[k], y0 = ay + by * ts[k], x1 = ax + bx * ts[k + 1], y1 = ay + by * ts[k + 1];
        if (Math.hypot(x1 - x0, y1 - y0) < 1e-9) continue;
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
        const bota = cerca(iP, mx, my, d - 1e-6, pista);     // muy cerca del borde: ahí la fresa se come la pieza
        if (bota >= 0) { pista = bota; continue; }
        if (adentro(iP, mx, my) !== (s < 0)) continue;        // del lado de la pieza
        if (enAbanico(mx, my)) continue;
        vivos.push([[x0, y0], [x1, y1]]);
      }
    }
    // Coser: los extremos que caen en el mismo lugar (a menos de 5 cienmilésimas) son el mismo nudo.
    const nodos = [], celdas = new Map();          // columna → fila → nudos de esa celda
    const nodo = (q) => {
      const cx = Math.floor(q[0] * 1e4), cy = Math.floor(q[1] * 1e4);
      for (let dx = -1; dx <= 1; dx++) {
        const col = celdas.get(cx + dx);
        if (col) for (let dy = -1; dy <= 1; dy++) {
          const l = col.get(cy + dy);
          if (l) for (const id of l) if (Math.hypot(nodos[id][0] - q[0], nodos[id][1] - q[1]) < 5e-5) return id;
        }
      }
      const id = nodos.push(q) - 1;
      let col = celdas.get(cx);
      if (!col) celdas.set(cx, (col = new Map()));
      const l = col.get(cy);
      if (l) l.push(id); else col.set(cy, [id]);
      return id;
    };
    const ar = vivos.map(([a, b]) => [nodo(a), nodo(b)]).filter(([a, b]) => a !== b);
    const sale = new Map();
    ar.forEach(([a], i) => { if (!sale.has(a)) sale.set(a, []); sale.get(a).push(i); });
    const usado = new Uint8Array(ar.length);
    const lazos = [];
    let sueltos = 0;
    for (let i = 0; i < ar.length; i++) {
      if (usado[i]) continue;
      const ids = [];
      let k = i, cerro = false;
      for (;;) {
        usado[k] = 1; ids.push(ar[k][0]);
        const fin = ar[k][1];
        if (fin === ar[i][0]) { cerro = true; break; }
        const ops = (sale.get(fin) || []).filter((x) => !usado[x]);
        if (!ops.length) { ids.push(fin); break; }
        if (ops.length === 1) k = ops[0];
        else {
          // Dos salidas del mismo nudo (dos lazos que se tocan): se sigue por la que menos dobla.
          const a = nodos[ar[k][0]], b = nodos[fin], ux = b[0] - a[0], uy = b[1] - a[1];
          let mejor = ops[0], mv = -Infinity;
          for (const o of ops) { const c = nodos[ar[o][1]], vx = c[0] - b[0], vy = c[1] - b[1]; const v = (ux * vx + uy * vy) / (Math.hypot(vx, vy) || 1); if (v > mv) { mv = v; mejor = o; } }
          k = mejor;
        }
      }
      const pts = ids.map((id) => nodos[id]);
      const largo = largoDe(pts, cerro);
      if (!cerro) { if (largo > 0.05) sueltos += largo; continue; }
      if (largo < 0.05) continue;                    // un nudo de milésimas: ruido de la cuenta
      let lz = limpiar(pts, 1e-7);
      if (lz.length < 2) continue;
      if (lz.length > 2 && area2(lz) < 0) lz.reverse();
      lazos.push(lz);
    }
    lazos.sort((a, b) => Math.abs(area2(b)) - Math.abs(area2(a)));
    return { lazos, sueltos };
  };

  // ── El acomodo: cada pieza en su paño, ya orientado como lo ve la máquina ──
  /**
   * Las piezas de la receta puestas en sus paños. `tablas` es lo que hay en el taller ([{ancho, largo, cantidad}]); sin
   * tablas se usan planchas enteras de las que dice la receta, tantas como hagan falta. Cada paño sale orientado a la
   * máquina: su ancho va en X y su largo en Y, y los dos caben en la superficie de corte.
   * {hojas: [{ancho, largo, tabla, pano, panos, plancha, puestas: [{pieza, copia, m, contorno, huecos}]}], sobran}
   * `tabla` es la medida de la tabla de donde sale el paño, `pano` cuál de sus `panos` es y `plancha` cuál de las tablas.
   * `m` es la matriz que lleva un punto de la pieza al paño: X = m[0]·x + m[2]·y + m[4], Y = m[1]·x + m[3]·y + m[5].
   * Es siempre un giro, nunca un espejo: la cara de arriba de la pieza queda arriba.
   * `entre`: milímetros entre pieza y pieza, si hacen falta más que A.SEPARA. `panos` son todos los paños que se miraron.
   */
  C.acomodo = function (receta, tablas, entre) {
    const A = Al();
    const mat = (receta && receta.material) || {};
    const [mx, my] = A.MESA;
    // Cada tabla se troza en los paños que entran en la máquina, y cada paño se acomoda ya puesto como va en la mesa: su
    // lado que cabe en X va en X. Así las piezas parten desde el cero, que es la esquina donde la persona lo pone.
    const panosDe = (ts) => {
      const lista = [];
      let plancha = 0;                                    // cuál de las tablas es: de ahí se cuenta cuántas se ocupan
      for (const t of ts) {
        const ps = A.panos(t);
        for (let i = 0; i < (t.cantidad || 1); i++) {
          plancha++;
          ps.forEach((q, k) => {
            const derecho = q.ancho <= mx + 1e-6 && q.largo <= my + 1e-6;
            lista.push({ ancho: derecho ? q.ancho : q.largo, largo: derecho ? q.largo : q.ancho, cantidad: 1, tabla: [t.ancho, t.largo], pano: k + 1, panos: ps.length, plancha });
          });
        }
      }
      return lista;
    };
    // El acomodo llena los paños en el orden en que llegan. Se prueba con los más grandes primero (así dos piezas largas
    // no terminan cada una en un paño por culpa de un retazo que vino antes) y en el orden del trozado, y gana el que
    // deja menos piezas fuera y, entre iguales, el que ocupa menos paños.
    const mejorDe = (ls) => {
      const prueba = (l) => { const x = A.acomodo(receta, l, entre); return { r: x, lista: l, usados: x.hojas.filter((h) => h.puestas.length).length }; };
      const grandes = prueba(ls.slice().sort((p, q) => q.ancho * q.largo - p.ancho * p.largo)), enOrden = prueba(ls);
      const gana = enOrden.r.sobran.length < grandes.r.sobran.length
        || (enOrden.r.sobran.length === grandes.r.sobran.length && enOrden.usados < grandes.usados);
      return gana ? enOrden : grandes;
    };
    let r = null, lista = [];
    if (tablas && tablas.length) {
      ({ r, lista } = mejorDe(panosDe(tablas.map((t) => ({ ancho: t.ancho, largo: t.largo, cantidad: t.cantidad || 1 })))));
    } else {
      const pl = mat.plancha || [0, 0];
      for (let n = 1; n <= C.MAX_PLANCHAS; n++) {
        ({ r, lista } = mejorDe(panosDe([{ ancho: pl[0], largo: pl[1], cantidad: n }])));
        if (!r.sobran.length || !r.hojas.length) break;
      }
    }
    const hojas = [];
    (r ? r.hojas : []).forEach((h, i) => {
      if (!h.puestas.length) return;
      const puestas = h.puestas.map((q) => {
        const m = q.girada ? [0, -1, 1, 0, q.x - q.y0, q.y + q.w + q.x0] : [1, 0, 0, 1, q.x - q.x0, q.y - q.y0];
        const pz = ((receta && receta.piezas) || []).find((x) => x.id === q.pieza);
        return { pieza: q.pieza, copia: q.copia, m, contorno: lleva(m, G.leerContorno(pz.contorno)),
          huecos: (pz.huecos || []).map((hu) => lleva(m, G.leerContorno(hu))) };
      });
      hojas.push({ ancho: h.ancho, largo: h.largo, tabla: lista[i].tabla, pano: lista[i].pano, panos: lista[i].panos, plancha: lista[i].plancha, puestas });
    });
    return { hojas, sobran: r ? r.sobran : [], panos: lista };
  };
  const lleva = (m, pts) => pts.map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);

  // ── Un recorrido cerrado, con su largo: dónde está la fresa a los `s` milímetros de haber partido ──
  function camino(pts) {
    const n = pts.length, acum = new Array(n + 1);
    acum[0] = 0;
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; acum[i + 1] = acum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]); }
    const per = acum[n];
    const giro = pts.map((b, i) => {
      const a = pts[(i + n - 1) % n], c = pts[(i + 1) % n];
      return Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])));
    });
    const en = (s) => {
      const t = ((s % per) + per) % per;
      let lo = 0, hi = n;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (acum[m] <= t) lo = m; else hi = m; }
      const a = pts[lo], b = pts[(lo + 1) % n], l = acum[lo + 1] - acum[lo], f = l ? (t - acum[lo]) / l : 0;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    };
    return { pts, n, acum, per, giro, en };
  }
  /** El lazo, partiendo de la mitad de su tramo recto más largo: ahí entra la fresa, lejos de las esquinas. */
  function desdeLoRecto(pts) {
    let mejor = 0, ml = -1;
    for (let i = 0, n = pts.length; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > ml) { ml = l; mejor = i; } }
    const a = pts[mejor], b = pts[(mejor + 1) % pts.length];
    const medio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return [medio, ...pts.slice(mejor + 1), ...pts.slice(0, mejor + 1)];
  }
  /** Cuánto dobla el recorrido entre dos posiciones, en radianes. */
  function dobla(cam, a, b) {
    let s = 0;
    for (let k = Math.floor(a / cam.per) - 1; k * cam.per <= b; k++) {
      for (let i = 0; i < cam.n; i++) { const x = k * cam.per + cam.acum[i]; if (x > a && x < b) s += cam.giro[i]; }
    }
    return s;
  }
  /**
   * Dónde van los puentes de un lazo: hasta `n`, lo más repartidos que se pueda, cada uno en un tramo recto (lejos de una
   * esquina y de un alivio) y solo donde `firme(s)` dice que al otro lado queda material. Devuelve [[desde, hasta]] en
   * milímetros de recorrido: pueden ser menos que `n` si no hay más lugares que sujeten. null si el lazo es muy chico.
   */
  function puentesDe(cam, n, ancho, firme) {
    if (n < 1) return [];
    if (n * ancho * 2 > cam.per) return null;
    const m = Math.max(8, Math.round(cam.per / 2)), paso = cam.per / m;         // se mira cada 2 mm de recorrido
    const bueno = new Array(m);
    for (let i = 0; i < m; i++) bueno[i] = !firme || firme(i * paso);
    const medio = Math.ceil(ancho / 2 / paso);
    const sujeta = [];                              // los lugares donde el puente entero queda con material al lado
    for (let i = 0; i < m; i++) {
      let todo = true;
      for (let k = -medio; k <= medio && todo; k++) todo = bueno[(((i + k) % m) + m) % m];
      if (todo) sujeta.push([i * paso, dobla(cam, i * paso - ancho / 2 - 2, i * paso + ancho / 2 + 2)]);
    }
    const dist = (a, b) => { const d = Math.abs(a - b) % cam.per; return Math.min(d, cam.per - d); };
    const sep = cam.per / n;
    const elige = (tope) => {
      const cands = sujeta.filter(([, d]) => d < tope).map(([c]) => c);
      if (!cands.length) return [];
      const cercaDe = (c0) => { let mejor = cands[0]; for (const c of cands) if (dist(c, c0) < dist(mejor, c0)) mejor = c; return mejor; };
      // Lo ideal es repartirlos parejo. Si cada lugar ideal tiene cerca uno que sirve, van ahí.
      let puestos = [];
      for (let i = 0; i < n; i++) { const c = cercaDe((i + 0.5) * sep); if (dist(c, (i + 0.5) * sep) <= sep / 3) puestos.push(c); }
      const holgados = puestos.every((a, i) => puestos.every((b, j) => i === j || dist(a, b) >= 2 * ancho - 1e-9));
      if (puestos.length === n && holgados) return puestos;
      // Si no, de a uno: cada puente nuevo va al lugar que sirve y queda más lejos de los que ya están.
      puestos = [cercaDe(sep / 2)];
      while (puestos.length < n) {
        let mejor = null, md = -1;
        for (const c of cands) { let d = Infinity; for (const p of puestos) d = Math.min(d, dist(c, p)); if (d > md) { md = d; mejor = c; } }
        if (md < 2 * ancho) break;
        puestos.push(mejor);
      }
      return puestos;
    };
    // Primero en lo recto. Si ahí no caben todos (un círculo no tiene nada recto), también en una curva suave; y en una
    // esquina solo si de otra forma la pieza quedaría con menos de dos.
    let puestos = elige(0.06);
    if (puestos.length < n) { const otros = elige(0.9); if (otros.length > puestos.length) puestos = otros; }
    if (puestos.length < 2) { const otros = elige(Infinity); if (otros.length > puestos.length) puestos = otros; }
    return puestos.sort((a, b) => a - b).map((c) => { const a = (((c - ancho / 2) % cam.per) + cam.per) % cam.per; return [a, a + ancho]; });
  }

  // ── Los rincones: donde una fresa redonda deja material que una espiga cuadrada no perdona ──
  /**
   * Los rincones vivos del vacío que deja un corte. `esHueco`: el vacío es el interior del polígono (una caja); si no, es
   * lo de afuera (el contorno de una pieza, donde los rincones son sus entradas). Por cada uno: {v, bis, fi, u}, el
   * vértice, hacia dónde se abre el vacío, el ángulo del vacío y la dirección de su arista más larga.
   */
  function rincones(pol, esHueco) {
    const p = limpiar(pol, 1e-7);
    if (p.length < 3) return [];
    if (area2(p) < 0) p.reverse();
    const res = [];
    for (let i = 0, n = p.length; i < n; i++) {
      const a = p[(i + n - 1) % n], v = p[i], c = p[(i + 1) % n];
      const la = Math.hypot(a[0] - v[0], a[1] - v[1]), lc = Math.hypot(c[0] - v[0], c[1] - v[1]);
      const ua = [(a[0] - v[0]) / la, (a[1] - v[1]) / la], uc = [(c[0] - v[0]) / lc, (c[1] - v[1]) / lc];
      const cr = (v[0] - a[0]) * (c[1] - v[1]) - (v[1] - a[1]) * (c[0] - v[0]);
      if (esHueco ? cr <= 0 : cr >= 0) continue;
      const fi = Math.acos(Math.max(-1, Math.min(1, ua[0] * uc[0] + ua[1] * uc[1])));       // el ángulo del vacío
      if (Math.PI - fi < Math.PI / 6) continue;                // dobla menos de 30°: es una curva, no un rincón
      const bx = ua[0] + uc[0], by = ua[1] + uc[1], bl = Math.hypot(bx, by);
      if (bl < 1e-9) continue;
      res.push({ v, bis: [bx / bl, by / bl], fi, u: la >= lc ? ua : uc });
    }
    return res;
  }
  /**
   * Le agrega a los lazos el alivio de cada rincón: la fresa va desde su esquina hasta tocar el vértice y vuelve.
   * Devuelve cuántos rincones no se pudieron aliviar (su esquina no está en el recorrido).
   */
  function aliviar(lazos, rs, radio, tipo) {
    let faltan = 0;
    for (const r of rs) {
      const k = radio / Math.sin(r.fi / 2);
      const esq = [r.v[0] + r.bis[0] * k, r.v[1] + r.bis[1] * k];
      const hasta = tipo === "en-t" ? [r.v[0] + r.u[0] * radio, r.v[1] + r.u[1] * radio] : [r.v[0] + r.bis[0] * radio, r.v[1] + r.bis[1] * radio];
      let puesto = false;
      for (const lz of lazos) {
        for (let i = 0; i < lz.length; i++) {
          if (Math.hypot(lz[i][0] - esq[0], lz[i][1] - esq[1]) < 0.02) { lz.splice(i + 1, 0, hasta, [lz[i][0], lz[i][1]]); puesto = true; break; }
        }
        if (puesto) break;
      }
      if (!puesto) faltan++;
    }
    return faltan;
  }
  /** Lo más que queda sin cortar del borde de un vacío, en mm: de cada vértice y cada medio de arista al recorrido, menos el radio. */
  function resto(pol, lazos, radio) {
    const p = limpiar(pol, 1e-7), ind = lazos.map((lz) => indice(lz));
    let peor = 0;
    const mide = (x, y) => { let m = Infinity; for (const t of ind) m = minimo(t, x, y, m); if (m - radio > peor) peor = m - radio; };
    for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; mide(a[0], a[1]); mide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    return peor;
  }
  C._taller = { camino, puentesDe, rincones, aliviar, resto, desdeLoRecto };

  /** Los niveles de profundidad de un corte: parejos, ninguno baja más que `pasada`. Negativos: Z0 es arriba. */
  function niveles(fondo, pasada) {
    const n = Math.max(1, Math.ceil(fondo / pasada - 1e-9)), zs = [];
    for (let k = 1; k <= n; k++) zs.push(-fondo * k / n);
    return zs;
  }

  // ── De los recorridos a los movimientos ──
  function pluma() {
    const movs = [], marcas = [];
    const P = { movs, marcas, x: null, y: null, z: C.Z_SEGURO };
    P.mov = (x, y, z, m) => {
      if (P.x !== null && Math.abs(P.x - x) < 5e-4 && Math.abs(P.y - y) < 5e-4 && Math.abs(P.z - z) < 5e-4) return;
      movs.push([r3(x), r3(y), r3(z), m]);
      P.x = x; P.y = y; P.z = z;
    };
    P.marca = (texto, datos) => marcas.push({ i: movs.length, texto, ...(datos || {}) });
    P.ir = (x, y) => {                         // en rápido, por arriba, hasta quedar cerca del material
      if (P.z < C.Z_SEGURO) P.mov(P.x, P.y, C.Z_SEGURO, RAPIDO);
      P.mov(x, y, C.Z_SEGURO, RAPIDO);
      P.mov(x, y, C.Z_CERCA, RAPIDO);
    };
    P.subir = () => { if (P.x !== null) P.mov(P.x, P.y, C.Z_SEGURO, RAPIDO); };
    return P;
  }
  /**
   * Un lazo cerrado, nivel por nivel, sin levantar la fresa entre uno y otro: baja en rampa a lo largo del mismo lazo y
   * después da la vuelta entera a esa profundidad. En los puentes pasa a la altura `zP` y vuelve a bajar.
   */
  function cortarLazo(P, pts, zs, o) {
    const cam = camino(desdeLoRecto(pts));
    const ps = o.puentes || [], zP = o.zP;
    const enPuente = (s) => { const t = ((s % cam.per) + cam.per) % cam.per; return ps.some(([a, b]) => (t >= a && t <= b) || (t + cam.per >= a && t + cam.per <= b)); };
    const anda = (s0, largo, zA, zB) => {
      const cs = [];
      for (let k = Math.floor(s0 / cam.per) - 1; k * cam.per <= s0 + largo; k++) {
        for (let i = 0; i < cam.n; i++) cs.push(k * cam.per + cam.acum[i]);
        for (const [a, b] of ps) cs.push(k * cam.per + a, k * cam.per + b);
      }
      const dentroDe = cs.filter((s) => s > s0 + 1e-7 && s < s0 + largo - 1e-7).sort((a, b) => a - b);
      dentroDe.push(s0 + largo);
      const zn = (s) => zA + (zB - zA) * (largo > 0 ? (s - s0) / largo : 1);
      let sa = s0;
      for (const sb of dentroDe) {
        if (sb - sa < 1e-7) continue;
        // En un puente, cuando el nivel al que se va queda más abajo que él, la fresa pasa justo a su altura: el puente
        // sale parejo de punta a punta, también donde lo cruza la rampa.
        const tab = ps.length && zB < zP - 1e-9 && enPuente((sa + sb) / 2);
        const za = tab ? zP : zn(sa), zb = tab ? zP : zn(sb);
        const pa = cam.en(sa), pb = cam.en(sb);
        if (Math.abs(P.z - za) > 5e-4) P.mov(pa[0], pa[1], za, za < P.z ? BAJA : CORTE);
        P.mov(pb[0], pb[1], zb, zb < za - 1e-9 ? BAJA : CORTE);
        sa = sb;
      }
    };
    const p0 = cam.en(0);
    P.ir(p0[0], p0[1]);
    P.mov(p0[0], p0[1], 0, BAJA);
    let s = 0, zAntes = 0;
    for (const z of zs) {
      const baja = zAntes - z;
      const L = o.sinRampa ? 0 : Math.max(o.rampa || 0, baja / Math.tan(C.RAMPA * Math.PI / 180));
      if (L > 0) { anda(s, L, zAntes, z); s += L; }
      else P.mov(P.x, P.y, z, BAJA);
      anda(s, cam.per, z, z);
      s += cam.per;
      zAntes = z;
    }
    P.subir();
  }
  /** Una línea abierta (una ranura, un grabado): baja derecho en una punta y va y vuelve, un nivel por pasada. */
  function cortarLinea(P, pts, zs) {
    P.ir(pts[0][0], pts[0][1]);
    let ida = true;
    for (const z of zs) {
      const l = ida ? pts : pts.slice().reverse();
      P.mov(l[0][0], l[0][1], z, BAJA);
      for (let i = 1; i < l.length; i++) P.mov(l[i][0], l[i][1], z, CORTE);
      ida = !ida;
    }
    P.subir();
  }
  /** Un agujero de broca: baja de a poco y sale a botar la viruta entre una bajada y la otra. */
  function taladrar(P, x, y, zs) {
    P.ir(x, y);
    for (const z of zs) {
      P.mov(x, y, z, BAJA);
      if (z !== zs[zs.length - 1]) P.mov(x, y, C.Z_CERCA, RAPIDO);
    }
    P.subir();
  }

  /** Lo que se necesita saber de una fresa para cortar con ella en este material. null si no existe o no corta. */
  function fresaDe(id, material) {
    const F = Fr(), f = F.leer(id), c = F.corte(material, id);
    if (!f.familia || !c) return null;
    const esV = f.familia === "v" || !f.diametro;
    return { id, familia: f.familia, diametro: esV ? 0 : f.diametro, largoUtil: f.largoUtil || 0, esV, hace: f.hace || [],
      rpm: c.rpm, avance: c.avance, pasada: c.pasada, baja: Math.max(100, Math.min(C.BAJA_MAX, Math.round(c.avance * 0.3 / 10) * 10)) };
  }

  /**
   * El plan de corte entero de una receta. Nunca lanza: lo que no se puede, va a `problemas`.
   * {hojas: [{ancho, largo, tabla, pano, panos, puestas, programas: [{fresa, datos, movs, marcas, tiempo, largo, cortes}]}],
   *  programas: [{hoja, n, ...}] (los mismos, en el orden en que se cortan), problemas, sobran, material, grueso}
   * `opc`: {tablas} para acomodar en lo que hay en el taller.
   */
  C.plan = function (receta, opc) {
    return G.variosMateriales(receta) ? planVarios(receta, opc) : planUno(receta, opc);
  };

  /**
   * El plan de un proyecto de varios materiales. Cada material es su propio corte: sus planchas o sus tablas, sus paños, su
   * fresa y sus programas, y una pieza nunca cae en un paño de otro material. Se arma el plan de siempre para cada uno
   * (G.porMaterial) y se juntan los paños con un solo número seguido. Cada paño dice su material y su grueso; `material` y
   * `grueso` del plan son los de arriba de la receta, y `materiales` dice todos.
   */
  function planVarios(receta, opc) {
    const partes = G.porMaterial(receta);
    const hojas = [], programas = [], problemas = [], sobran = [], vistos = new Set();
    let entre = 0;
    for (const parte of partes) {
      // Las tablas del taller que son de este material; una tabla sin material anotado sirve para cualquiera.
      const suyas = opc && Array.isArray(opc.tablas)
        ? opc.tablas.filter((x) => !x.material || (x.material === parte.tipo && Math.abs((x.grueso || 0) - parte.grueso) < 0.06)) : [];
      const p = planUno(parte.receta, suyas.length ? { tablas: suyas } : undefined);
      const base = hojas.length;
      for (const h of p.hojas) hojas.push({ ...h, material: parte.tipo, grueso: parte.grueso, clave: parte.clave });
      for (const pr of p.programas) programas.push({ ...pr, hoja: pr.hoja + base, material: parte.tipo, grueso: parte.grueso });
      // Lo que no depende del material (falta medir la superficie de corte) se dice una vez.
      for (const x of p.problemas) {
        const huella = JSON.stringify([x.frase, x.valores]);
        if (vistos.has(huella)) continue;
        vistos.add(huella);
        // «Paño {hoja}» cuenta los paños de este material: se corre al número del plan entero.
        problemas.push(x.valores && Number.isInteger(x.valores.hoja) ? { ...x, valores: { ...x.valores, hoja: x.valores.hoja + base } } : x);
      }
      sobran.push(...p.sobran);
      entre = Math.max(entre, p.entre || 0);
    }
    const m = (receta && receta.material) || {};
    return { hojas, programas, problemas, sobran, material: m.tipo, grueso: Number(m.grueso) || 0, entre,
      materiales: partes.map(({ clave, tipo, grueso, plancha }) => ({ clave, tipo, grueso, plancha })) };
  }

  function planUno(receta, opc) {
    const problemas = [];
    const vacio = { hojas: [], programas: [], problemas, sobran: [], material: "", grueso: 0 };
    try {
      const F = Fr(), A = Al();
      const mat = (receta && receta.material) || {}, grueso = Number(mat.grueso) || 0, material = mat.tipo;
      if (!receta || !grueso || !F.MATERIALES[material]) { problemas.push(frase("no sé cortar ese material")); return vacio; }
      vacio.material = material; vacio.grueso = grueso;
      if (!F.MAQUINA.areaMedida) {
        problemas.push(frase("Falta la superficie de corte de tu máquina. Mídela y anótala en Ajustes: sin ese dato el código puede mandar la fresa más allá de donde llega", {}, "bloquea", "superficie"));
      }
      // El acomodo se prueba de dos formas. Con las piezas más separadas (dos fresas y un nervio) queda material entre
      // surco y surco y cualquier borde sirve para un puente: es el que se usa si no pide más material. Si pide más, se
      // parte por el apretado, y solo si ahí una pieza queda sin dónde afirmarse se pasa al separado.
      const tablas = opc && opc.tablas;
      let dmax = 0;
      for (const pz of receta.piezas || []) for (const o of pz.operaciones || []) {
        if (o.tipo !== "contorno") continue;
        const f = fresaDe(o.fresa, material);
        if (f && !f.esV && f.diametro <= F.MAQUINA.diametroMax + 1e-9) dmax = Math.max(dmax, f.diametro);
      }
      const holgura = 2 * (dmax || 6) + C.NERVIO;
      const arma = (ac) => {
        const ps = [];
        for (const s of ac.sobran) {
          // La pieza necesita su medida más la franja libre de cada orilla y el lugar para que la fresa la rodee.
          const m = 2 * A.borde();
          const sola = (ac.panos || []).some((p) => (s.ancho + m <= p.ancho + 1e-6 && s.alto + m <= p.largo + 1e-6) || (s.alto + m <= p.ancho + 1e-6 && s.ancho + m <= p.largo + 1e-6));
          if (sola) ps.push(frase("{pieza}: no queda lugar para ella en el material que hay. Hace falta otra tabla", { pieza: s.pieza }, "bloquea", "lugar"));
          else ps.push(frase("{pieza}: mide {a} × {b} mm y con la franja libre de {f} mm por lado y el lugar para que la fresa la rodee necesita {c} × {d}. No cabe en ningún paño de tu superficie de corte, que es de {x} × {y} mm",
            { pieza: s.pieza, a: corto(s.ancho), b: corto(s.alto), c: corto(s.ancho + m), d: corto(s.alto + m), x: corto(A.MESA[0]), y: corto(A.MESA[1]), f: F.MAQUINA.margen }, "bloquea", "pano"));
        }
        const hojas = [];
        for (const h of ac.hojas) {
          const porPuesta = h.puestas.map((q) => trabajosDe(receta, q, material, grueso, ps));
          const trabajos = porPuesta.flat();
          sujetar(h, trabajos, ps);
          h.puestas.forEach((q, i) => {
            q.trabajos = porPuesta[i].map((t) => ({ tipo: t.tipo, fresa: t.fresa.id, diametro: t.fresa.diametro, lazos: t.lazos || [], lineas: t.lineas || [],
              puntos: t.puntos || [], puentes: t.puentes || 0, ...(t.sinDonde ? { sinDonde: true } : {}) }));
          });
          // Un programa por fresa: la máquina no cambia de fresa sola. Primero lo que graba y lo que taladra, con la tabla
          // entera; al final la fresa que suelta las piezas.
          const porFresa = new Map();
          for (const t of trabajos) { if (!porFresa.has(t.fresa.id)) porFresa.set(t.fresa.id, []); porFresa.get(t.fresa.id).push(t); }
          const peso = (ts) => (ts.some((t) => t.suelta) ? 1000 : 0) + (ts[0].fresa.esV ? 0 : 100 + ts[0].fresa.diametro);
          const programas = [...porFresa.values()].sort((a, b) => peso(a) - peso(b)).map((ts) => {
            const P = pluma();
            // Dentro de un programa, lo de adentro antes que el contorno de cada pieza, y las piezas en el orden del paño.
            ts.sort((a, b) => (a.orden - b.orden) || (a.suelta - b.suelta));
            for (const t of ts) { P.marca(t.etiqueta, { pieza: t.pieza, copia: t.copia, tipo: t.tipo }); t.corta(P); }
            const f = ts[0].fresa;
            const pr = { fresa: f.id, datos: { diametro: f.diametro, largoUtil: f.largoUtil, rpm: f.rpm, avance: f.avance, baja: f.baja, esV: f.esV },
              movs: P.movs, marcas: P.marcas, puentes: ts.reduce((s, t) => s + (t.puentes || 0), 0) };
            Object.assign(pr, C.medir(pr.movs, pr.datos));
            return pr;
          });
          hojas.push({ ...h, programas });
        }
        const programas = [];
        hojas.forEach((h, i) => h.programas.forEach((p, j) => programas.push({ hoja: i, n: j, ...p })));
        const plan = { hojas, programas, problemas: ps, sobran: ac.sobran, material, grueso, entre: ac.entre };
        ps.push(...C.revisar(plan));
        return plan;
      };
      const justo = Object.assign(C.acomodo(receta, tablas), { entre: A.SEPARA });
      const holgado = holgura > A.SEPARA ? Object.assign(C.acomodo(receta, tablas, holgura), { entre: holgura }) : null;
      const pideMas = (a, b) => a.sobran.length > b.sobran.length || (a.sobran.length === b.sobran.length && a.hojas.length > b.hojas.length);
      const orden = !holgado ? [justo] : pideMas(holgado, justo) ? [justo, holgado] : [holgado];
      const graves = (p) => p.problemas.filter((x) => x.gravedad === "bloquea").length;
      let plan = arma(orden[0]);
      if (orden[1] && plan.problemas.some((x) => x.clave === "puentes")) {
        const otro = arma(orden[1]);
        if (graves(otro) < graves(plan)) plan = otro;
        else plan.problemas.push(frase("Para que cada pieza quede sujeta hay que separarlas más, y así no caben todas en este material. Hace falta una tabla más grande u otra tabla", {}, "bloquea", "lugar"));
      }
      plan.problemas.unshift(...problemas);
      return plan;
    } catch (ex) {
      problemas.push(frase("no pude armar el corte: {detalle}", { detalle: (ex && ex.message) || "error" }));
      return vacio;
    }
  }

  /** Los trabajos de una pieza ya puesta en su paño: cada uno sabe con qué fresa va y cómo se corta. */
  function trabajosDe(receta, q, material, grueso, problemas) {
    const F = Fr(), A = Al();
    const pz = receta.piezas.find((x) => x.id === q.pieza);
    const nombre = pz.cantidad > 1 ? `${pz.id} ${q.copia + 1}` : pz.id;
    const orden = Math.round(q.contorno.reduce((s, p) => s + p[0], 0) / q.contorno.length) * 10000 + Math.round(q.contorno.reduce((s, p) => s + p[1], 0) / q.contorno.length);
    const fondo = grueso + C.SOBRE;
    const ts = [];
    const ops = pz.operaciones || [];
    const usada = new Set();
    const mal = (f, v, clave) => problemas.push(frase(f, { pieza: nombre, ...v }, "bloquea", clave));
    // De qué parte de la pieza se habla. Entra a la frase al armarla, para que cada frase salga entera y se pueda traducir.
    const DONDE = { hueco: "el hueco {n}", adorno: "el adorno {n}", contorno: "el contorno", operacion: "la operación {n}" };
    const en = (plantilla, q) => plantilla.replace("{que}", DONDE[q.clase]);
    const fresa = (id, tipo, n) => {
      const f = fresaDe(id, material);
      if (!f) { mal("{pieza}: la operación {n} pide la fresa «{id}», que no corta en este material", { n, id }); return null; }
      if (!f.esV && f.diametro > F.MAQUINA.diametroMax + 1e-9) { mal("{pieza}: la fresa de {d} mm no entra en la tuerca de la máquina", { d: corto(f.diametro) }); return null; }
      if (!f.esV && A.SEPARA < f.diametro + 1) { mal("{pieza}: la fresa de {d} mm es más ancha que el lugar que queda entre pieza y pieza", { d: corto(f.diametro) }); return null; }
      return f;
    };
    const pasadaDe = (f, o) => Math.min(o.pasada || Infinity, f.pasada, F.MAQUINA.pasadaMax);
    const llega = (f, baja, que) => {
      if (!f.esV && f.largoUtil && baja > f.largoUtil + 1e-9) { mal(en("{pieza}: {que} baja {p} mm y la fresa de {d} mm corta {l} mm de largo", que), { n: que.n, p: corto(baja), d: corto(f.diametro), l: f.largoUtil }); return false; }
      return true;
    };

    // El contorno de la pieza: el corte que la suelta. Va al final, con sus puentes. Si la receta trae más de un contorno,
    // el de la pieza es el que va por fuera.
    const esC = (o) => o.tipo === "contorno";
    let idxC = ops.findIndex((o) => esC(o) && (o.lado || "fuera") === "fuera");
    if (idxC < 0) idxC = ops.findIndex(esC);
    const oc = ops[idxC];
    if (!oc) mal("{pieza}: no tiene una operación de contorno, así que no sé con qué cortarla", {});
    else if ((oc.lado || "fuera") !== "fuera") mal("{pieza}: su contorno va por «{lado}» y este motor solo corta contornos por fuera", { lado: oc.lado });
    if (oc) usada.add(idxC);
    const fc = oc ? fresa(oc.fresa, "contorno", idxC + 1) : null;
    // Un contorno «por dentro» dice con qué se cortan los huecos que no tienen su propia operación: el ojo de un aro, la
    // ventana de un marco. Es el mismo corte interior de siempre, con la fresa y la pasada de esa operación. Cuántos puentes
    // lleva el tapón lo decide este motor, no la receta.
    const idxD = ops.findIndex((o, i) => i !== idxC && esC(o) && o.lado === "dentro");
    const od = idxD >= 0 ? ops[idxD] : null;
    if (od) usada.add(idxD);
    const fd = od ? fresa(od.fresa, "contorno", idxD + 1) : null;
    let cortaDentro = 0;

    // Un corte interior que atraviesa (un hueco de la receta o un calado): se vacía entero si es angosto, para que no
    // quede un tapón suelto dando vueltas; si es grande se corta por su borde y el tapón queda sujeto con puentes.
    const interior = (pol, f, o, que, alivio) => {
      const radio = f.diametro / 2, paso = f.diametro * Math.min(C.PASO, 1 - (o.solape || 0.45));
      const ancho = C.PUENTE.largo + f.diametro;
      // Los anillos, de afuera hacia adentro, hasta `tope` o hasta que la fresa ya no entra. false si uno no se pudo
      // calcular. Se piden en dos veces: para saber si el hueco es grande bastan cuatro, y los de más adentro hacen falta
      // solo para vaciarlo entero. En un hueco grande y curvo, esos son casi todo el tiempo del plan.
      const anillos = [];
      let fin = false;
      const sigue = (tope) => {
        while (!fin && anillos.length < tope) {
          const a = C.desplazar(pol, radio + anillos.length * paso, -1);
          if (a.sueltos) return false;
          if (!a.lazos.length) fin = true;
          else anillos.push(a.lazos);
        }
        return true;
      };
      const roto = () => mal(en("{pieza}: no pude calcular el recorrido en {que}", que), { n: que.n });
      if (!sigue(4)) { roto(); return; }
      if (!anillos.length) { mal(en("{pieza}: la fresa de {d} mm no entra en {que}", que), { n: que.n, d: corto(f.diametro) }); return; }
      const pared = anillos[0].map((l) => l.slice());
      const faltan = alivio && alivio !== "ninguno" ? aliviar(pared, rincones(pol, true), radio, alivio) : 0;
      const grande = anillos.length > 3 && pared.length === 1 && largoDe(pared[0], true) >= 6 * ancho;
      if (!grande && !sigue(120)) { roto(); return; }
      if (faltan) mal(en("{pieza}: no pude hacer el alivio de {k} rincones en {que}", que), { n: que.n, k: faltan });
      const sobra = resto(pol, pared, radio);
      if (sobra > f.diametro * C.RESTO) {
        mal(en("{pieza}: en {que} hay un rincón donde la fresa de {d} mm no entra y quedan {mm} mm sin cortar", que), { n: que.n, d: corto(f.diametro), mm: corto(sobra) });
        return;
      }
      if (!llega(f, fondo, que)) return;
      const zs = niveles(fondo, pasadaDe(f, o));
      const zP = -(grueso - Math.min(C.PUENTE.alto, grueso * 0.4));
      // Vaciarlo entero: los anillos de adentro hacia afuera. Es lo que se hace con uno angosto, y con uno grande cuando
      // su tapón no tiene dónde afirmarse.
      const vaciado = () => {
        const lzs = [...anillos.slice(1).reverse().flat().map((l) => l.slice().reverse()), ...pared.map((l) => l.slice().reverse())];
        return { tipo: "vaciado", lazos: lzs, corta: (P) => { for (const lz of lzs) cortarLazo(P, lz, zs, { rampa: o.rampa }); } };
      };
      const t = { fresa: f, pieza: pz.id, copia: q.copia, orden, suelta: 0, etiqueta: `${nombre}: ${que.rotulo}`, muros: pared };
      if (grande) {
        const lz = pared[0].slice().reverse();                 // por dentro, a favor de las agujas: corte convencional
        // Lo que se hace si el tapón no tiene dónde afirmarse (ver `sujetar`): recién ahí se calculan los anillos que faltan.
        const sino = () => (sigue(120) ? vaciado() : { roto: frase(en("{pieza}: no pude calcular el recorrido en {que}", que), { pieza: nombre, n: que.n }) });
        Object.assign(t, { tipo: "interior", lazos: [lz], sujeta: { lz, pide: largoDe(lz, true) > 800 ? 3 : 2, ancho, zP, zs, rampa: o.rampa, sino } });
      } else Object.assign(t, vaciado());
      ts.push(t);
    };

    // Los huecos de la pieza: cada uno con la operación cuyo recorrido cae adentro; sin operación, con la del contorno.
    q.huecos.forEach((hu, j) => {
      const idx = ops.findIndex((o, i) => !usada.has(i) && (o.tipo === "cajera" || o.tipo === "ranura") && Array.isArray(o.ruta) && o.ruta.length
        && lleva(q.m, o.ruta).every(([x, y]) => dentro(x, y, hu)));
      const propia = idx >= 0, porDentro = !propia && !!od;
      const o = propia ? ops[idx] : (od || oc);
      if (propia) usada.add(idx);
      if (porDentro) cortaDentro++;
      const que = { clase: "hueco", n: j + 1, rotulo: `hueco ${j + 1}` };
      if (!o) return;
      if ((propia || porDentro) && o.profundidad < grueso - 0.01) { mal("{pieza}: el hueco {n} atraviesa la pieza, pero su operación baja solo {p} mm", { n: j + 1, p: corto(o.profundidad) }); return; }
      const f = propia ? fresa(o.fresa, o.tipo, idx + 1) : porDentro ? fd : fc;
      if (!f) return;
      if (f.esV) { mal("{pieza}: el hueco {n} no se puede cortar con una punta en V", { n: j + 1 }); return; }
      interior(hu, f, o, que, propia || porDentro ? o.alivio : "ninguno");
    });
    if (od && !cortaDentro) mal("{pieza}: la operación {n} es un contorno por dentro, pero la pieza no tiene ningún hueco que cortar con ella", { n: idxD + 1 });

    // Lo que queda de las operaciones: ranuras y cajeras que no atraviesan, taladros y avellanados.
    ops.forEach((o, i) => {
      if (usada.has(i)) return;
      const n = i + 1;
      if (o.tipo === "cajera" || o.tipo === "ranura") {
        const f = fresa(o.fresa, o.tipo, n);
        if (!f) return;
        if (o.profundidad >= grueso - 0.01) { mal("{pieza}: la operación {n} corta de lado a lado, pero la pieza no tiene ese hueco dibujado", { n }); return; }
        const ruta = lleva(q.m, o.ruta || []);
        if (ruta.length < 2 || !ruta.every(([x, y]) => dentro(x, y, q.contorno) || dPol(x, y, q.contorno) < 0.01)) { mal("{pieza}: el recorrido de la operación {n} se sale de la pieza", { n }); return; }
        if (!llega(f, o.profundidad, { clase: "operacion", n })) return;
        const zs = niveles(o.profundidad, pasadaDe(f, o));
        ts.push({ fresa: f, tipo: "ranura", pieza: pz.id, copia: q.copia, orden, suelta: 0, etiqueta: `${nombre}: ranura ${n}`, lineas: [ruta], corta: (P) => cortarLinea(P, ruta, zs) });
      } else if (o.tipo === "taladro" || o.tipo === "avellanado") {
        const f = fresa(o.fresa, o.tipo, n);
        if (!f) return;
        const atraviesa = o.tipo === "taladro" && o.profundidad >= grueso - 0.01;
        const baja = atraviesa ? fondo : o.profundidad;
        if (!atraviesa && baja > grueso) { mal("{pieza}: la operación {n} baja {p} mm y el material mide {g}", { n, p: corto(baja), g: corto(grueso) }); return; }
        if (!llega(f, baja, { clase: "operacion", n })) return;
        const pts = lleva(q.m, o.puntos || []);
        if (!pts.every(([x, y]) => dentro(x, y, q.contorno))) { mal("{pieza}: un punto de la operación {n} cae fuera de la pieza", { n }); return; }
        const zs = niveles(baja, Math.min(F.MAQUINA.pasadaMax, f.pasada || F.MAQUINA.pasadaMax));
        ts.push({ fresa: f, tipo: o.tipo, pieza: pz.id, copia: q.copia, orden, suelta: 0, etiqueta: `${nombre}: ${o.tipo} ${n}`, puntos: pts,
          agujeros: atraviesa ? pts : [], corta: (P) => { for (const [x, y] of pts) taladrar(P, x, y, zs); } });
      } else {
        mal("{pieza}: la operación {n} es un {tipo} y este motor todavía no lo pasa a código", { n, tipo: o.tipo });
      }
    });

    // Los adornos de la capa creativa: los calados son cortes interiores; los grabados, líneas con la punta en V.
    const adornos = Ad() ? Ad().operaciones(pz, receta) : [];
    adornos.forEach((o) => {
      const que = { clase: "adorno", n: o.adorno + 1, rotulo: `adorno ${o.adorno + 1}` };
      const f = fresa(o.fresa, o.tipo, o.adorno + 1);
      if (!f) return;
      const pol = lleva(q.m, o.ruta || []);
      if (o.tipo === "grabado") {
        if (o.profundidad >= grueso) { mal("{pieza}: el adorno {n} baja {p} mm y el material mide {g}", { n: que.n, p: corto(o.profundidad), g: corto(grueso) }); return; }
        const lz = limpiar(pol, 1e-6);
        if (lz.length < 3) return;
        const zs = niveles(o.profundidad, Math.min(o.pasada || Infinity, f.pasada));
        ts.push({ fresa: f, tipo: "grabado", pieza: pz.id, copia: q.copia, orden, suelta: 0, etiqueta: `${nombre}: ${que.rotulo}`, lazos: [lz],
          corta: (P) => cortarLazo(P, lz, zs, { sinRampa: true }) });
      } else {
        if (f.esV) { mal("{pieza}: el adorno {n} no se puede calar con una punta en V", { n: que.n }); return; }
        interior(pol, f, o, que, "ninguno");
      }
    });

    // Y el contorno.
    if (oc && fc && (oc.lado || "fuera") === "fuera") {
      if (fc.esV) mal("{pieza}: el contorno no se puede cortar con una punta en V", {});
      else {
        const radio = fc.diametro / 2;
        const fuera = C.desplazar(q.contorno, radio, 1);
        const ancho = C.PUENTE.largo + fc.diametro;
        if (fuera.sueltos || !fuera.lazos.length) mal("{pieza}: no pude calcular el recorrido de su contorno", {});
        else if (fuera.lazos.length > 1) mal("{pieza}: tiene una entrada donde la fresa de {d} mm no pasa desde afuera", { d: corto(fc.diametro) });
        else if (!(oc.puentes >= 2)) mal("{pieza}: su contorno lleva menos de 2 puentes y la pieza se suelta al terminar el corte", {});
        else if (llega(fc, fondo, { clase: "contorno" })) {
          const lz = fuera.lazos[0].slice();                    // por fuera, contra las agujas: corte convencional
          const faltan = oc.alivio && oc.alivio !== "ninguno" ? aliviar([lz], rincones(q.contorno, false), radio, oc.alivio) : 0;
          if (faltan) mal("{pieza}: no pude hacer el alivio de {k} rincones del contorno", { k: faltan });
          const sobra = resto(q.contorno, [lz], radio);
          if (sobra > fc.diametro * C.RESTO) mal("{pieza}: en el contorno hay un rincón donde la fresa de {d} mm no entra y quedan {mm} mm sin cortar", { d: corto(fc.diametro), mm: corto(sobra) });
          else {
            // Una pieza chica lleva los puentes que le caben, nunca menos de dos.
            const pide = Math.min(oc.puentes, Math.floor(largoDe(lz, true) / (2 * ancho)));
            if (pide < 2) mal("{pieza}: es muy chica para sujetarla con 2 puentes", {});
            else {
              const zs = niveles(fondo, pasadaDe(fc, oc));
              const zP = -(grueso - Math.min(C.PUENTE.alto, grueso * 0.4));
              // Dónde van los puentes se decide después, con todos los cortes del paño a la vista (ver `sujetar`).
              ts.push({ fresa: fc, tipo: "contorno", pieza: pz.id, copia: q.copia, orden, suelta: 1, etiqueta: `${nombre}: contorno`, puentes: 0,
                lazos: [lz], muros: [lz], sujeta: { lz, pide, ancho, zP, zs, rampa: oc.rampa } });
            }
          }
        }
      }
    }
    return ts;
  }

  /**
   * Los puentes de un paño entero, ya con todos sus cortes a la vista. Un puente sujeta solo si al otro lado queda
   * material: en la franja de C.NERVIO mm pegada a él, por fuera, no pasa ningún corte que atraviese (el contorno de la
   * pieza de al lado, un hueco, un agujero) y no se acaba el paño. Con las piezas a 10 mm y una fresa de 6, los surcos de
   * dos vecinas se juntan y un puente puesto ahí no sujeta nada. Por eso el lugar se elige mirando el paño, no la pieza.
   * A cada trabajo con puentes le deja su `corta` y cuántos quedaron; el contorno que queda con menos de dos se marca
   * (`sinDonde`), y el tapón de un calado que no tiene dónde afirmarse se vacía entero. Si para vaciarlo hay un anillo
   * que no se pudo calcular, lo anota en `problemas`.
   */
  function sujetar(h, trabajos, problemas) {
    const muros = [];
    for (const t of trabajos) {
      const r = t.fresa.diametro / 2;
      for (const lz of t.muros || []) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of lz) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        muros.push({ pts: lz, r, x0: x0 - r, y0: y0 - r, x1: x1 + r, y1: y1 + r });
      }
      for (const [x, y] of t.agujeros || []) muros.push({ punto: [x, y], r, x0: x - r, y0: y - r, x1: x + r, y1: y + r });
    }
    // ¿Ahí ya no hay material? Lo sacó la fresa en algún corte que atraviesa, o es fuera del paño.
    const cortado = (x, y) => {
      if (x < -1e-6 || y < -1e-6 || x > h.ancho + 1e-6 || y > h.largo + 1e-6) return true;
      for (const m of muros) {
        if (x < m.x0 || x > m.x1 || y < m.y0 || y > m.y1) continue;
        if (m.punto ? Math.hypot(x - m.punto[0], y - m.punto[1]) < m.r - 0.02 : cerca(m.ind || (m.ind = indice(m.pts)), x, y, m.r - 0.02) >= 0) return true;
      }
      return false;
    };
    for (const t of trabajos) {
      const s = t.sujeta;
      if (!s) continue;
      const cam = camino(desdeLoRecto(s.lz));
      const fuera = area2(s.lz) > 0 ? 1 : -1;       // lo firme está por fuera del lazo: a la derecha si gira contra las agujas
      const radio = t.fresa.diametro / 2;
      const firme = (c) => {
        const a = cam.en(c - 0.5), b = cam.en(c + 0.5), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1e-9) return false;
        const p = cam.en(c), nx = fuera * (b[1] - a[1]) / l, ny = -fuera * (b[0] - a[0]) / l;
        for (let k = 0.5; ; k += 1) {                // la franja, de a un milímetro, hasta el nervio entero
          const e = Math.min(k, C.NERVIO);
          if (cortado(p[0] + nx * (radio + e), p[1] + ny * (radio + e))) return false;
          if (e >= C.NERVIO) return true;
        }
      };
      const ps = puentesDe(cam, s.pide, s.ancho, firme) || [];
      if (ps.length >= 2) {
        t.puentes = ps.length;
        t.corta = (P) => cortarLazo(P, s.lz, s.zs, { rampa: s.rampa, puentes: ps, zP: s.zP });
      } else if (s.sino) {
        const otro = s.sino();
        if (otro.roto) {
          // Un anillo de adentro no se pudo calcular: no hay cómo vaciarlo, y el plan queda bloqueado.
          problemas.push(otro.roto);
          Object.assign(t, { tipo: "vaciado", lazos: [], puentes: 0, corta: () => {} });
        } else Object.assign(t, otro, { puentes: 0 });
      } else {
        t.puentes = 0; t.sinDonde = true;
        t.corta = (P) => cortarLazo(P, s.lz, s.zs, { rampa: s.rampa });     // se arma igual, para poder mirarlo: el plan queda bloqueado
      }
    }
  }

  /** El largo y el tiempo de una lista de movimientos. {largo, corte, tiempo} en mm, mm y minutos; `cortes` cuántas entradas. */
  C.medir = function (movs, datos) {
    let largo = 0, corte = 0, t = 0, x = null, y = 0, z = C.Z_SEGURO;
    for (const [mx, my, mz, m] of movs) {
      if (x !== null) {
        const d = Math.hypot(mx - x, my - y, mz - z);
        largo += d;
        if (m !== RAPIDO) corte += d;
        t += d / (m === RAPIDO ? C.RAPIDO : m === BAJA ? datos.baja : datos.avance);
      }
      x = mx; y = my; z = mz;
    }
    return { largo, corte, tiempo: t + C.ESPERA / 60 };
  };

  /**
   * La última mirada, sobre los movimientos ya armados y sin saber cómo se armaron: que nada se salga del paño ni de la
   * máquina, que la fresa no entre en la franja libre de las orillas (ahí van las prensas), que nada baje más de lo que
   * debe ni más de lo que corta la fresa, que un rápido nunca toque el material, y que cada pieza quede sujeta.
   * Lista de {frase, valores, gravedad: "bloquea"}.
   */
  C.revisar = function (plan) {
    const e = [];
    const F = Fr();
    const [ax, ay] = F.MAQUINA.area;
    const franja = F.MAQUINA.margen;
    plan.hojas.forEach((h, hi) => {
      const hoja = hi + 1;
      if (h.ancho > ax + 1e-6 || h.largo > ay + 1e-6) e.push(frase("El paño {hoja} mide {a} × {b} mm y la máquina alcanza {x} × {y}", { hoja, a: corto(h.ancho), b: corto(h.largo), x: corto(ax), y: corto(ay) }));
      for (const q of h.puestas) {
        const ts = q.trabajos || [];
        if (!ts.some((t) => t.tipo === "contorno")) continue;      // ya se dijo por qué no tiene contorno
        if (ts.some((t) => t.tipo === "contorno" && t.sinDonde)) e.push(frase("{pieza}: no hay dónde dejarle 2 puentes que la sujeten. Los cortes de alrededor no dejan material firme a su lado", { pieza: q.pieza }, "bloquea", "puentes"));
        else if (!ts.some((t) => t.tipo === "contorno" && t.puentes >= 2)) e.push(frase("{pieza}: quedó sin puentes y se suelta al terminar el corte", { pieza: q.pieza }));
      }
      h.programas.forEach((pr) => {
        // El grueso del paño: con varios materiales, cada paño tiene el suyo.
        const radio = (pr.datos.diametro || 0) / 2, fondo = -((h.grueso || plan.grueso) + C.SOBRE) - 1e-6;
        let x = null, y = 0, z = C.Z_SEGURO, malo = "";
        for (const [mx, my, mz, m] of pr.movs) {
          if (mx - radio < -1e-6 || my - radio < -1e-6 || mx + radio > h.ancho + 1e-6 || my + radio > h.largo + 1e-6) malo = malo || "sale";
          // La franja libre vale para todo movimiento, también de viaje y con la fresa arriba: una prensa es más alta que eso.
          else if (mx - radio < franja - 1e-6 || my - radio < franja - 1e-6 || mx + radio > h.ancho - franja + 1e-6 || my + radio > h.largo - franja + 1e-6) malo = malo || "franja";
          if (mz < fondo) malo = malo || "hondo";
          if (pr.datos.largoUtil && -mz > pr.datos.largoUtil + 1e-6) malo = malo || "largo";
          if (mz > C.Z_SEGURO + 1e-6) malo = malo || "alto";
          if (m === RAPIDO && x !== null) {
            const seMueve = Math.abs(mx - x) > 1e-6 || Math.abs(my - y) > 1e-6;
            if (seMueve && (z < C.Z_SEGURO - 1e-6 || mz < C.Z_SEGURO - 1e-6)) malo = malo || "rapido";
            if (!seMueve && mz < z && mz < C.Z_CERCA - 1e-6) malo = malo || "rapido";
          }
          x = mx; y = my; z = mz;
        }
        if (pr.movs.length && z < C.Z_SEGURO - 1e-6) malo = malo || "termina";
        if (pr.datos.avance > F.MAQUINA.avanceMax + 1e-6 || pr.datos.baja > pr.datos.avance + 1e-6) malo = malo || "avance";
        if (pr.datos.rpm < F.MAQUINA.rpm[0] - 1e-6 || pr.datos.rpm > F.MAQUINA.rpm[1] + 1e-6) malo = malo || "rpm";
        const dice = { sale: "Paño {hoja}, fresa {fresa}: el recorrido se sale del paño",
          franja: "Paño {hoja}, fresa {fresa}: la fresa entra en la franja libre de {f} mm de la orilla, donde van las prensas", hondo: "Paño {hoja}, fresa {fresa}: la fresa baja más que el material",
          largo: "Paño {hoja}, fresa {fresa}: la fresa baja más de lo que corta", alto: "Paño {hoja}, fresa {fresa}: la fresa sube más de la cuenta",
          rapido: "Paño {hoja}, fresa {fresa}: un movimiento en rápido toca el material", termina: "Paño {hoja}, fresa {fresa}: el programa no termina con la fresa arriba",
          avance: "Paño {hoja}, fresa {fresa}: el avance pasa el tope de la máquina", rpm: "Paño {hoja}, fresa {fresa}: las revoluciones no son las del husillo" }[malo];
        if (dice) e.push(frase(dice, { hoja, fresa: pr.fresa, f: franja }));
      });
    });
    return e;
  };

  globalThis.TallaCorte = C;
  if (typeof module !== "undefined" && module.exports) module.exports = C;
})();
