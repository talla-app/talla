/**
 * empalmes — una pieza más larga que la superficie de corte, partida en dos por la app. Sin librerías.
 *
 * Un arcade de pie o un taca taca grande llevan piezas que no caben en una máquina chica: un costado de 1,7 m en una mesa
 * de 600 × 900. La IA diseña la pieza entera y aquí se parte, igual que los encajes (ui/motor/encajes.js): es geometría
 * con reglas, no criterio. La IA nunca dibuja un empalme.
 *
 * El único empalme que sabe: a tope con cubrejunta. La pieza se corta recta en dos partes, y una tercera pieza, la
 * cubrejunta, va pegada y atornillada sobre una cara, cruzando la junta. Las tres salen de la misma tabla. Se eligió
 * porque no depende de una holgura que nadie ha medido: las dos partes se tocan, y lo que une es la cubrejunta.
 *
 * Dónde se parte, en este orden:
 *   1. Lo más cerca de la mitad de la pieza, y de modo que cada parte quepa en la superficie de corte.
 *   2. La junta cruza el contorno en dos lados rectos, nunca en una curva ni en un vértice.
 *   3. Ningún hueco, ruta ni punto de una operación queda a menos de Em.LEJOS de la junta. Ningún adorno ni componente
 *      comprado queda en la franja de la cubrejunta.
 *   4. La cubrejunta va donde no hay otra pieza: se mide con puntos en el lugar que va a ocupar, en cada copia. Va por la
 *      cara de adentro o por la de afuera según el tipo de objeto (Em.CARAS): en un taca taca, adentro está la cancha.
 *   5. Un agujero por donde pasa algo (una barra) o que es una abertura se copia en la cubrejunta. Una caja que ya tiene
 *      su espiga queda tapada.
 *
 * Todas o ninguna: si una pieza larga no tiene dónde partirse, no se toca la receta y se dice por qué.
 *
 * Lo que NO está medido: cuánto aguanta este empalme. Em.TAPA, los tornillos y su separación son criterio de taller. Por
 * eso solo se parte en los tipos de Em.TIPOS, que no reciben peso de uso, y la pantalla y los documentos dicen «sin probar».
 *
 * Expone globalThis.TallaEmpalmes. En Node: geometria.js, cuerpos.js, adornos.js, armable.js, fresas.js y alcanza.js primero.
 */
(function () {
  "use strict";
  const G = () => globalThis.TallaGeo, C = () => globalThis.TallaCuerpos, A = () => globalThis.TallaArmable;
  const F = () => globalThis.TallaFresas, Al = () => globalThis.TallaAlcanza, Ad = () => globalThis.TallaAdornos;
  const Em = {};

  //: Los tipos de objeto en que una pieza puede ir partida. Los mismos de EMPALMAN en bin/receta_formato.py, que repite
  //: también Em.MAX, Em.TAPA, Em.LEJOS y Em.GRUESO para decírselos a la IA (pruebas/test_app.py: LoMismoEnLosDosLados).
  Em.TIPOS = ["arcade", "taca-taca-grande"];
  //: Por qué cara va la cubrejunta en cada tipo, en orden: la primera que tenga lugar. En el arcade, adentro no se ve, y si
  //: adentro no hay lugar va por fuera. En el taca taca va solo por fuera: adentro está la cancha.
  Em.CARAS = { arcade: ["dentro", "fuera"], "taca-taca-grande": ["fuera"] };
  //: Cuánto tapa la cubrejunta a cada lado de la junta, en mm.
  Em.TAPA = 100;
  //: De la junta a un hueco, a una ruta o a un punto de una operación, en mm.
  Em.LEJOS = 10;
  //: De la cubrejunta al canto de su pieza, en mm.
  Em.ORILLA = 10;
  //: De un agujero copiado al canto de la cubrejunta, en mm.
  Em.BORDE = 3;
  //: Lo menos que mide la cubrejunta a lo largo de la junta, en mm, y la parte de la junta que tapa por lo menos.
  Em.ANCHO_MIN = 60;
  Em.CUBRE = 0.4;
  //: Entre qué gruesos se parte una pieza, en mm: con menos, el tornillo no tiene de dónde agarrarse.
  Em.GRUESO = [12, 30];
  //: Cada cuántos mm se prueba un lugar para la junta, y el paso de la rejilla con que se mide el lugar de la cubrejunta.
  Em.PASO = 5;
  Em.GRANO = 2;
  //: Cuántos empalmes lleva a lo más una receta. El mismo de MAX_EMPALMES en bin/receta_formato.py.
  Em.MAX = 10;
  //: Los tornillos: los largos que se venden, su diámetro, cada cuántos mm va uno y en cuántas filas a cada lado.
  Em.TORNILLOS = [12, 16, 20, 25, 30, 35, 40, 45, 50];
  Em.TORNILLO = 4;
  Em.CADA = 80;
  Em.FILAS = 2;
  //: Lo que se le perdona a una medida al revisar un empalme, en mm.
  Em.CALZA = 0.05;

  const TOCA = 0.5;          // un vértice a menos de esto de la junta: ahí no se parte
  const RECORTE = 70;        // lo que se aparta la franja del centro de un componente comprado: el recorte más grande mide 126
  const malo = (frase, valores, clave) => ({ frase, valores: valores || {}, gravedad: "bloquea", ...(clave ? { clave } : {}) });
  const red = (x) => Math.round(x * 1e4) / 1e4;
  const clon = (x) => JSON.parse(JSON.stringify(x));
  const corto = (x) => String(Math.round(x * 10) / 10);

  /** Lo más grande que cabe en la superficie de corte, con la franja libre: {ancho, largo}, el ancho es el lado corto. */
  Em.limites = function () {
    const [x, y] = F().MAQUINA.area, b = Al().borde();
    return { ancho: Math.min(x, y) - 2 * b, largo: Math.max(x, y) - 2 * b };
  };
  const cabe = (a, b, lim) => (a <= lim.ancho + 1e-6 && b <= lim.largo + 1e-6) || (b <= lim.ancho + 1e-6 && a <= lim.largo + 1e-6);
  /** Lo más largo que puede medir una parte de ese ancho para caber, o 0 si ese ancho no cabe de ninguna manera. */
  Em.parteMax = function (ancho, lim) {
    const l = lim || Em.limites();
    return ancho <= l.ancho + 1e-6 ? l.largo : ancho <= l.largo + 1e-6 ? l.ancho : 0;
  };

  /** Lo que mide una pieza: {caja, eje (0 si es larga en x, 1 en y), largo, ancho}, o null si no se puede leer. */
  function medida(p) {
    const pts = p && Array.isArray(p.contorno) ? G().leerContorno(p.contorno) : [];
    if (pts.length < 3) return null;
    const caja = G().caja(pts), eje = caja.ancho >= caja.alto ? 0 : 1;
    return { pts, caja, eje, largo: Math.max(caja.ancho, caja.alto), ancho: Math.min(caja.ancho, caja.alto) };
  }
  /** ¿Esta pieza no cabe entera y se puede partir en dos que sí caben? Solo en los tipos de Em.TIPOS. */
  Em.esLarga = function (receta, p) {
    if (!receta || !Em.TIPOS.includes(receta.categoria)) return false;
    const m = medida(p), lim = Em.limites();
    if (!m || cabe(m.caja.ancho, m.caja.alto, lim)) return false;
    const max = Em.parteMax(m.ancho, lim);
    return max > 0 && m.largo <= 2 * max + 1e-6;
  };
  /**
   * Dónde tiene que quedar libre la franja de la junta de una pieza larga: {eje: "x" o "y", d, h, f}. Entre eje = d y
   * eje = h de su dibujo hacen falta f mm seguidos: la junta va donde las dos partes caben, y la cubrejunta la tapa por los
   * dos lados. null si la pieza no es larga. Es lo que dice el problema cuando no hay lugar, y lo que el pedido le dice a la
   * IA antes (franja_larga en bin/receta_etapas.py, con su espejo en pruebas/test_app.py).
   */
  Em.franja = function (receta, p) {
    if (!Em.esLarga(receta, p)) return null;
    const m = medida(p), max = Em.parteMax(m.ancho, Em.limites());
    const u0 = m.eje ? m.caja.y : m.caja.x, u1 = u0 + m.largo, margen = Em.TAPA + Em.LEJOS;
    return { eje: m.eje ? "y" : "x", d: red(Math.max(u0, u1 - max - margen)), h: red(Math.min(u1, u0 + max + margen)), f: 2 * margen };
  };
  /** Los ids de las piezas largas que todavía van enteras. */
  Em.largas = (receta) => (receta && Array.isArray(receta.piezas) ? receta.piezas : []).filter((p) => p && Em.esLarga(receta, p)).map((p) => p.id);

  /** Los tornillos de una cubrejunta que mide `ancho` a lo largo de la junta, en material de ese grueso. */
  Em.tornillos = function (grueso, ancho) {
    const tope = 2 * grueso - 3;
    const largo = Em.TORNILLOS.filter((l) => l <= tope).pop() || Em.TORNILLOS[0];
    const porLado = Em.FILAS * Math.max(2, Math.floor(ancho / Em.CADA) + 1);
    return { n: 2 * porLado, porLado, largo, diametro: Em.TORNILLO };
  };

  // ── El contorno, tramo por tramo ──
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /** Los tramos de un contorno de un solo trazo: [{c: comando, a, b, recto, pts}], o null si no es de esos. */
  function tramos(cmds) {
    if (!Array.isArray(cmds) || !cmds.length || !Array.isArray(cmds[0]) || cmds[0][0] !== "M") return null;
    const segs = [];
    let ini = null, cur = null, cerrado = false;
    for (const cm of cmds) {
      const t = cm[0];
      if (t === "M") { if (ini) return null; ini = [cm[1], cm[2]]; cur = ini; continue; }
      if (cerrado || !cur) return null;
      if (t === "Z") { cerrado = true; continue; }
      const b = [cm[cm.length - 2], cm[cm.length - 1]];
      if (t === "L") {
        if (dist(cur, b) > G().JUNTA) segs.push({ c: cm.slice(), a: cur, b, recto: true });
      } else if (t === "C" || t === "Q" || t === "A") {
        segs.push({ c: cm.slice(), a: cur, b, recto: false, pts: [cur, ...G().leerContorno([["M", cur[0], cur[1]], cm]), b] });
      } else return null;
      cur = b;
    }
    if (dist(cur, ini) > G().JUNTA) segs.push({ c: ["L", ini[0], ini[1]], a: cur, b: ini, recto: true });
    return segs.length >= 3 ? segs : null;
  }
  /**
   * El contorno cortado por la recta u = h (u es la coordenada del eje): {bajo, alto, v}. `bajo` es la parte con u < h,
   * `alto` la otra, y `v` el tramo de la junta, de menor a mayor. null si la recta no cruza justo dos lados rectos.
   * Las curvas quedan como venían: solo se corta un lado recto.
   */
  function cortar(segs, eje, h) {
    const cruces = [];
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (s.recto) {
        const d0 = s.a[eje] - h, d1 = s.b[eje] - h;
        if (Math.abs(d0) < TOCA || Math.abs(d1) < TOCA) return null;
        if ((d0 < 0) !== (d1 < 0)) {
          const t = d0 / (d0 - d1), p = [red(s.a[0] + (s.b[0] - s.a[0]) * t), red(s.a[1] + (s.b[1] - s.a[1]) * t)];
          p[eje] = h;
          cruces.push({ i, p, sube: d1 > 0 });
        }
      } else {
        let lo = Infinity, hi = -Infinity;
        for (const q of s.pts) { if (q[eje] < lo) lo = q[eje]; if (q[eje] > hi) hi = q[eje]; }
        if (h > lo - TOCA && h < hi + TOCA) return null;
      }
    }
    if (cruces.length !== 2) return null;
    const [c1, c2] = cruces;
    const medio = [["M", ...c1.p], ["L", ...segs[c1.i].b]];
    for (let i = c1.i + 1; i < c2.i; i++) medio.push(segs[i].c.slice());
    medio.push(["L", ...c2.p], ["Z"]);
    const resto = [["M", ...c2.p], ["L", ...segs[c2.i].b]];
    for (let i = c2.i + 1; i < segs.length; i++) resto.push(segs[i].c.slice());
    for (let i = 0; i < c1.i; i++) resto.push(segs[i].c.slice());
    resto.push(["L", ...c1.p], ["Z"]);
    const v = [c1.p[1 - eje], c2.p[1 - eje]].sort((a, b) => a - b);
    return c1.sube ? { bajo: resto, alto: medio, v } : { bajo: medio, alto: resto, v };
  }
  /** Un contorno corrido (dx, dy). */
  function mover(cmds, dx, dy) {
    return cmds.map((c) => {
      const o = c.slice();
      if (c[0] === "A") { o[6] = red(c[6] + dx); o[7] = red(c[7] + dy); }
      else for (let k = 1; k + 1 < c.length; k += 2) { o[k] = red(c[k] + dx); o[k + 1] = red(c[k + 1] + dy); }
      return o;
    });
  }
  /** Entre qué valores de u queda una figura: [menor, mayor]. */
  function tramoU(pts, eje) {
    let lo = Infinity, hi = -Infinity;
    for (const q of pts) { if (q[eje] < lo) lo = q[eje]; if (q[eje] > hi) hi = q[eje]; }
    return [lo, hi];
  }
  /** ¿De qué lado de la junta queda [lo, hi], dejando `aire`? -1, 1, o 0 si queda encima. */
  const ladoDe = (t, h, aire) => (t[1] <= h - aire + 1e-9 ? -1 : t[0] >= h + aire - 1e-9 ? 1 : 0);

  // ── Dónde se parte una pieza ──
  /** Los cuerpos de la receta con su caja, y el centro del conjunto. */
  function escena(receta) {
    const cs = C().de(receta).filter((c) => c.cnc || c.clase === "extra");
    const cajas = cs.map((c) => C().caja(c));
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const c of cajas) for (let d = 0; d < 3; d++) { if (c.min[d] < min[d]) min[d] = c.min[d]; if (c.max[d] > max[d]) max[d] = c.max[d]; }
    return { cs, cajas, centro: min.map((v, d) => (v + max[d]) / 2) };
  }
  /** ¿Ese punto del espacio cae dentro de un cuerpo que no es `yo`? */
  function ocupado(es, yo, q) {
    for (let j = 0; j < es.cs.length; j++) {
      const b = es.cs[j];
      if (b === yo) continue;
      const mn = es.cajas[j].min, mx = es.cajas[j].max;
      if (q[0] < mn[0] || q[0] > mx[0] || q[1] < mn[1] || q[1] > mx[1] || q[2] < mn[2] || q[2] > mx[2]) continue;
      if (C().contiene(b, q, 0)) return true;
    }
    return false;
  }
  /** Hacia qué cara va la cubrejunta en esa copia: 1 es la cara de arriba del dibujo (z = grueso), -1 la de abajo (z = 0). */
  function caraDe(es, c, m, cara) {
    const medio = C().aGlobal(c.pos, c.rot)([m.caja.x + m.caja.ancho / 2, m.caja.y + m.caja.alto / 2], c.grueso / 2);
    const n = C().direccion([0, 0, 1], c.rot);
    const s = (es.centro[0] - medio[0]) * n[0] + (es.centro[1] - medio[1]) * n[1] + (es.centro[2] - medio[2]) * n[2];
    const dentro = s >= 0 ? 1 : -1;
    return cara === "fuera" ? -dentro : dentro;
  }
  /**
   * Dónde partir la pieza `p` de `receta`: {ok: true, eje, h, corte, cubre: {v: [a, b], huecos}, caras, cara, ...} o
   * {ok: false, problema}. No cambia nada.
   */
  function buscar(receta, p) {
    const m = medida(p), lim = Em.limites();
    const eje = m.eje, u0 = eje ? m.caja.y : m.caja.x, u1 = u0 + m.largo, max = Em.parteMax(m.ancho, lim);
    const valores = { pieza: p.id, a: corto(m.caja.ancho), b: corto(m.caja.alto) };
    const no = (problema) => ({ ok: false, problema });
    const fr = Em.franja(receta, p);
    const sinLugar = () => no(malo("{pieza}: mide {a} × {b} mm y no cabe entera en la superficie de corte. La app no encontró dónde partirla en dos: entre {eje} = {d} y {eje} = {h} mm de su dibujo necesita {f} mm seguidos con los lados rectos, sin encajes, calados ni componentes, y una cara libre para la cubrejunta",
      { ...valores, eje: fr.eje, d: corto(fr.d), h: corto(fr.h), f: fr.f }));
    const grueso = G().materialDe(receta, p).grueso;
    if (!(grueso >= Em.GRUESO[0] && grueso <= Em.GRUESO[1])) {
      return no(malo("{pieza}: mide {a} × {b} mm y no cabe entera, y con {g} mm de grueso la app no la parte en dos: la cubrejunta se atornilla en material de {g0} a {g1} mm",
        { ...valores, g: corto(grueso), g0: Em.GRUESO[0], g1: Em.GRUESO[1] }));
    }
    const ops = Array.isArray(p.operaciones) ? p.operaciones : [];
    const contorno = ops.find((o) => o && o.tipo === "contorno" && (o.lado || "fuera") === "fuera") || ops.find((o) => o && o.tipo === "contorno");
    if (!contorno || ops.some((o) => !o || !["contorno", "cajera", "ranura", "taladro", "avellanado"].includes(o.tipo))) {
      return no(malo("{pieza}: mide {a} × {b} mm y no cabe entera, y la app no la parte en dos: lleva una operación que no sabe repartir entre dos partes", valores));
    }
    const segs = tramos(p.contorno);
    if (!segs) return sinLugar();
    const es = escena(receta), copias = es.cs.filter((c) => c.id === p.id && c.cnc);
    if (!copias.length) return sinLugar();
    const en = G().dentroDe(m.pts);
    const huecos = (Array.isArray(p.huecos) ? p.huecos : []).map((h, i) => {
      const pts = G().leerContorno(h);
      return { i, cmds: h, pts, caja: G().caja(pts), u: tramoU(pts, eje), en: G().dentroDe(pts) };
    });
    // Lo que no puede quedar en la franja de la cubrejunta: los adornos y los componentes comprados.
    const fijos = [];
    for (const a of Array.isArray(p.adornos) ? p.adornos : []) {
      if (!a) continue;
      if (a.motivo === "libre") fijos.push(tramoU(G().leerContorno(a.contorno), eje));
      else fijos.push([(eje ? a.y : a.x) - a.tamano / 2, (eje ? a.y : a.x) + a.tamano / 2]);
    }
    for (const c of Array.isArray(p.componentes) ? p.componentes : []) {
      if (c) fijos.push([(eje ? c.y : c.x) - RECORTE, (eje ? c.y : c.x) + RECORTE]);
    }
    // Un calco puede ir girado: se cuenta el círculo que envuelve su caja.
    for (const c of Array.isArray(p.calcos) ? p.calcos : []) {
      if (c) fijos.push([(eje ? c.y : c.x) - c.tamano * 0.71, (eje ? c.y : c.x) + c.tamano * 0.71]);
    }
    const rutas = [];
    for (const o of ops) {
      if (Array.isArray(o.ruta)) rutas.push({ u: tramoU(o.ruta, eje) });
      for (const q of Array.isArray(o.puntos) ? o.puntos : []) rutas.push({ u: [q[eje], q[eje]] });
    }
    const punto = (u, v) => (eje ? [v, u] : [u, v]);
    const medio = Math.round((u0 + u1) / 2);
    // Los lugares de la junta, del más cercano a la mitad al más lejano, y solo donde las dos partes caben.
    const lugares = [];
    for (let k = 0; k * Em.PASO <= m.largo; k++) {
      for (const h of k ? [medio + k * Em.PASO, medio - k * Em.PASO] : [medio]) {
        if (h - u0 <= max + 1e-6 && u1 - h <= max + 1e-6 && h - u0 > Em.TAPA && u1 - h > Em.TAPA) lugares.push(h);
      }
    }
    // Lo que no depende de la cara: por dónde se puede cortar.
    const cortes = [];
    for (const h of lugares) {
      const corte = cortar(segs, eje, h);
      if (!corte || corte.v[1] - corte.v[0] < Em.ANCHO_MIN + 2 * Em.ORILLA) continue;
      if (huecos.some((x) => !ladoDe(x.u, h, Em.LEJOS)) || rutas.some((x) => !ladoDe(x.u, h, Em.LEJOS))) continue;
      if (fijos.some((t) => !ladoDe(t, h, Em.TAPA + Em.LEJOS))) continue;
      cortes.push({ h, corte });
    }
    for (const cara of Em.CARAS[receta.categoria] || ["dentro"]) {
      const caras = copias.map((c) => caraDe(es, c, m, cara));
      const alto = (i) => (caras[i] > 0 ? copias[i].grueso * 1.5 : -copias[i].grueso * 0.5);   // el medio de la cubrejunta
      for (const { h, corte } of cortes) {
        const largoJunta = corte.v[1] - corte.v[0];
        // Los huecos que caen en la franja: ¿pasa algo por ahí hasta la cubrejunta, es una abertura, o es una caja llena?
        const enFranja = huecos.filter((x) => x.u[1] > h - Em.TAPA - Em.BORDE && x.u[0] < h + Em.TAPA + Em.BORDE);
        const copiar = new Map();
        for (const x of enFranja) {
          const qs = [];
          for (const fx of [0.5, 0.25, 0.75]) for (const fy of [0.5, 0.25, 0.75]) {
            const q = [x.caja.x + x.caja.ancho * fx, x.caja.y + x.caja.alto * fy];
            if (x.en(q)) qs.push(q);
          }
          let pasa = false, lleno = false;
          copias.forEach((c, i) => {
            const g = C().aGlobal(c.pos, c.rot);
            for (const q of qs) {
              if (ocupado(es, c, g(q, alto(i)))) pasa = true;
              if (ocupado(es, c, g(q, c.grueso / 2))) lleno = true;
            }
          });
          copiar.set(x, pasa || !lleno);
        }
        // Las columnas libres a lo largo de la junta: dentro de la pieza, lejos de su canto y sin otra pieza en ese lugar.
        const libre = (v) => {
          for (let u = h - Em.TAPA; u <= h + Em.TAPA + 1e-9; u += 10) {
            const q = punto(u, v);
            if (!en(q) || !en(punto(u, v - Em.ORILLA + 0.5)) || !en(punto(u, v + Em.ORILLA - 0.5))) return false;
            if (enFranja.some((x) => copiar.get(x) && x.en(q))) continue;
            for (let i = 0; i < copias.length; i++) {
              if (ocupado(es, copias[i], C().aGlobal(copias[i].pos, copias[i].rot)(q, alto(i)))) return false;
            }
          }
          return true;
        };
        let mejor = null, desde = null, ultimo = null;
        const cerrar = () => { if (desde !== null && (!mejor || ultimo - desde > mejor[1] - mejor[0])) mejor = [desde, ultimo]; desde = null; };
        for (let v = corte.v[0] + Em.ORILLA; v <= corte.v[1] - Em.ORILLA + 1e-9; v += Em.GRANO) {
          if (libre(v)) { if (desde === null) desde = v; ultimo = v; } else cerrar();
        }
        cerrar();
        if (!mejor || mejor[1] - mejor[0] < Math.max(Em.ANCHO_MIN, Em.CUBRE * largoJunta) - 1e-6) continue;
        const va = red(mejor[0]), vb = red(mejor[1]);
        // Un agujero que se copia cae entero en la cubrejunta, lejos de su canto, o queda entero fuera de ella.
        const suyos = [];
        let malPuesto = false;
        for (const x of enFranja) {
          if (!copiar.get(x)) continue;
          const v = tramoU(x.pts, 1 - eje);
          const fuera = x.u[1] <= h - Em.TAPA || x.u[0] >= h + Em.TAPA || v[1] <= va || v[0] >= vb;
          const entero = x.u[0] >= h - Em.TAPA + Em.BORDE && x.u[1] <= h + Em.TAPA - Em.BORDE && v[0] >= va + Em.BORDE && v[1] <= vb - Em.BORDE;
          if (entero) suyos.push(x); else if (!fuera) malPuesto = true;
        }
        if (malPuesto) continue;
        return { ok: true, eje, h, corte, m, grueso, contorno, huecos, caras, cara, cubre: { v: [va, vb], huecos: suyos } };
      }
    }
    return sinLugar();
  }

  // ── Partir ──
  /** Un id que no existe todavía en la receta. */
  function unico(r, base) {
    const hay = new Set([...(r.piezas || []), ...(r.extras || [])].map((x) => x && x.id));
    let id = base.slice(0, 60), n = 2;
    while (hay.has(id)) id = `${base.slice(0, 56)}-${n++}`;
    return id;
  }
  /** La receta con la pieza `p` partida como dice `x` (lo que devolvió `buscar`). */
  function aplicar(r, p, x) {
    const { eje, h, corte, grueso } = x;
    const base = p.id.slice(0, 44);
    const ida = unico(r, `${base}-parte-1`);
    const idb = unico({ piezas: [...r.piezas, { id: ida }], extras: r.extras }, `${base}-parte-2`);
    const idc = unico({ piezas: [...r.piezas, { id: ida }, { id: idb }], extras: r.extras }, `${base}-cubrejunta`);
    const dx = eje ? 0 : -h, dy = eje ? -h : 0;                      // la segunda parte parte de cero en el eje
    const propio = {};
    for (const k of ["cantidad", "material"]) if (k in p) propio[k] = clon(p[k]);
    const partes = [{ id: ida, ...propio, contorno: corte.bajo.map((c) => c.slice()) }, { id: idb, ...propio, contorno: mover(corte.alto, dx, dy) }];
    const de = (lado) => partes[lado < 0 ? 0 : 1];
    const corrido = (lado, q) => (lado < 0 ? [q[0], q[1]] : [red(q[0] + dx), red(q[1] + dy)]);
    for (const hu of x.huecos) {
      const t = de(ladoDe(hu.u, h, Em.LEJOS));
      (t.huecos || (t.huecos = [])).push(t === partes[0] ? clon(hu.cmds) : mover(hu.cmds, dx, dy));
    }
    for (const t of partes) t.operaciones = [];
    for (const o of p.operaciones) {
      if (o.tipo === "contorno") { for (const t of partes) t.operaciones.push(clon(o)); continue; }
      if (Array.isArray(o.ruta)) {
        const lado = ladoDe(tramoU(o.ruta, eje), h, Em.LEJOS);
        de(lado).operaciones.push({ ...clon(o), ruta: o.ruta.map((q) => corrido(lado, q)) });
        continue;
      }
      for (const lado of [-1, 1]) {
        const qs = (o.puntos || []).filter((q) => (q[eje] < h ? -1 : 1) === lado);
        if (qs.length) de(lado).operaciones.push({ ...clon(o), puntos: qs.map((q) => corrido(lado, q)) });
      }
    }
    for (const a of Array.isArray(p.adornos) ? p.adornos : []) {
      const u = a.motivo === "libre" ? tramoU(G().leerContorno(a.contorno), eje) : [eje ? a.y : a.x, eje ? a.y : a.x];
      const lado = ladoDe(u, h, 0) || -1, t = de(lado), o = clon(a);
      if (lado > 0) { if (a.motivo === "libre") o.contorno = mover(a.contorno, dx, dy); else { o.x = red(a.x + dx); o.y = red(a.y + dy); } }
      (t.adornos || (t.adornos = [])).push(o);
    }
    for (const c of Array.isArray(p.componentes) ? p.componentes : []) {
      const lado = (eje ? c.y : c.x) < h ? -1 : 1, t = de(lado);
      (t.componentes || (t.componentes = [])).push(lado > 0 ? { ...c, x: red(c.x + dx), y: red(c.y + dy) } : clon(c));
    }
    for (const c of Array.isArray(p.calcos) ? p.calcos : []) {
      const lado = (eje ? c.y : c.x) < h ? -1 : 1, t = de(lado);
      (t.calcos || (t.calcos = [])).push(lado > 0 ? { ...clon(c), x: red(c.x + dx), y: red(c.y + dy) } : clon(c));
    }
    // La cubrejunta: un rectángulo que parte de cero, con los agujeros que le tocan.
    const [va, vb] = x.cubre.v, ancho = red(vb - va), largo = 2 * Em.TAPA;
    const ox = eje ? va : h - Em.TAPA, oy = eje ? h - Em.TAPA : va;
    const cubre = { id: idc, ...propio, contorno: eje ? C().rect(ancho, largo) : C().rect(largo, ancho),
      operaciones: [{ ...clon(x.contorno), lado: "fuera" }] };
    if (x.cubre.huecos.length) cubre.huecos = x.cubre.huecos.map((hu) => mover(hu.cmds, -ox, -oy));
    const piezas = [];
    for (const q of r.piezas) { if (q.id === p.id) piezas.push(...partes, cubre); else piezas.push(q); }
    // El ensamble: cada copia de la pieza pasa a ser sus dos partes y su cubrejunta, en el mismo lugar.
    const ensamble = [];
    let k = 0;
    for (const e of r.ensamble) {
      if (!e || e.pieza !== p.id) { ensamble.push(e); continue; }
      const g = C().aGlobal(e.pos, e.rot || [0, 0, 0]), cara = x.caras[Math.min(k++, x.caras.length - 1)];
      const n = C().direccion([0, 0, 1], e.rot || [0, 0, 0]), ex = e.explota || [0, 0, 0];
      const resto = { copia: e.copia || 0, rot: (e.rot || [0, 0, 0]).slice() };
      ensamble.push({ pieza: ida, ...resto, pos: e.pos.slice(), explota: ex.slice() });
      ensamble.push({ pieza: idb, ...resto, pos: g([-dx, -dy], 0).map(red), explota: ex.slice() });
      ensamble.push({ pieza: idc, ...resto, pos: g([ox, oy], cara > 0 ? grueso : -grueso).map(red),
        explota: ex.map((v, d) => red(v + n[d] * cara * 80)) });
    }
    const armado = (Array.isArray(r.armado) ? r.armado : []).map((a) => (a && Array.isArray(a.piezas) && a.piezas.includes(p.id)
      ? { ...a, piezas: a.piezas.flatMap((id) => (id === p.id ? [ida, idb] : [id])) } : a));
    const empalmes = [...(Array.isArray(r.empalmes) ? r.empalmes : []), { pieza: p.id, partes: [ida, idb], cubrejunta: idc, eje: eje ? "y" : "x", en: h, cara: x.cara }];
    return { ...r, piezas, ensamble, ...(Array.isArray(r.armado) ? { armado } : {}), empalmes };
  }

  /**
   * Parte cada pieza larga de la receta: {receta, empalmes: cuántas partió, faltan: [problemas]}. Todas o ninguna: con
   * algo en `faltan`, la receta que vuelve es la misma que entró. Una receta sin piezas largas vuelve igual.
   */
  Em.partir = function (receta) {
    const ids = Em.largas(receta);
    if (!ids.length) return { receta, empalmes: 0, faltan: [] };
    if ((Array.isArray(receta.empalmes) ? receta.empalmes.length : 0) + ids.length > Em.MAX) {
      return { receta, empalmes: 0, faltan: [malo("el diseño lleva más de {n} piezas largas: la app parte hasta {n}", { n: Em.MAX })] };
    }
    let r = clon(receta);
    const faltan = [];
    for (const id of ids) {
      const p = r.piezas.find((q) => q.id === id), x = buscar(r, p);
      if (x.ok) r = aplicar(r, p, x); else faltan.push(x.problema);
    }
    if (faltan.length) return { receta, empalmes: 0, faltan };
    // La última palabra: ninguna cubrejunta ocupa el lugar de otra pieza, medido con la cuenta de siempre.
    const suyas = new Map(r.empalmes.map((m) => [m.cubrejunta, m.pieza]));
    const pisa = A().sePisan(r).find((par) => suyas.has(par.a) || suyas.has(par.b));
    if (pisa) {
      const c = suyas.has(pisa.a) ? pisa.a : pisa.b;
      return { receta, empalmes: 0, faltan: [malo("{pieza}: no cabe entera, y la app no la parte en dos: su cubrejunta ocuparía el lugar de «{otra}»", { pieza: suyas.get(c), otra: c === pisa.a ? pisa.b : pisa.a })] };
    }
    return { receta: Em.pasos(r), empalmes: ids.length, faltan: [] };
  };

  /**
   * La receta `ahora` con los empalmes de `antes` que la IA dejó de nombrar y cuyas tres piezas siguen ahí. Una corrección
   * devuelve la receta entera, y el campo «empalmes» se le puede caer: sin él, la lista de compra pierde los tornillos y la
   * ficha deja de decir que el empalme está sin probar. Si las piezas ya no calzan, lo dice Em.revisar.
   */
  Em.conservar = function (antes, ahora) {
    const viejos = antes && Array.isArray(antes.empalmes) ? antes.empalmes : [];
    if (!viejos.length || !ahora || !Array.isArray(ahora.piezas) || !Em.TIPOS.includes(ahora.categoria)) return ahora;
    const ids = new Set(ahora.piezas.map((p) => p && p.id));
    const hay = Array.isArray(ahora.empalmes) ? ahora.empalmes.filter(Boolean) : [];
    const usadas = new Set(hay.flatMap((m) => [...(Array.isArray(m.partes) ? m.partes : []), m.cubrejunta]));
    const vuelven = [];
    for (const m of viejos) {
      const suyas = m && Array.isArray(m.partes) ? [...m.partes, m.cubrejunta] : null;
      if (!suyas || ids.has(m.pieza) || !suyas.every((id) => ids.has(id) && !usadas.has(id))) continue;
      for (const id of suyas) usadas.add(id);
      vuelven.push(clon(m));
    }
    return vuelven.length && hay.length + vuelven.length <= Em.MAX ? { ...ahora, empalmes: [...hay, ...vuelven] } : ahora;
  };

  // ── El armado ──
  /** Lo que hay que saber de cada empalme de la receta: [{pieza, partes, cubrejunta, cantidad, tornillos, cara}]. */
  Em.de = function (receta) {
    const piezas = new Map((receta && Array.isArray(receta.piezas) ? receta.piezas : []).map((p) => [p && p.id, p]));
    const ls = [];
    for (const m of receta && Array.isArray(receta.empalmes) ? receta.empalmes : []) {
      const c = m && piezas.get(m.cubrejunta), a = m && Array.isArray(m.partes) ? piezas.get(m.partes[0]) : null;
      if (!c || !a) continue;
      const caja = G().caja(G().leerContorno(c.contorno)), grueso = G().materialDe(receta, a).grueso || 15;
      const ancho = m.eje === "y" ? caja.ancho : caja.alto;
      ls.push({ pieza: m.pieza, partes: m.partes.slice(), cubrejunta: m.cubrejunta, cantidad: Math.max(1, a.cantidad || 1),
        tornillos: Em.tornillos(grueso, ancho), cara: m.cara === "fuera" ? "fuera" : "dentro" });
    }
    return ls;
  };
  //: Los dos pasos de un empalme. Cada texto cabe en los 300 caracteres de un paso (bin/receta_formato.py), con ids largos.
  const JUNTAR = {
    es: "Antes de armar, junta «{a}» y «{b}»: son una sola pieza, partida en dos porque entera no cabe en la máquina. Ponlas en una mesa plana, a tope y contra una regla.",
    en: "Before assembly, bring «{a}» and «{b}» together: they are one part, split in two because it does not fit the machine whole. Lay them on a flat table, butted together against a straightedge.",
  };
  const CUBRIR = {
    es: "Encola «{c}», céntrala sobre la junta por la cara de {cara} y atorníllala con {n} tornillos de {l} mm, {m} a cada lado. Deja secar la cola antes de seguir.",
    en: "Glue «{c}», centre it over the joint on the {cara} face and screw it down with {n} screws of {l} mm, {m} on each side. Let the glue dry before going on.",
  };
  const COPIAS = { es: " Son {k} iguales: haz lo mismo con cada una.", en: " There are {k} of these: do the same with each one." };
  const CARAS = { es: { dentro: "adentro", fuera: "afuera" }, en: { dentro: "inside", fuera: "outside" } };
  const llenar = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => (k in v ? v[k] : `{${k}}`));
  /**
   * La receta con los dos pasos de cada empalme al principio del armado, si faltan: juntar las dos partes y poner la
   * cubrejunta. Un empalme cuya cubrejunta ya nombra algún paso no se toca. Los pasos quedan numerados 1, 2, 3…
   * Una receta que todavía no trae armado vuelve igual: sus pasos llegan en la última etapa, y ahí se ponen estos.
   */
  Em.pasos = function (receta) {
    const es = Em.de(receta);
    const armado = receta && Array.isArray(receta.armado) ? receta.armado : [];
    if (!es.length || !armado.length) return receta;
    const nombradas = new Set(armado.flatMap((a) => (a && Array.isArray(a.piezas) ? a.piezas : [])));
    const nuevos = [];
    for (const x of es) {
      if (nombradas.has(x.cubrejunta)) continue;
      const juntar = {}, cubrir = {};
      for (const idioma of ["es", "en"]) {
        const v = { a: x.partes[0], b: x.partes[1], c: x.cubrejunta, cara: CARAS[idioma][x.cara], n: x.tornillos.n, l: x.tornillos.largo, m: x.tornillos.porLado, k: x.cantidad };
        juntar[idioma] = llenar(JUNTAR[idioma], v);
        cubrir[idioma] = llenar(CUBRIR[idioma], v) + (x.cantidad > 1 ? llenar(COPIAS[idioma], v) : "");
      }
      nuevos.push({ paso: 0, texto: juntar, piezas: x.partes.slice() }, { paso: 0, texto: cubrir, piezas: [x.cubrejunta] });
    }
    if (!nuevos.length) return receta;
    return { ...receta, armado: [...nuevos, ...armado].map((a, i) => ({ ...a, paso: i + 1 })) };
  };
  /** Lo que hay que comprar para los empalmes: [{largo, diametro, n}] por largo de tornillo, y si llevan cola. */
  Em.herrajes = function (receta) {
    const por = new Map();
    for (const x of Em.de(receta)) por.set(x.tornillos.largo, (por.get(x.tornillos.largo) || 0) + x.tornillos.n * x.cantidad);
    return [...por].map(([largo, n]) => ({ largo, diametro: Em.TORNILLO, n }));
  };

  // ── La revisión ──
  /**
   * Lo que le falta a la receta en sus piezas largas: las que siguen enteras, y los empalmes que no calzan. Cada problema
   * es {frase, valores, gravedad}. Nunca lanza. De las piezas enteras dice lo mismo que haría Em.partir: si no hay cómo
   * partirlas, el porqué; si hay, que falta partirlas (clave «sin-partir»). `prueba` es lo que devolvió Em.partir para esta
   * misma receta, si quien llama ya lo tiene: así no se calcula dos veces.
   */
  Em.revisar = function (receta, prueba) {
    const e = [];
    try {
      if (!receta || typeof receta !== "object" || !Array.isArray(receta.piezas)) return e;
      const enteras = Em.largas(receta);
      if (enteras.length) {
        const x = prueba || Em.partir(receta);
        if (x.faltan.length) e.push(...x.faltan);
        else {
          for (const id of enteras) {
            const m = medida(receta.piezas.find((q) => q.id === id));
            e.push(malo("{pieza}: mide {a} × {b} mm y va entera: falta partirla en dos, con su cubrejunta. Eso lo hace la app cuando el diseño ya tiene sus encajes",
              { pieza: id, a: corto(m.caja.ancho), b: corto(m.caja.alto) }, "sin-partir"));
          }
        }
      }
      const ems = Array.isArray(receta.empalmes) ? receta.empalmes : [];
      if (!ems.length) return e;
      if (!Em.TIPOS.includes(receta.categoria)) {
        e.push(malo("«{pieza}» va empalmada, y este tipo de objeto no lleva piezas partidas: la app no calcula un tablero con una junta", { pieza: String(ems[0] && ems[0].pieza) }));
        return e;
      }
      const piezas = new Map(receta.piezas.map((p) => [p && p.id, p]));
      const ens = Array.isArray(receta.ensamble) ? receta.ensamble : [];
      for (const m of ems) {
        const nombre = String(m && m.pieza);
        const pa = m && Array.isArray(m.partes) ? piezas.get(m.partes[0]) : null, pb = pa ? piezas.get(m.partes[1]) : null, pc = pa ? piezas.get(m.cubrejunta) : null;
        if (!pa || !pb || !pc) { e.push(malo("el empalme de «{pieza}» nombra una pieza que no existe", { pieza: nombre })); continue; }
        const eje = m.eje === "y" ? 1 : 0, h = Number(m.en);
        const ga = G().materialDe(receta, pa).grueso, gc = G().materialDe(receta, pc).grueso;
        const A1 = G().leerContorno(pa.contorno), B1 = G().leerContorno(pb.contorno), C1 = G().leerContorno(pc.contorno);
        const copias = ens.filter((x) => x && x.pieza === pa.id);
        if (!copias.length) { e.push(malo("al empalme de «{pieza}» le falta una copia de sus partes o de su cubrejunta", { pieza: nombre })); continue; }
        for (const ea of copias) {
          const eb = ens.find((x) => x && x.pieza === pb.id && (x.copia || 0) === (ea.copia || 0));
          const ec = ens.find((x) => x && x.pieza === pc.id && (x.copia || 0) === (ea.copia || 0));
          if (!eb || !ec) { e.push(malo("al empalme de «{pieza}» le falta una copia de sus partes o de su cubrejunta", { pieza: nombre })); break; }
          // Todo se mira en el dibujo de la primera parte: ahí la junta es la recta u = h.
          const aLaA = (pts, x, z) => { const g = C().aGlobal(x.pos, x.rot || [0, 0, 0]); return pts.map((q) => C().puntoLocal(g(q, z), ea.pos, ea.rot || [0, 0, 0])); };
          const enJunta = (pts) => tramoU(pts.filter((q) => Math.abs(q[eje] - h) <= Em.CALZA), 1 - eje);
          const B = aLaA(B1, eb, 0), ja = enJunta(A1), jb = enJunta(B);
          const plano = B.every((q) => Math.abs(q[2]) <= Em.CALZA);
          const calza = plano && Math.abs(tramoU(A1, eje)[1] - h) <= Em.CALZA && Math.abs(tramoU(B, eje)[0] - h) <= Em.CALZA
            && Number.isFinite(ja[0]) && Math.abs(ja[0] - jb[0]) <= Em.CALZA && Math.abs(ja[1] - jb[1]) <= Em.CALZA;
          if (!calza) { e.push(malo("las dos partes de «{pieza}» no calzan en su junta: no las muevas ni cambies su canto recto", { pieza: nombre })); break; }
          const Cs = [...aLaA(C1, ec, 0), ...aLaA(C1, ec, gc)], z = tramoU(Cs, 2), u = tramoU(Cs, eje), v = tramoU(Cs, 1 - eje);
          const apoyada = (Math.abs(z[0] - ga) <= Em.CALZA) || (Math.abs(z[1]) <= Em.CALZA);
          if (!apoyada) { e.push(malo("la cubrejunta de «{pieza}» no está apoyada en la cara de sus dos partes", { pieza: nombre })); break; }
          const tapa = Math.min(v[1], ja[1]) - Math.max(v[0], ja[0]);
          if (u[0] > h - Em.TAPA + Em.CALZA || u[1] < h + Em.TAPA - Em.CALZA || tapa < Math.max(Em.ANCHO_MIN, Em.CUBRE * (ja[1] - ja[0])) - Em.CALZA) {
            e.push(malo("la cubrejunta de «{pieza}» no tapa {t} mm a cada lado de la junta, o es más angosta de lo que pide esa junta", { pieza: nombre, t: Em.TAPA }));
            break;
          }
        }
        if (!(ga >= Em.GRUESO[0] && ga <= Em.GRUESO[1])) e.push(malo("el empalme de «{pieza}» va en material de {g} mm, y la cubrejunta se atornilla en material de {g0} a {g1} mm", { pieza: nombre, g: corto(ga), g0: Em.GRUESO[0], g1: Em.GRUESO[1] }));
      }
    } catch (ex) {
      e.push(malo("no pude revisar los empalmes: {detalle}", { detalle: (ex && ex.message) || "error" }));
    }
    return e;
  };

  Em._cortar = (cmds, eje, h) => { const s = tramos(cmds); return s ? cortar(s, eje, h) : null; };   // para las pruebas
  globalThis.TallaEmpalmes = Em;
  if (typeof module !== "undefined" && module.exports) module.exports = Em;
})();
