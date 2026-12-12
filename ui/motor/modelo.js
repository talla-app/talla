// El modelo para imprimir en 3D: los mismos cuerpos que se ven en pantalla, como sólidos cerrados y a una escala que quepa en
// la impresora de la persona.
//
// Talla no escribe el código de la impresora. Eso lo hace el programa de impresión de la persona (Cura, PrusaSlicer, Bambu
// Studio…), que conoce su máquina, su filamento y sus soportes. Talla entrega la forma: una malla de triángulos en milímetros.
// Este archivo la arma; bin/modelo.py la revisa, sin conocer a este archivo, y la escribe como STL y como 3MF.
//
// Dos maneras de imprimir un proyecto:
//   · «armado»: todo en su lugar, como queda armado. Es la maqueta para mirarla antes de cortar.
//   · «piezas»: cada pieza acostada en la cama, sin tocarse, para imprimirlas y armarlo a mano. Si no caben en una cama, van
//     en varias, y sale un archivo por cama.
//
// Lo que se mide, y no se supone:
//   · Cada cuerpo es un sólido cerrado: cada lado de cada triángulo tiene un vecino, y uno solo, que lo recorre al revés, y el
//     volumen sale positivo (las caras miran hacia afuera). Un cuerpo que no cierra no va al modelo, y eso bloquea el archivo.
//   · La malla sale de G.extruir, la misma del visor: lo que se ve es lo que se imprime.
//
// Lo que NO lleva el modelo: las cajeras y los grabados que no atraviesan la pieza. Sí lleva los huecos y los calados.
// La impresora de fábrica (M.CAMA) es la medida más común, no una medición: la persona anota la suya.
//
// Los topes y las escalas son los mismos de bin/modelo.py y bin/modelo_revisa.py, y pruebas/test_app.py revisa que digan lo
// mismo.
//
// Expone globalThis.TallaModelo. En Node: require geometria.js, adornos.js y cuerpos.js primero.
(function () {
  "use strict";
  const G = globalThis.TallaGeo, C = globalThis.TallaCuerpos;
  const M = {};

  //: Las escalas que se ofrecen: 1 es el tamaño real, 5 es 1:5 (cinco veces más chico).
  M.ESCALAS = [1, 2, 3, 4, 5, 8, 10, 15, 20, 25, 50];
  //: Las dos maneras de imprimir un proyecto.
  M.MODOS = ["armado", "piezas"];
  //: La impresora de fábrica, en mm: ancho, fondo y alto. Es la medida más común, no la de la persona.
  M.CAMA = [220, 220, 250];
  //: Entre cuánto y cuánto puede medir cada lado de una impresora, en mm.
  M.CAMA_MIN = 50;
  M.CAMA_MAX = 2000;
  //: Lo que se deja libre en cada orilla de la cama, en mm: ahí la primera capa no pega bien.
  M.ORILLA = 5;
  //: Lo que se separan dos piezas acostadas en la cama, en mm.
  M.SEPARA = 4;
  //: Más delgado que esto, en mm, una pieza impresa se quiebra al sacarla: son tres pasadas de una boquilla de 0,4.
  M.FINO = 1.2;
  //: Topes de lo que se manda a guardar. Son los mismos de bin/modelo.py.
  M.MAX_CAMAS = 20;
  M.MAX_CUERPOS = 400;
  M.MAX_TRIANGULOS = 400000;
  M.MAX_LADO = 3000;
  M.MAX_TEXTO = 4000000;
  //: Con cuántos decimales viaja cada medida: una diezmilésima de milímetro.
  M.DECIMALES = 4;

  /** La impresora anotada («220x220x250») como [ancho, fondo, alto] en mm, o null si no se entiende. */
  M.cama = function (texto) {
    const m = /^(\d{2,4})x(\d{2,4})x(\d{2,4})$/.exec(String(texto || ""));
    if (!m) return null;
    const c = [Number(m[1]), Number(m[2]), Number(m[3])];
    return c.every((x) => x >= M.CAMA_MIN && x <= M.CAMA_MAX) ? c : null;
  };
  /** Lo contrario: [ancho, fondo, alto] como texto para la config, o "" si algún lado no sirve. */
  M.camaTexto = function (c) {
    const v = (c || []).map((x) => Math.round(Number(x)));
    return v.length === 3 && v.every((x) => x >= M.CAMA_MIN && x <= M.CAMA_MAX) ? v.join("x") : "";
  };

  /* ---------- Un cuerpo como sólido ---------- */

  /** El volumen que encierra una malla {v, c}, en mm³. Sale negativo si las caras miran hacia adentro. */
  M.volumen = function (m) {
    const v = m.v, c = m.c;
    let s = 0;
    for (let i = 0; i < c.length; i += 3) {
      const a = c[i] * 3, b = c[i + 1] * 3, d = c[i + 2] * 3;
      s += v[a] * (v[b + 1] * v[d + 2] - v[b + 2] * v[d + 1])
        - v[a + 1] * (v[b] * v[d + 2] - v[b + 2] * v[d])
        + v[a + 2] * (v[b] * v[d + 1] - v[b + 1] * v[d]);
    }
    return s / 6;
  };
  /**
   * ¿La malla es un sólido cerrado? Cuenta los lados que no tienen su pareja: cada lado a→b tiene que estar una sola vez, y
   * su vuelta b→a también una sola vez. Devuelve cuántos lados quedan sueltos (0 = cerrada).
   */
  M.sueltos = function (m) {
    const c = m.c, n = m.v.length / 3, lados = new Map();
    for (let i = 0; i < c.length; i += 3) {
      for (let j = 0; j < 3; j++) {
        const k = c[i + j] * n + c[i + ((j + 1) % 3)];
        lados.set(k, (lados.get(k) || 0) + 1);
      }
    }
    let sueltos = 0;
    for (const [k, veces] of lados) {
      const a = Math.floor(k / n), b = k % n;
      if (veces !== 1 || lados.get(b * n + a) !== 1) sueltos++;
    }
    return sueltos;
  };
  /** La caja de una malla: {min, max}. */
  M.caja = function (m) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < m.v.length; i++) {
      const e = i % 3;
      if (m.v[i] < min[e]) min[e] = m.v[i];
      if (m.v[i] > max[e]) max[e] = m.v[i];
    }
    return { min, max };
  };

  /**
   * Un cuerpo (ui/motor/cuerpos.js) como sólido, en su propio espacio: {v: [x, y, z, …], c: [a, b, c, …]}, con cada vértice
   * escrito una sola vez. Devuelve null si el cuerpo no tiene forma o si su malla no cierra.
   */
  M.solido = function (cuerpo) {
    const crudo = G.extruir({ contorno: cuerpo.contorno, huecos: cuerpo.huecos, grueso: cuerpo.grueso });
    const N = G.POR_VERTICE, donde = new Map(), v = [], c = [];
    for (let i = 0; i < crudo.length; i += N) {
      const clave = crudo[i] + "," + crudo[i + 1] + "," + crudo[i + 2];
      let j = donde.get(clave);
      if (j === undefined) {
        j = v.length / 3;
        donde.set(clave, j);
        v.push(crudo[i], crudo[i + 1], crudo[i + 2]);
      }
      c.push(j);
    }
    // Un triángulo con dos puntas iguales no tiene área ni cierra nada: fuera.
    const caras = [];
    for (let i = 0; i < c.length; i += 3) {
      if (c[i] !== c[i + 1] && c[i + 1] !== c[i + 2] && c[i] !== c[i + 2]) caras.push(c[i], c[i + 1], c[i + 2]);
    }
    const m = { v, c: caras };
    return caras.length >= 12 && M.sueltos(m) === 0 && M.volumen(m) > 0 ? m : null;
  };

  /* ---------- Los cuerpos de un proyecto ---------- */

  /** Lo que se imprime de una receta: lo que corta la CNC y los extras. La pared de una muestra o un tornillo no van. */
  M.cuerpos = function (receta) {
    return C.de(receta).filter((c) => c.cnc || c.clase === "extra");
  };
  const nombreDe = (c) => `${c.id}-${(c.copia || 0) + 1}`;

  /** Una malla con cada punto pasado por `f([x, y, z]) → [x, y, z]`. Las caras son las mismas. */
  function mover(m, f) {
    const v = new Array(m.v.length);
    for (let i = 0; i < m.v.length; i += 3) {
      const p = f([m.v[i], m.v[i + 1], m.v[i + 2]]);
      v[i] = p[0]; v[i + 1] = p[1]; v[i + 2] = p[2];
    }
    return { v, c: m.c };
  }
  /** Lleva un grupo de mallas a que su esquina de menos quede en el origen, las achica y redondea. Devuelve lo que mide. */
  function asentar(cuerpos, escala) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const x of cuerpos) {
      const b = M.caja(x);
      for (let e = 0; e < 3; e++) {
        if (b.min[e] < min[e]) min[e] = b.min[e];
        if (b.max[e] > max[e]) max[e] = b.max[e];
      }
    }
    const paso = Math.pow(10, M.DECIMALES);
    for (const x of cuerpos) {
      for (let i = 0; i < x.v.length; i++) x.v[i] = Math.round(((x.v[i] - min[i % 3]) / escala) * paso) / paso;
    }
    return [0, 1, 2].map((e) => Math.round(((max[e] - min[e]) / escala) * paso) / paso);
  }

  /**
   * El proyecto armado, a tamaño real y en su lugar: {cuerpos: [{nombre, v, c}], malos: [nombre…], mide: [x, y, z], fino}.
   * `malos` son los cuerpos que no cierran. `fino` es el grueso de la pieza más delgada, en mm.
   */
  M.armado = function (receta) {
    const cuerpos = [], malos = [];
    let fino = Infinity;
    for (const c of M.cuerpos(receta)) {
      const s = M.solido(c);
      if (!s) { malos.push(nombreDe(c)); continue; }
      cuerpos.push({ nombre: nombreDe(c), ...mover(s, (p) => C.puntoGlobal(p, p[2], c.pos, c.rot)) });
      if (c.cnc && c.grueso < fino) fino = c.grueso;
    }
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const x of cuerpos) {
      const b = M.caja(x);
      for (let e = 0; e < 3; e++) {
        if (b.min[e] < min[e]) min[e] = b.min[e];
        if (b.max[e] > max[e]) max[e] = b.max[e];
      }
    }
    return { cuerpos, malos, mide: cuerpos.length ? [0, 1, 2].map((e) => max[e] - min[e]) : [0, 0, 0], fino: Number.isFinite(fino) ? fino : 0 };
  };

  /**
   * Las piezas sueltas, cada una acostada y con su esquina en el origen, a tamaño real:
   * {piezas: [{nombre, v, c, ancho, fondo, alto, cnc}], malos, fino}. Una pieza de la CNC queda con su cara de abajo en la
   * cama. Una barra o un tubo queda acostado a lo largo.
   */
  M.sueltas = function (receta) {
    const piezas = [], malos = [];
    let fino = Infinity;
    for (const c of M.cuerpos(receta)) {
      const s = M.solido(c);
      if (!s) { malos.push(nombreDe(c)); continue; }
      // (x, y, z) → (z, x, y) es un giro, no un espejo: las caras siguen mirando hacia afuera.
      const m = c.cnc ? { v: s.v.slice(), c: s.c } : mover(s, (p) => [p[2], p[0], p[1]]);
      const b = M.caja(m);
      for (let i = 0; i < m.v.length; i++) m.v[i] -= b.min[i % 3];
      piezas.push({ nombre: nombreDe(c), v: m.v, c: m.c, ancho: b.max[0] - b.min[0], fondo: b.max[1] - b.min[1],
        alto: b.max[2] - b.min[2], cnc: !!c.cnc });
      if (c.cnc && c.grueso < fino) fino = c.grueso;
    }
    return { piezas, malos, fino: Number.isFinite(fino) ? fino : 0 };
  };

  /* ---------- Caber en la impresora ---------- */

  /** Lo que se puede usar de la cama: [ancho, fondo, alto], sin las orillas. */
  M.util = function (cama) {
    const c = cama || M.CAMA;
    return [c[0] - 2 * M.ORILLA, c[1] - 2 * M.ORILLA, c[2]];
  };
  /** ¿Algo de [x, y, z] cabe en la cama? 0 = no; 1 = como viene; 2 = girado un cuarto de vuelta. */
  M.cabe = function (mide, cama) {
    const u = M.util(cama), e = 1e-6;
    if (mide[2] > u[2] + e) return 0;
    if (mide[0] <= u[0] + e && mide[1] <= u[1] + e) return 1;
    if (mide[1] <= u[0] + e && mide[0] <= u[1] + e) return 2;
    return 0;
  };

  /**
   * Acomoda rectángulos en camas, por filas: {camas: [[{i, x, y, giro}]], fuera: [i…]}. `rects` son [ancho, fondo, alto] ya
   * a escala. Lo que no cabe en una cama ni girado va en `fuera`. Es un acomodo simple y seguro: nada se toca y nada se
   * sale. No busca el que menos camas ocupa.
   */
  M.acomodar = function (rects, cama) {
    const u = M.util(cama), e = 1e-6, fuera = [], items = [];
    rects.forEach((r, i) => {
      const como = M.cabe(r, cama);
      if (!como) { fuera.push(i); return; }
      // El lado largo va a lo ancho de la cama si cabe así: las filas quedan más bajas.
      const largoAncho = r[0] >= r[1];
      const giro = como === 2 || (!largoAncho && r[1] <= u[0] + e && r[0] <= u[1] + e);
      items.push({ i, giro, w: giro ? r[1] : r[0], h: giro ? r[0] : r[1] });
    });
    items.sort((a, b) => b.h - a.h || b.w - a.w || a.i - b.i);
    const camas = [];
    let actual = null, x = 0, y = 0, fila = 0;
    for (const it of items) {
      if (actual && x > 0 && x + it.w > u[0] + e) { x = 0; y += fila + M.SEPARA; fila = 0; }
      if (!actual || y + it.h > u[1] + e) { actual = []; camas.push(actual); x = 0; y = 0; fila = 0; }
      actual.push({ i: it.i, x: x + M.ORILLA, y: y + M.ORILLA, giro: it.giro, w: it.w, h: it.h });
      x += it.w + M.SEPARA;
      if (it.h > fila) fila = it.h;
    }
    return { camas, fuera };
  };

  /**
   * Lo que pasa con cada escala: [{n, mide, cabe, camas, grueso, fino}] y cuál conviene.
   * `mide` es el proyecto armado, o la pieza más grande si van sueltas. `camas` es cuántas camas ocupa (0 si algo no cabe).
   * Conviene la escala más grande que cabe, no queda delgada y, con piezas sueltas, ocupa una sola cama.
   */
  M.escalas = function (receta, modo, cama) {
    const filas = [];
    if (modo === "piezas") {
      const s = M.sueltas(receta);
      for (const n of M.ESCALAS) {
        const rects = s.piezas.map((p) => [p.ancho / n, p.fondo / n, p.alto / n]);
        const a = M.acomodar(rects, cama);
        const grande = rects.reduce((g, r) => (!g || r[0] * r[1] > g[0] * g[1] ? r : g), null) || [0, 0, 0];
        filas.push({ n, mide: grande, cabe: rects.length > 0 && !a.fuera.length, camas: a.fuera.length ? 0 : a.camas.length,
          grueso: s.fino / n, fino: s.fino > 0 && s.fino / n < M.FINO });
      }
    } else {
      const a = M.armado(receta);
      for (const n of M.ESCALAS) {
        const mide = a.mide.map((x) => x / n);
        const cabe = a.cuerpos.length > 0 && M.cabe(mide, cama) > 0;
        filas.push({ n, mide, cabe, camas: cabe ? 1 : 0, grueso: a.fino / n, fino: a.fino > 0 && a.fino / n < M.FINO });
      }
    }
    const pasa = (f) => f.cabe && f.camas <= M.MAX_CAMAS;
    const conviene = filas.find((f) => pasa(f) && !f.fino && f.camas === 1) || filas.find((f) => pasa(f) && !f.fino)
      || filas.find(pasa) || filas[filas.length - 1];
    return { filas, conviene: conviene.n };
  };

  /* ---------- El modelo que se manda a guardar ---------- */

  /**
   * El modelo entero, listo para bin/modelo.py:
   *   {que, escala, camas: [{cuerpos: [{nombre, v, c}], mide: [x, y, z]}], triangulos, problemas: [{frase, valores}], avisos}
   * Cada cama es un archivo. `problemas` bloquea el archivo (un cuerpo que no cierra, un modelo demasiado grande); `avisos`
   * no (no cabe en la impresora, queda delgado): con una impresora no se rompe nada, y la persona puede saber algo que
   * Talla no sabe.
   */
  M.modelo = function (receta, modo, escala, cama) {
    const que = M.MODOS.includes(modo) ? modo : "armado";
    const n = M.ESCALAS.includes(escala) ? escala : 1;
    const problemas = [], avisos = [], camas = [];
    const copia = (x) => ({ nombre: x.nombre, v: x.v.slice(), c: x.c });
    let fino = 0;
    if (que === "armado") {
      const a = M.armado(receta);
      fino = a.fino;
      for (const m of a.malos) problemas.push({ frase: "«{pieza}» no forma un sólido cerrado", valores: { pieza: m } });
      if (a.cuerpos.length) {
        let cuerpos = a.cuerpos.map(copia);
        const como = M.cabe(a.mide.map((x) => x / n), cama);
        // Si cabe solo girado, va girado: (x, y) → (−y, x), un cuarto de vuelta.
        if (como === 2) cuerpos = cuerpos.map((x) => ({ nombre: x.nombre, ...mover(x, (p) => [-p[1], p[0], p[2]]) }));
        if (!como) avisos.push({ frase: "a esta escala el proyecto armado no cabe en tu impresora", valores: {} });
        camas.push({ cuerpos, mide: asentar(cuerpos, n) });
      }
    } else {
      const s = M.sueltas(receta);
      fino = s.fino;
      for (const m of s.malos) problemas.push({ frase: "«{pieza}» no forma un sólido cerrado", valores: { pieza: m } });
      const a = M.acomodar(s.piezas.map((p) => [p.ancho / n, p.fondo / n, p.alto / n]), cama);
      const pon = (lugares) => {
        const cuerpos = lugares.map((l) => {
          const p = s.piezas[l.i];
          // Girada un cuarto de vuelta: (x, y) → (fondo − y, x). Después se corre a su lugar, que ya viene a escala.
          return { nombre: p.nombre, ...mover(p, (q) => [(l.giro ? p.fondo - q[1] : q[0]) + l.x * n, (l.giro ? q[0] : q[1]) + l.y * n, q[2]]) };
        });
        // No se asienta contra el origen: la orilla de la cama es parte del acomodo. Lo que mide es lo que ocupan las piezas.
        const paso = Math.pow(10, M.DECIMALES), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
        for (const x of cuerpos) {
          for (let i = 0; i < x.v.length; i++) {
            x.v[i] = Math.round((x.v[i] / n) * paso) / paso;
            if (x.v[i] > max[i % 3]) max[i % 3] = x.v[i];
            if (x.v[i] < min[i % 3]) min[i % 3] = x.v[i];
          }
        }
        camas.push({ cuerpos, mide: [0, 1, 2].map((e) => Math.round((max[e] - min[e]) * paso) / paso) });
      };
      for (const lugares of a.camas) pon(lugares);
      // Lo que no cabe en la cama va igual, cada pieza sola en su archivo: la persona puede tener una impresora más grande.
      for (const i of a.fuera) pon([{ i, x: 0, y: 0, giro: false }]);
      if (a.fuera.length) {
        avisos.push({ frase: "a esta escala no caben en tu impresora: {piezas}. Cada una va sola en su archivo",
          valores: { piezas: a.fuera.map((i) => s.piezas[i].nombre).join(", ") } });
      }
    }
    if (fino > 0 && fino / n < M.FINO) {
      avisos.push({ frase: "a esta escala las piezas quedan de {g} mm de grueso: muy delgadas para imprimirlas bien",
        valores: { g: Math.round((fino / n) * 100) / 100 } });
    }
    const triangulos = camas.reduce((t, c) => t + c.cuerpos.reduce((u, x) => u + x.c.length / 3, 0), 0);
    if (!camas.length) problemas.push({ frase: "este proyecto no tiene nada que imprimir", valores: {} });
    if (camas.length > M.MAX_CAMAS) problemas.push({ frase: "a esta escala son {n} camas: elige una escala más chica", valores: { n: camas.length } });
    if (camas.some((c) => c.cuerpos.length > M.MAX_CUERPOS) || triangulos > M.MAX_TRIANGULOS) {
      problemas.push({ frase: "el modelo es demasiado grande para guardarlo", valores: {} });
    }
    if (camas.some((c) => c.mide.some((x) => x > M.MAX_LADO))) {
      problemas.push({ frase: "el modelo mide más de {n} mm de lado", valores: { n: M.MAX_LADO } });
    }
    return { que, escala: n, camas, triangulos, problemas, avisos };
  };

  /** Lo que viaja a bin/modelo.py: el modelo como texto, sin lo que es solo para la pantalla. "" si es demasiado grande. */
  M.texto = function (modelo) {
    const t = JSON.stringify({ que: modelo.que, escala: modelo.escala,
      camas: modelo.camas.map((c) => ({ cuerpos: c.cuerpos.map((x) => ({ nombre: x.nombre, v: x.v, c: x.c })) })) });
    return t.length <= M.MAX_TEXTO ? t : "";
  };

  globalThis.TallaModelo = M;
  if (typeof module !== "undefined" && module.exports) module.exports = M;
})();
