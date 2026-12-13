/**
 * encajes — los encajes de un diseño, puestos por la app y no por la IA. Sin librerías.
 *
 * Es la etapa 3 de un diseño nuevo (ui/motor/etapas.js). Las piezas ya tienen su forma y su lugar, y lo que falta es
 * geometría con una sola respuesta: dónde se apoya el canto de una pieza en la cara de otra, cuántas espigas caben ahí y
 * dónde cae cada caja con la rotación de la otra pieza. Medido el 8-dic-2026: es lo que más le cuesta a la IA. En 4 de 5
 * diseños pedidos enteros quedaban cajas sin espiga, y era donde se iban los minutos. Aquí son cuentas.
 *
 * Qué sabe poner:
 *
 *   · En T: una espiga que atraviesa la otra pieza, y su caja. Sirve cuando el canto RECTO de una pieza se apoya en la cara
 *     de otra y las dos quedan en ángulo recto (un lateral bajo un asiento, un faldón contra un lateral, una lámina en
 *     estrella sobre su base). La espiga sale del canto, mide lo que el grueso de la otra pieza y la atraviesa; la caja es un
 *     hueco de la otra pieza con su cajera y alivio de hueso de perro, que es lo que pide `ui/motor/fresas.js`.
 *
 *   · Una caja para dos: dos espigas que llegan al mismo lugar de una pieza, una por cada cara (la pata del medio de un banco
 *     de tres patas, con los faldones partidos en ella). Cada espiga mide medio grueso y las dos se juntan al medio de la
 *     caja. Es la única respuesta que se puede defender, porque las copias de una pieza tienen una sola forma: si un faldón
 *     lleva la espiga de medio largo en el canto que llega a la pata del medio, todos los faldones la llevan así en ese canto,
 *     también el que llega a una pata de la punta. Por eso en las patas de las puntas la caja queda llena hasta la mitad, y
 *     por fuera se ve un rebaje de medio grueso. Una espiga entera en las puntas y media en el medio pediría dos faldones
 *     distintos, y eso lo decide quien diseña, no esta cuenta. Medio y medio, y no otro reparto, porque los dos cantos del
 *     faldón valen lo mismo.
 *
 *   · Un cruce: dos piezas en escuadra que se atraviesan (las aletas y los aros de una lámpara, una rejilla de divisiones).
 *     Cada una lleva una media ranura, desde lados opuestos: el ancho es el grueso más En.HOLGURA y el fondo llega a la
 *     mitad del cruce. Si una pieza sigue más allá de la orilla de la otra (la aleta que sobresale del aro), su ranura sigue
 *     hasta su propia orilla, porque una ranura cerrada no se arma. Hacia qué lado abre cada ranura sale de tres reglas, en
 *     orden:
 *       1. Una pieza cuyos cruces van todos en la misma dirección entra deslizando: todas sus ranuras abren hacia el mismo
 *          lado. La que se cruza en dos direcciones (un aro con aletas alrededor) queda quieta, y las otras entran en ella.
 *       2. De las dos maneras que quedan, la que corta menos más allá del cruce. Con más de En.SOBRA del cruce ya no es una
 *          media ranura, es partir la pieza (un palo que cruza un asiento por el medio): esa manera no cuenta.
 *       3. Si las dos cortan lo mismo, son la misma unión dada vuelta: la primera pieza de la receta que entra deslizando
 *          abre su ranura hacia +y de su propio dibujo (si el cruce va de lado, hacia +x). Así, las copias giradas de una
 *          pieza eligen todas lo mismo.
 *     El fondo de una ranura es un rincón vivo: el contorno (o el hueco) donde se abre lleva alivio de hueso de perro.
 *
 * Qué NO sabe, y entonces devuelve `faltan` y la etapa va a la IA, entera: piezas que se cruzan en ángulo, o dos veces, o
 * lejos de sus orillas; dos piezas que se cruzan y se cruzan también con otras en más de una dirección; un canto que se
 * apoya justo en la orilla de la otra (una esquina de caja: ahí no cabe una caja cerrada); piezas que se tocan en ángulo;
 * una cola de milano; y copias de una pieza que no reciben lo mismo. Las uniones con cola, clavo, tornillo o tarugo no
 * llevan encajes cortados: la etapa no tiene nada que hacer.
 *
 * Cuando lo que falta es una decisión y no una cuenta, devuelve además `casos`: cada uno con las maneras que la app sabe
 * dibujar (En.CASOS). La IA elige una de cada caso (bin/receta_etapas.py: pedido_decisiones) y `En.poner(receta, decisiones)`
 * dibuja con el mismo código de siempre. Ningún contorno viene de la IA por ese camino. Los casos:
 *
 *   · «cruce»: dos piezas que se cruzan en más de un lugar. Las maneras: «ranura», una media ranura en uno de los tramos,
 *     si con ella las dos piezas dejan de pisarse; o «muesca», cuando una pieza entra de canto sobre la otra (una cruceta
 *     que baja sobre un aro y lo cruza por sus dos lados): la que entra lleva una muesca por tramo, abierta hacia su orilla
 *     de arriba o de abajo, y la otra una ranura por tramo, desde su orilla de afuera o desde la de adentro.
 *   · «apoyo»: un canto que se apoya en otra pieza y no deja lugar para una espiga de las de siempre. Las maneras:
 *     «sin-encaje», ese apoyo solo toca; o «espiga-corta», una espiga más corta y más cerca de las puntas.
 *   · «copias»: las copias de una pieza no reciben las mismas ranuras. La manera: «separar», cada grupo de copias iguales
 *     pasa a ser una pieza distinta.
 *
 * Lo demás (un cruce en ángulo, ranuras que se pisan, una cola de milano) no tiene casos: va a la IA con las piezas enteras.
 *
 * Lo que pone se revisa después con los mismos motores de siempre (armable.js, fresas.js, corte.js): este archivo propone,
 * no se da por bueno a sí mismo. Lo único que revisa aquí es que dos piezas que se cruzaban ya no se pisen.
 *
 * Expone globalThis.TallaEncajes. En Node: geometria.js, cuerpos.js y armable.js primero.
 */
(function () {
  "use strict";
  const G = () => globalThis.TallaGeo;
  const A = () => globalThis.TallaArmable;
  const Fr = () => globalThis.TallaFresas;          // solo con varios materiales: la fresa de una caja entre dos
  const En = {};

  //: Las uniones sin encajes cortados: se arman con cola, clavos, tornillos o tarugos.
  En.SIN_ENCAJE = ["pegado", "clavo", "tornillo", "tarugo"];
  //: Las uniones cuyos encajes pone la app: espiga que atraviesa y su caja, y la media ranura de un cruce. La cola de milano
  //: va a la IA.
  En.CON_ESPIGA = ["caja-y-espiga", "encaje-a-presion", "ranura-y-lengueta", "cuna"];
  //: El largo de una espiga a lo largo del canto, en mm: ni tan corta que no sujete ni tan larga que debilite la otra pieza.
  En.ESPIGA = [20, 60];
  //: Una espiga por cada tantos mm de apoyo, y no más que esto por apoyo.
  En.CADA = 150;
  En.ESPIGAS_MAX = 4;
  //: Lo que se deja sin espiga en cada punta de un apoyo: el grueso del material, y nunca menos de 10 mm.
  En.PUNTA = 10;
  //: Cuánto puede separarse un canto de la cara de la otra pieza para contar como apoyo, en mm.
  En.TOCA = 0.05;
  //: Cuánto material queda, por lo menos, entre una caja y el borde o un hueco de su pieza: A.BORDE más 1 mm.
  En.LEJOS = 3;
  //: Cada cuánto se mide a lo largo de un canto, en mm.
  En.MUESTRA = 1;
  //: El ancho de una media ranura: el grueso del material más esto, en mm. Es 0, igual que una caja con su espiga: la ficha
  //: de «encaje a presión» pide medir la plancha con pie de metro, y una holgura que nadie midió en una máquina sería inventada.
  En.HOLGURA = 0;
  //: Lo más que una media ranura sigue más allá del cruce, en partes del largo del cruce. Las aletas de la lámpara que se
  //: midió el 9-dic-2026 sobresalen de sus aros 8 a 15 mm, en cruces de 37 a 50 mm (0,2 a 0,4).
  En.SOBRA = 0.5;
  //: Dos piezas se cruzan en escuadra si el coseno entre sus caras no pasa de esto.
  En.ESCUADRA = 1e-3;
  //: Cuánto pasa la boca de una ranura más allá de la orilla de su pieza, en mm: ahí no tiene que haber material.
  En.AFUERA = 1;
  //: El cruce más corto que cuenta, en mm: menos que esto es un roce.
  En.CRUCE_MIN = 0.5;
  //: Los cruces se miden con las curvas leídas así de fino, en mm: con la lectura de siempre (G.CUERDA) un aro redondo se
  //: separa hasta 0,05 mm del de verdad, y cada aleta de una lámpara lo cruzaba en un lugar un poco distinto.
  En.FINO = 0.002;
  //: Dos ranuras de copias de una misma pieza son la misma si ninguna esquina se separa más que esto, en mm.
  En.IGUAL = 0.05;
  //: Lo que se le puede preguntar a la IA cuando falta una decisión: cada tipo de caso con las maneras que la app sabe
  //: dibujar. Las mismas de CASOS en bin/receta_etapas.py (pruebas/test_app.py).
  En.CASOS = { cruce: ["ranura", "muesca"], apoyo: ["sin-encaje", "espiga-corta"], copias: ["separar"] };
  //: La respuesta que siempre se puede dar: ninguna manera sirve, y la etapa va a la IA con las piezas enteras.
  En.NINGUNA = "ninguna";
  //: Con más casos que estos, o más maneras por caso, no se pregunta: la etapa va entera a la IA.
  En.CASOS_MAX = 12;
  En.OPCIONES_MAX = 6;
  //: Una espiga corta, la que se ofrece cuando no cabe una de las de siempre: lo menos que mide a lo largo del canto y lo
  //: que se deja sin espiga en cada punta, en mm. Es criterio de taller, no una medición: 10 mm es más que la fresa más
  //: ancha que entra en la máquina (6,35) con su holgura, y 3 mm es lo que queda entre una caja y un borde (En.LEJOS).
  En.ESPIGA_CORTA = 10;
  En.PUNTA_CORTA = 3;
  //: Lo más hondo que entra una muesca en la pieza que la lleva, en partes del alto de la pieza en ese lugar.
  En.MUESCA = 0.5;

  const dot =(a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const copia = (x) => JSON.parse(JSON.stringify(x));
  const malo = (frase, valores) => ({ frase, valores: valores || {} });

  /** Una copia del ensamble con sus ejes: cómo pasar un punto de la pieza al mueble y de vuelta. */
  function colocar(e, pieza, md) {
    const rot = e.rot || [0, 0, 0], o = [0, 0, 0], P = A().puntoGlobal;
    const ej = [P([1, 0], 0, o, rot), P([0, 1], 0, o, rot), P([0, 0], 1, o, rot)];
    return {
      // `g` y `tipo`: el grueso y el material de la pieza. Con varios materiales, cada copia tiene los suyos.
      e, pieza, ej, g: md.grueso, tipo: md.tipo,
      mundo: (p, z) => P(p, z, e.pos, rot),
      local: (Q) => { const d = [Q[0] - e.pos[0], Q[1] - e.pos[1], Q[2] - e.pos[2]]; return [dot(d, ej[0]), dot(d, ej[1]), dot(d, ej[2])]; },
    };
  }

  /** Los tramos rectos de un contorno, con el índice del comando antes del cual se insertan las espigas. */
  function rectas(cmds) {
    const out = [];
    let cur = null, ini = null;
    (cmds || []).forEach((c, k) => {
      if (!Array.isArray(c)) return;
      if (c[0] === "M") { cur = [c[1], c[2]]; ini = cur; }
      else if (c[0] === "L") { if (cur) out.push({ k, a: cur, b: [c[1], c[2]] }); cur = [c[1], c[2]]; }
      else if (c[0] === "C") cur = [c[5], c[6]];
      else if (c[0] === "Q") cur = [c[3], c[4]];
      else if (c[0] === "A") cur = [c[6], c[7]];
      else if (c[0] === "Z" && cur && ini) out.push({ k, a: cur, b: ini });
    });
    return out.filter((s) => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) > 1);
  }

  /** La distancia de un punto al tramo i de un contorno. */
  function aTramo(q, pts, i) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)) : 0;
    return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
  }

  /**
   * Un contorno con sus tramos repartidos en celdas de CELDA mm, para preguntar «¿hay borde a menos de x?» mirando solo las
   * celdas vecinas. Una curva leída trae cientos de tramos, y el apoyo hace esa pregunta en cada milímetro del canto.
   */
  const CELDA = 8;
  function rejilla(pts) {
    const celdas = new Map(), c = (v) => Math.floor(v / CELDA);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      for (let x = c(Math.min(a[0], b[0])); x <= c(Math.max(a[0], b[0])); x++) {
        for (let y = c(Math.min(a[1], b[1])); y <= c(Math.max(a[1], b[1])); y++) {
          const k = x * 65536 + y;
          if (!celdas.has(k)) celdas.set(k, []);
          celdas.get(k).push(i);
        }
      }
    }
    return { pts, celdas };
  }

  /** ¿Hay borde del contorno a menos de `lim` mm de q? `lim` no pasa de CELDA: basta mirar la celda de q y sus vecinas. */
  function cerca(q, r, lim) {
    const x = Math.floor(q[0] / CELDA), y = Math.floor(q[1] / CELDA);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const t of r.celdas.get((x + i) * 65536 + y + j) || []) if (aTramo(q, r.pts, t) < lim) return true;
      }
    }
    return false;
  }

  /** El radio de una fresa que corta de lado, por su id («recta-6» → 3). Una que no se entiende cuenta 3. */
  function radio(fresa) {
    const m = /^(?:recta|espiral-arriba|espiral-abajo|compresion|o-flute)-(\d+(?:\.\d+)?)$/.exec(String(fresa || ""));
    return m ? Number(m[1]) / 2 : 3;
  }

  /** Dónde caben las espigas en un apoyo de largo [desde, hasta]: [[s0, s1]] a lo largo del canto, o [] si no cabe ninguna. */
  function espigas(desde, hasta, punta) {
    const usable = hasta - desde - 2 * punta;
    if (usable < En.ESPIGA[0]) return [];
    let n = Math.max(1, Math.min(En.ESPIGAS_MAX, Math.round(usable / En.CADA)));
    let w = n === 1 ? Math.min(En.ESPIGA[1], usable) : Math.min(En.ESPIGA[1], usable / (2 * n - 1));
    if (w < En.ESPIGA[0]) { n = 1; w = Math.min(En.ESPIGA[1], usable); }
    return Array.from({ length: n }, (_, i) => {
      const c = desde + punta + (usable * (i + 0.5)) / n;
      return [c - w / 2, c + w / 2];
    });
  }

  /** Una espiga corta en un apoyo de largo [desde, hasta], al medio: [[s0, s1]], o [] si ni esa cabe. */
  function espigaCorta(desde, hasta) {
    const usable = hasta - desde - 2 * En.PUNTA_CORTA;
    if (usable < En.ESPIGA_CORTA) return [];
    const w = Math.min(En.ESPIGA[1], usable), c = (desde + hasta) / 2;
    return [[c - w / 2, c + w / 2]];
  }

  /**
   * Los apoyos de un canto de la copia `a` en la cara de la copia `b`: null si no se tocan; si se tocan, {tramos} donde cabe
   * una caja de `b` (lejos de su borde y de sus huecos), medidos a lo largo del canto, y `cara`: 1 si el canto se apoya en
   * la cara de arriba de `b` (z = grueso), 0 si en la de abajo.
   */
  function apoyo(a, b, s, pb) {
    const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    const d = [(s.b[0] - s.a[0]) / L, (s.b[1] - s.a[1]) / L];
    const u = s.ccw ? [d[1], -d[0]] : [-d[1], d[0]];              // hacia afuera de la pieza
    const U = [0, 1, 2].map((i) => u[0] * a.ej[0][i] + u[1] * a.ej[1][i]);
    const nb = b.ej[2], hacia = dot(U, nb);
    if (Math.abs(hacia) < 1 - 1e-6) return null;                  // el canto no mira hacia la cara de la otra
    const medio = a.mundo([(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], a.g / 2);
    const z = b.local(medio)[2];
    if (Math.abs(z - (hacia < 0 ? b.g : 0)) > En.TOCA) return null; // no está apoyado en esa cara
    const p = (t) => [s.a[0] + d[0] * t, s.a[1] + d[1] * t];
    const en = (t, zz) => b.local(a.mundo(p(t), zz)).slice(0, 2);
    const lejos = (q) => G().dentro(q, pb.contorno) && !cerca(q, pb.rejilla, En.LEJOS)
      && pb.huecos.every((h, i) => !G().dentro(q, h) && !cerca(q, pb.rejillas[i], En.LEJOS));
    let toca = false;
    const tramos = [];
    let ini = null;
    const n = Math.max(2, Math.ceil(L / En.MUESTRA));
    for (let i = 0; i <= n; i++) {
      const t = (L * i) / n, q0 = en(t, 0), q1 = en(t, a.g), qm = [(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2];
      if (!toca && (G().dentro(qm, pb.contorno) || cerca(qm, pb.rejilla, 0.5))) toca = true;
      const sirve = lejos(q0) && lejos(q1) && lejos(qm);
      if (sirve && ini === null) ini = t;
      if ((!sirve || i === n) && ini !== null) { tramos.push([ini, sirve ? t : (L * (i - 1)) / n]); ini = null; }
    }
    return toca ? { tramos, d, u, L, cara: hacia < 0 ? 1 : 0 } : null;
  }

  /** Lo de cada pieza, una sola vez: su forma leída (con la cuerda de siempre, o con `cuerda`), sus huecos y sus cantos rectos. */
  function leerFormas(porId, cuerda) {
    const forma = new Map();
    for (const p of porId.values()) {
      const crudo = G().leerContorno(p.contorno, { antihorario: false, cuerda });
      const ccw = G().area(crudo) > 0, contorno = G().leerContorno(p.contorno, { cuerda });
      const huecos = (p.huecos || []).map((h) => G().leerContorno(h, { cuerda }));
      forma.set(p.id, { contorno, huecos, rejilla: rejilla(contorno), rejillas: huecos.map(rejilla),
        rectas: rectas(p.contorno).map((s) => ({ ...s, ccw })) });
    }
    return forma;
  }

  /* ---------- Abrir una ranura en un contorno ---------- */
  // Una ranura que se abre en una orilla curva (el canto de un aro) parte la curva donde entra y donde sale, y deja el resto
  // de los comandos como estaban: el contorno no se convierte en miles de tramos rectos.

  const lerp = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];

  /** Un lazo de la receta (un contorno o un hueco) como tramos, cada uno con su punto de partida. null si no es un lazo. */
  function trozos(cmds) {
    const out = [];
    let ini = null, cur = null, cerrado = false;
    for (const c of cmds || []) {
      if (!Array.isArray(c) || !c.length) continue;
      if (cerrado) return null;
      const k = c[0];
      if (k === "M") {
        if (ini) return null;
        ini = cur = [c[1], c[2]];
        continue;
      }
      if (k === "Z") { cerrado = true; continue; }
      if (!cur) return null;
      if (k === "L") out.push({ c: "L", p0: cur, p1: [c[1], c[2]] });
      else if (k === "C") out.push({ c: "C", p0: cur, c1: [c[1], c[2]], c2: [c[3], c[4]], p1: [c[5], c[6]] });
      else if (k === "Q") out.push({ c: "Q", p0: cur, c1: [c[1], c[2]], p1: [c[3], c[4]] });
      else if (k === "A") out.push({ c: "A", p0: cur, rx: c[1], ry: c[2], giro: c[3], grande: c[4], sentido: c[5], p1: [c[6], c[7]] });
      else return null;
      cur = out[out.length - 1].p1;
    }
    if (!ini || out.length < 2) return null;
    if (Math.hypot(cur[0] - ini[0], cur[1] - ini[1]) > 1e-9) out.push({ c: "L", p0: cur, p1: ini });
    return out;
  }

  /** El arco de un tramo «A», por su centro, con la misma cuenta que geometria.js (F.6.5 de SVG). null si es una recta. */
  function arcoDe(s) {
    let rx = Math.abs(s.rx), ry = Math.abs(s.ry);
    const [x0, y0] = s.p0, [x, y] = s.p1;
    if (rx < 1e-9 || ry < 1e-9 || (Math.abs(x - x0) < 1e-9 && Math.abs(y - y0) < 1e-9)) return null;
    const f = (s.giro * Math.PI) / 180, cf = Math.cos(f), sf = Math.sin(f);
    const dx = (x0 - x) / 2, dy = (y0 - y) / 2;
    const x1 = cf * dx + sf * dy, y1 = -sf * dx + cf * dy;
    const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
    const crece = lam > 1;
    if (crece) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
    const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
    const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
    let k = den > 1e-9 ? Math.sqrt(Math.max(0, num / den)) : 0;
    if (!!s.grande === !!s.sentido) k = -k;
    const cx1 = (k * rx * y1) / ry, cy1 = (-k * ry * x1) / rx;
    const cx = cf * cx1 - sf * cy1 + (x0 + x) / 2, cy = sf * cx1 + cf * cy1 + (y0 + y) / 2;
    const ux = (x1 - cx1) / rx, uy = (y1 - cy1) / ry, vx = (-x1 - cx1) / rx, vy = (-y1 - cy1) / ry;
    const t0 = Math.atan2(uy, ux);
    let dt = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    if (!s.sentido && dt > 0) dt -= 2 * Math.PI;
    if (s.sentido && dt < 0) dt += 2 * Math.PI;
    return { cx, cy, rx, ry, cf, sf, t0, dt, crece };
  }

  /** El punto del tramo en u, de 0 a 1. */
  function enTrozo(s, u) {
    if (s.c === "L") return lerp(s.p0, s.p1, u);
    if (s.c === "Q") return lerp(lerp(s.p0, s.c1, u), lerp(s.c1, s.p1, u), u);
    if (s.c === "C") {
      const a = lerp(s.p0, s.c1, u), b = lerp(s.c1, s.c2, u), c = lerp(s.c2, s.p1, u);
      return lerp(lerp(a, b, u), lerp(b, c, u), u);
    }
    if (s.arco === undefined) s.arco = arcoDe(s);
    const k = s.arco;
    if (!k) return lerp(s.p0, s.p1, u);
    const t = k.t0 + k.dt * u, ct = Math.cos(t), st = Math.sin(t);
    return [k.cx + k.rx * k.cf * ct - k.ry * k.sf * st, k.cy + k.rx * k.sf * ct + k.ry * k.cf * st];
  }

  /** El tramo partido en u: [la parte de antes, la de después]. El punto de corte queda redondeado al milésimo. */
  function partir(s, u) {
    const p = enTrozo(s, u).map(r3), R3 = (q) => q.map(r3);
    if (s.c === "Q") {
      return [{ c: "Q", p0: s.p0, c1: R3(lerp(s.p0, s.c1, u)), p1: p }, { c: "Q", p0: p, c1: R3(lerp(s.c1, s.p1, u)), p1: s.p1 }];
    }
    if (s.c === "C") {
      const a = lerp(s.p0, s.c1, u), b = lerp(s.c1, s.c2, u), c = lerp(s.c2, s.p1, u);
      return [{ c: "C", p0: s.p0, c1: R3(a), c2: R3(lerp(a, b, u)), p1: p }, { c: "C", p0: p, c1: R3(lerp(b, c, u)), c2: R3(c), p1: s.p1 }];
    }
    if (s.c === "A") {
      if (s.arco === undefined) s.arco = arcoDe(s);
      const k = s.arco;
      if (k) {
        // Un arco que se agrandó para llegar a su punta (lam > 1) se escribe con el radio que de verdad tiene.
        const rx = k.crece ? Math.ceil(k.rx * 1000) / 1000 : s.rx, ry = k.crece ? Math.ceil(k.ry * 1000) / 1000 : s.ry;
        const mitad = (p0, p1, dt) => ({ c: "A", p0, rx, ry, giro: s.giro, grande: Math.abs(dt) > Math.PI ? 1 : 0, sentido: s.sentido, p1 });
        return [mitad(s.p0, p, k.dt * u), mitad(p, s.p1, k.dt * (1 - u))];
      }
    }
    return [{ c: "L", p0: s.p0, p1: p }, { c: "L", p0: p, p1: s.p1 }];
  }

  /** El comando de la receta que dibuja un tramo. */
  function comando(s) {
    if (s.c === "L") return ["L", s.p1[0], s.p1[1]];
    if (s.c === "Q") return ["Q", s.c1[0], s.c1[1], s.p1[0], s.p1[1]];
    if (s.c === "C") return ["C", s.c1[0], s.c1[1], s.c2[0], s.c2[1], s.p1[0], s.p1[1]];
    return ["A", s.rx, s.ry, s.giro, s.grande, s.sentido, s.p1[0], s.p1[1]];
  }

  /** Cuántos pedazos de u para seguir un tramo curvo a menos de 0,2 mm por pedazo. Una recta va entera. */
  function pasos(s) {
    if (s.c === "L") return 1;
    let largo;
    if (s.c === "A") {
      if (s.arco === undefined) s.arco = arcoDe(s);
      largo = s.arco ? Math.abs(s.arco.dt) * Math.max(s.arco.rx, s.arco.ry) : 1;
    } else {
      const ps = s.c === "Q" ? [s.p0, s.c1, s.p1] : [s.p0, s.c1, s.c2, s.p1];
      largo = ps.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - ps[i][0], q[1] - ps[i][1]), 0);
    }
    return Math.max(8, Math.min(2000, Math.ceil(largo / 0.2)));
  }

  /**
   * Abre una ranura en un lazo de la receta. R son sus cuatro esquinas, en las coordenadas de la pieza: [fondo de un lado,
   * fondo del otro, boca del otro, boca del uno]. El fondo queda en el medio del cruce, dentro del material; la boca, pasada
   * la orilla. Devuelve {cmds} con el lazo nuevo, {igual: true} si la ranura no toca este lazo, o null si lo toca de una
   * manera que no es una ranura limpia: tiene que entrar una vez y salir una vez, y nunca por la boca.
   */
  function abrir(cmds, R) {
    const segs = trozos(cmds);
    if (!segs) return null;
    const o = R[0], tv = [R[3][0] - o[0], R[3][1] - o[1]], zv = [R[1][0] - o[0], R[1][1] - o[1]];
    const T = Math.hypot(tv[0], tv[1]), W = Math.hypot(zv[0], zv[1]);
    if (T < 1e-6 || W < 1e-6) return null;
    const tu = [tv[0] / T, tv[1] / T], zu = [zv[0] / W, zv[1] / W], eps = 1e-7;
    const tz = (p) => { const d = [p[0] - o[0], p[1] - o[1]]; return [d[0] * tu[0] + d[1] * tu[1], d[0] * zu[0] + d[1] * zu[1]]; };
    const adentro = (q) => q[0] > eps && q[0] < T - eps && q[1] > -eps && q[1] < W + eps;
    // Dónde entra en la ranura la cuerda de a a b (en t, z): [l0, l1] de 0 a 1, o null.
    const cuerda = (a, b) => {
      let l0 = 0, l1 = 1;
      const dt = b[0] - a[0], dz = b[1] - a[1];
      for (const [p, q] of [[-dt, a[0]], [dt, T - a[0]], [-dz, a[1] + eps], [dz, W + eps - a[1]]]) {
        if (Math.abs(p) < 1e-15) { if (q < 0) return null; continue; }
        const r = q / p;
        if (p < 0) { if (r > l1) return null; if (r > l0) l0 = r; }
        else { if (r < l0) return null; if (r < l1) l1 = r; }
      }
      return l1 - l0 > 1e-12 ? [l0, l1] : null;
    };
    // El lazo en pedazos chicos, cada uno entero adentro o entero afuera de la ranura.
    const ped = [];
    segs.forEach((s, i) => {
      const n = pasos(s);
      let ua = 0, pa = tz(enTrozo(s, 0));
      for (let k = 1; k <= n; k++) {
        const ub = k / n, pb = tz(enTrozo(s, ub)), c = cuerda(pa, pb);
        const cortes = [0, ...(c ? c.filter((l) => l > 1e-12 && l < 1 - 1e-12) : []), 1];
        for (let j = 0; j + 1 < cortes.length; j++) {
          const lm = (cortes[j] + cortes[j + 1]) / 2;
          ped.push({ i, u0: ua + (ub - ua) * cortes[j], dentro: adentro([pa[0] + (pb[0] - pa[0]) * lm, pa[1] + (pb[1] - pa[1]) * lm]) });
        }
        ua = ub;
        pa = pb;
      }
    });
    const cambios = [];
    for (let k = 0; k < ped.length; k++) {
      const antes = ped[(k + ped.length - 1) % ped.length];
      if (antes.dentro !== ped[k].dentro) cambios.push({ i: ped[k].i, u: ped[k].u0, entra: ped[k].dentro });
    }
    if (!cambios.length) return ped.every((x) => !x.dentro) ? { igual: true } : null;
    if (cambios.length !== 2) return null;
    const ent = cambios.find((x) => x.entra), sal = cambios.find((x) => !x.entra);
    if (ent.i === sal.i && sal.u <= ent.u) return null;
    // Dónde cae cada cambio en el borde de la ranura: q va de la boca de un lado (0) al fondo (T a T + W) y a la boca del
    // otro (2T + W). Por la boca no se entra: ahí no hay material.
    const enU = (x) => {
      const [t, z] = tz(enTrozo(segs[x.i], x.u));
      if (t > T - 1e-3) return null;
      return t < 1e-3 ? T + Math.max(0, Math.min(W, z)) : z < W / 2 ? T - t : T + W + t;
    };
    const qe = enU(ent), qs = enU(sal);
    if (qe === null || qs === null) return null;
    const esquinas = [{ q: T, p: R[0] }, { q: T + W, p: R[1] }].filter((x) => (x.q - qe) * (x.q - qs) < 0);
    if (qe > qs) esquinas.reverse();
    // El lazo nuevo parte donde sale de la ranura, da la vuelta por afuera y vuelve por el fondo.
    const nuevo = [];
    const [, despues] = partir(segs[sal.i], sal.u);
    const inicio = despues.p0;
    if (sal.u < 1 - 1e-9) nuevo.push(despues);
    for (let k = (sal.i + 1) % segs.length; k !== ent.i; k = (k + 1) % segs.length) nuevo.push(segs[k]);
    const [antes] = partir(segs[ent.i], ent.u);
    if (ent.u > 1e-9) nuevo.push(antes);
    return { cmds: [["M", inicio[0], inicio[1]], ...nuevo.map(comando), ...esquinas.map((x) => ["L", x.p[0], x.p[1]]), ["Z"]] };
  }

  /**
   * Abre la ranura R en una pieza: en su contorno o en uno de sus huecos, el que la ranura cruza. Devuelve {cual, cmds}
   * (cual: -1 el contorno, 0 o más un hueco) o null si no hay una ranura limpia.
   */
  function abrirEn(p, R) {
    const lazos = [p.contorno, ...(p.huecos || [])];
    let cual = null, cmds = null;
    for (let k = 0; k < lazos.length; k++) {
      const x = abrir(lazos[k], R);
      if (!x) return null;
      if (x.cmds) {
        if (cual !== null) return null;
        cual = k - 1;
        cmds = x.cmds;
      }
    }
    if (cual === null) return null;
    // El contorno queda con menos material y un hueco con más vacío; si no, la ranura se abrió hacia el lado equivocado.
    const antes = Math.abs(G().area(G().leerContorno(lazos[cual + 1]))), despues = Math.abs(G().area(G().leerContorno(cmds)));
    if (cual < 0 ? despues >= antes : despues <= antes) return null;
    return { cual, cmds };
  }

  /* ---------- Las piezas que se cruzan ---------- */

  const cruz3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /** Una dirección con su signo de siempre: su componente más grande, positiva (z antes que y, y antes que x en un empate). */
  function canonica(v) {
    const n = Math.hypot(v[0], v[1], v[2]), u = v.map((x) => x / n);
    let k = 2;
    for (const i of [1, 0]) if (Math.abs(u[i]) > Math.abs(u[k]) + 1e-9) k = i;
    return u[k] < 0 ? u.map((x) => (x === 0 ? 0 : -x)) : u;
  }

  /**
   * En la copia x, cruzada con la copia y a lo largo de L: de cada punto de x, cuánto avanza a lo largo del cruce (t, en el
   * espacio del mueble) y a qué altura queda en el grueso de y (z). Y de vuelta.
   */
  function marco(x, y, L, g) {
    const f = (p) => { const q = x.mundo(p, g / 2); return [dot(q, L), y.local(q)[2]]; };
    const o = f([0, 0]), ex = f([1, 0]), ey = f([0, 1]);
    const a = ex[0] - o[0], b = ey[0] - o[0], c = ex[1] - o[1], d = ey[1] - o[1], det = a * d - b * c;
    return {
      tz: (p) => [o[0] + a * p[0] + b * p[1], o[1] + c * p[0] + d * p[1]],
      xy: (t, z) => { const u = t - o[0], v = z - o[1]; return [(d * u - b * v) / det, (-c * u + a * v) / det]; },
    };
  }

  /** Dónde tiene material la pieza a lo largo de la recta z = z0 de su marco: [[t0, t1]], el contorno menos sus huecos. */
  function tramosEn(fx, mk, z0) {
    const ts = [];
    for (const pts of [fx.contorno, ...fx.huecos]) {
      for (let i = 0; i < pts.length; i++) {
        const [ta, za] = mk.tz(pts[i]), [tb, zb] = mk.tz(pts[(i + 1) % pts.length]);
        if ((za > z0) !== (zb > z0)) ts.push(ta + ((z0 - za) * (tb - ta)) / (zb - za));
      }
    }
    ts.sort((p, q) => p - q);
    const out = [];
    for (let i = 0; i + 1 < ts.length; i += 2) if (ts[i + 1] - ts[i] > 1e-9) out.push([ts[i], ts[i + 1]]);
    return out;
  }

  /** Dónde tiene material la pieza a lo alto de la recta t = t0 de su marco: [[z0, z1]], el contorno menos sus huecos. */
  function cortesEn(fx, mk, t0) {
    const zs = [];
    for (const pts of [fx.contorno, ...fx.huecos]) {
      for (let i = 0; i < pts.length; i++) {
        const [ta, za] = mk.tz(pts[i]), [tb, zb] = mk.tz(pts[(i + 1) % pts.length]);
        if ((ta > t0) !== (tb > t0)) zs.push(za + ((t0 - ta) * (zb - za)) / (tb - ta));
      }
    }
    zs.sort((p, q) => p - q);
    const out = [];
    for (let i = 0; i + 1 < zs.length; i += 2) if (zs[i + 1] - zs[i] > 1e-9) out.push([zs[i], zs[i + 1]]);
    return out;
  }

  /** Hacia dónde apunta una dirección del mueble en el dibujo de la copia x: «+x», «-x», «+y» o «-y». */
  function haciaLocal(x, v) {
    const lx = dot(v, x.ej[0]), ly = dot(v, x.ej[1]);
    return Math.abs(ly) > Math.abs(lx) + 1e-9 ? (ly > 0 ? "+y" : "-y") : lx > 0 ? "+x" : "-x";
  }

  /**
   * El cruce de dos copias en escuadra: null si no se atraviesan. Si se cruzan en un solo lugar, {L, o0, o1, op} con las dos
   * maneras de ponerle sus ranuras: op[1] abre la de `a` hacia +L y la de `b` hacia −L, op[-1] al revés. Cada una es {costo:
   * cuánto cortan más allá del cruce, a: esquinas de la ranura de a, b: las de b}, o null si así no hay una media ranura
   * limpia. Si se cruzan en más de un lugar, {varios: true, opciones}: las maneras que la app sabe dibujar ahí, de la que
   * corta menos a la que corta más. Cada una trae {clase, llave, ra, rb: las ranuras de `a` y de `b`, y sus medidas}.
   */
  function cruce(a, b, g, fa, fb) {
    const L = canonica(cruz3(a.ej[2], b.ej[2]));
    const ma = marco(a, b, L, g), mb = marco(b, a, L, g);
    const comun = [];
    for (const [p0, p1] of tramosEn(fa, ma, g / 2)) {
      for (const [q0, q1] of tramosEn(fb, mb, g / 2)) {
        const o0 = Math.max(p0, q0), o1 = Math.min(p1, q1);
        if (o1 - o0 > En.CRUCE_MIN) comun.push([o0, o1]);
      }
    }
    if (!comun.length) return null;
    comun.sort((p, q) => p[0] - q[0]);
    const zl = -En.HOLGURA / 2, zh = g + En.HOLGURA / 2;
    // Hasta dónde llega el material de una pieza desde m hacia s·L, mirado al medio y en las dos caras de la otra: lo más
    // lejos de los tres. null si en m no tiene material.
    const orilla = (fx, mk, m, s) => {
      let fin = null;
      for (const z of [g / 2, zl + 1e-3, zh - 1e-3]) {
        const t = tramosEn(fx, mk, z).find(([u, v]) => u <= m && v >= m);
        if (t) fin = fin === null ? t[s > 0 ? 1 : 0] : s > 0 ? Math.max(fin, t[1]) : Math.min(fin, t[0]);
        else if (z === g / 2) return null;
      }
      return fin;
    };
    // La ranura de la pieza x en el tramo [o0, o1], abierta hacia s·L: desde el medio del tramo hasta su orilla.
    const lado = (x, fx, mk, s, o0, o1) => {
      const m = (o0 + o1) / 2, fin = orilla(fx, mk, m, s);
      if (fin === null) return null;
      const sobra = s > 0 ? fin - o1 : o0 - fin;
      if (sobra > En.SOBRA * (o1 - o0) + 1e-6) return null;
      const boca = fin + s * En.AFUERA;
      const R = [mk.xy(m, zl), mk.xy(m, zh), mk.xy(boca, zh), mk.xy(boca, zl)].map((p) => p.map(r3));
      return abrirEn(x.pieza, R) ? { sobra: Math.max(0, sobra), R, fin, largo: Math.abs(fin - m) } : null;
    };
    const maneras = (o0, o1) => {
      const op = {};
      for (const s of [1, -1]) {
        const la = lado(a, fa, ma, s, o0, o1), lb = la && lado(b, fb, mb, -s, o0, o1);
        op[s] = la && lb ? { costo: la.sobra + lb.sobra, a: la.R, b: lb.R, la, lb, s } : null;
      }
      return op;
    };
    if (comun.length === 1) {
      const op = maneras(comun[0][0], comun[0][1]);
      for (const s of [1, -1]) if (op[s]) op[s] = { costo: op[s].costo, a: op[s].a, b: op[s].b };
      return { L, o0: comun[0][0], o1: comun[0][1], op };
    }

    // Se cruzan en más de un lugar. Lo que sigue no elige: junta las maneras que se pueden dibujar.
    const opciones = [];
    const r1 = (v) => Math.round(v * 10) / 10;
    // 1. Una media ranura en uno de los tramos, cuando con ella las dos piezas dejan de pisarse en todos: los otros tramos
    //    quedan dentro de una de las dos ranuras (el calado de una lama que parte en dos su cruce con un aro).
    let mejor = null;
    for (const [o0, o1] of comun) {
      const m = (o0 + o1) / 2, op = maneras(o0, o1);
      for (const s of [1, -1]) {
        const o = op[s];
        if (!o) continue;
        const cubre = comun.every(([p0, p1]) => {
          if (p0 === o0 && p1 === o1) return true;
          const deA = ((p0 + p1) / 2 > m) === (s > 0);          // ese tramo queda del lado hacia donde abre la ranura de `a`
          const fin = deA ? o.la.fin : o.lb.fin, dir = deA ? s : -s;
          return dir > 0 ? p1 <= fin + 1e-6 : p0 >= fin - 1e-6;
        });
        if (!cubre) continue;
        // Si dos maneras cortan lo mismo, la que abre la ranura de `a` hacia +y (o +x) de su dibujo: las copias eligen igual.
        const mas = haciaLocal(a, L.map((v) => v * s))[0] === "+";
        if (!mejor || o.costo < mejor.costo - 1e-9 || (Math.abs(o.costo - mejor.costo) <= 1e-9 && mas && !mejor.mas)) mejor = { ...o, mas };
      }
    }
    if (mejor) {
      opciones.push({ clase: "ranura", llave: "ranura", costo: mejor.costo * g, ra: [mejor.a], rb: [mejor.b],
        largos: [r1(mejor.la.largo), r1(mejor.lb.largo)] });
    }
    // 2. Una pieza entra de canto sobre la otra, a lo largo de la normal de la otra: la que entra (x) lleva una muesca en
    //    cada tramo, abierta hacia su orilla, y la otra (y) una ranura en cada tramo, desde su orilla de afuera o desde la
    //    de adentro. Entre la muesca y la ranura sacan todo lo que las dos piezas tenían en común.
    const muesca = (x, fx, mk, m, fin, w) => {
      const t0 = Math.min(m, fin), t1 = Math.max(m, fin);
      if (t1 - t0 < En.CRUCE_MIN) return null;
      const ts = [t0 + 1e-3, t1 - 1e-3];
      for (let t = t0 + En.MUESTRA / 2; t < t1; t += En.MUESTRA / 2) ts.push(t);
      let borde = null, alto = 0;
      for (const t of ts) {
        const tr = cortesEn(fx, mk, t).find(([u, v]) => u <= g / 2 && v >= g / 2);
        if (!tr) continue;
        borde = borde === null ? tr[w > 0 ? 1 : 0] : w > 0 ? Math.max(borde, tr[1]) : Math.min(borde, tr[0]);
        alto = Math.max(alto, tr[1] - tr[0]);
      }
      if (borde === null) return null;
      const fondo = w > 0 ? zl : zh, hondo = Math.abs(borde - fondo);
      if (hondo > En.MUESCA * alto + 1e-6) return null;
      const boca = borde + w * En.AFUERA;
      const R = [mk.xy(m, fondo), mk.xy(fin, fondo), mk.xy(fin, boca), mk.xy(m, boca)].map((p) => p.map(r3));
      const ab = abrirEn(x.pieza, R);
      // Una muesca se abre en la orilla de la pieza: si da a un hueco, la otra pieza no tiene por dónde entrar.
      if (!ab || ab.cual >= 0) return null;
      // La punta que queda al lado de la muesca, si la pieza sigue más allá: lo más angosto, a tres alturas de la muesca.
      const dir = fin > m ? 1 : -1;
      let punta = Infinity;
      for (const k of [0.1, 0.5, 0.9]) {
        const tr = tramosEn(fx, mk, fondo + w * hondo * k).find(([u, v]) => u <= fin + dir * 1e-3 && v >= fin + dir * 1e-3);
        if (tr) punta = Math.min(punta, dir > 0 ? tr[1] - fin : fin - tr[0]);
      }
      return { R, hondo, punta: punta === Infinity ? 0 : punta };
    };
    const centro = (comun[0][0] + comun[comun.length - 1][1]) / 2;
    if (a.pieza.id !== b.pieza.id) {
      for (const [x, fx, mkx, y, fy, mky, esA] of [[a, fa, ma, b, fb, mb, true], [b, fb, mb, a, fa, ma, false]]) {
        for (const desde of ["afuera", "adentro"]) {
          for (const w of [1, -1]) {
            const Rx = [], Ry = [];
            let ancho = 0, hondo = 0, largo = 0, punta = Infinity, ok = true;
            for (const [o0, o1] of comun) {
              const m = (o0 + o1) / 2, lejos = m >= centro ? 1 : -1, sy = desde === "afuera" ? lejos : -lejos;
              const ly = lado(y, fy, mky, sy, o0, o1);
              const fin = ly ? orilla(fy, mky, m, -sy) : null;
              const mu = fin !== null ? muesca(x, fx, mkx, m, fin, w) : null;
              if (!mu) { ok = false; break; }
              Rx.push(mu.R);
              Ry.push(ly.R);
              ancho = Math.max(ancho, Math.abs(fin - m));
              hondo = Math.max(hondo, mu.hondo);
              largo = Math.max(largo, ly.largo);
              if (mu.punta > 0) punta = Math.min(punta, mu.punta);
            }
            if (!ok) continue;
            // Una punta más angosta que En.PUNTA al lado de la muesca es frágil: esa manera va después de las otras.
            const fragil = punta < En.PUNTA;
            const hacia = haciaLocal(x, y.ej[2].map((v) => v * w));
            opciones.push({ clase: "muesca", llave: ["muesca", x.pieza.id, hacia, desde].join(":"),
              costo: (ancho * hondo + largo * g) * comun.length + (fragil ? 1e6 : 0), ra: esA ? Rx : Ry, rb: esA ? Ry : Rx,
              entra: x.pieza.id, hacia, ancho: r1(ancho), hondo: r1(hondo), largo: r1(largo), cuantas: comun.length, desde,
              ...(punta < 3 * En.PUNTA ? { punta: r1(punta) } : {}) });
          }
        }
      }
    }
    opciones.sort((p, q) => p.costo - q.costo);
    return { varios: true, L, opciones };
  }

  /** La caja envolvente de una copia en el espacio del mueble, desde su contorno ya leído. */
  function envolvente(x, fx, g) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const q of fx.contorno) {
      for (const z of [0, g]) {
        const w = x.mundo(q, z);
        for (let i = 0; i < 3; i++) { if (w[i] < min[i]) min[i] = w[i]; if (w[i] > max[i]) max[i] = w[i]; }
      }
    }
    return { min, max };
  }

  /**
   * Las medias ranuras de las piezas que se cruzan. Devuelve {receta: una copia con las ranuras abiertas, ranuras: cuántos
   * cruces, faltan, cruzadas, pendiente}. Sin cruces, la receta es la de entrada. Con algo en `faltan`, la receta no sirve.
   * `decide(caso)` recibe cada caso que pide una decisión y devuelve la manera elegida, o null si todavía no hay una: con
   * un caso sin decidir, `pendiente` es true, no se abre ninguna ranura y lo que sigue se mira igual, para juntar los casos.
   */
  function ranuras(receta, copias, forma, pisan, decide) {
    const faltan = [];
    const cajas = copias.map((x) => envolvente(x, forma.get(x.pieza.id), x.g));
    const par = (x, y) => [x, y].sort().join("|");
    const pisanPar = new Set(pisan.map((x) => par(x.a, x.b)));
    const cruces = [], varios = new Map();
    for (let i = 0; i < copias.length; i++) {
      for (let j = i + 1; j < copias.length; j++) {
        const a = copias[i], b = copias[j], ca = cajas[i], cb = cajas[j];
        if (![0, 1, 2].every((k) => Math.min(ca.max[k], cb.max[k]) - Math.max(ca.min[k], cb.min[k]) > En.TOCA)) continue;
        if (Math.abs(dot(a.ej[2], b.ej[2])) > En.ESCUADRA) continue;
        // Dos piezas de distinto grueso que se cruzan: la ranura de cada una mide el grueso de la otra, y eso la app
        // todavía no lo dibuja. Va a la IA, como todo lo que no tiene una sola respuesta aquí.
        if (Math.abs(a.g - b.g) > 1e-6) {
          if (pisanPar.has(par(a.pieza.id, b.pieza.id)) && !faltan.some((f) => par(f.valores.a, f.valores.b) === par(a.pieza.id, b.pieza.id))) {
            faltan.push(malo("«{a}» y «{b}» se cruzan y no tienen el mismo grueso: esas ranuras las pone tu IA", { a: a.pieza.id, b: b.pieza.id }));
          }
          continue;
        }
        const c = cruce(a, b, a.g, forma.get(a.pieza.id), forma.get(b.pieza.id));
        if (!c) continue;
        if (c.varios) {
          const k = par(a.pieza.id, b.pieza.id);
          if (!varios.has(k)) varios.set(k, []);
          varios.get(k).push({ i, j, c });
          continue;
        }
        cruces.push({ ...c, i, j });
      }
    }
    // Los pares que se cruzan en más de un lugar: un caso por par de piezas, con las maneras que sirven para todas sus
    // copias. Lo que se decide queda aparte de las reglas de más abajo: esas ranuras ya tienen hacia dónde abrir.
    const fijas = [], aparte = new Set();
    let pendiente = false, decididos = 0;
    for (const pares of varios.values()) {
      const ida = copias[pares[0].i].pieza.id, idb = copias[pares[0].j].pieza.id;
      const frase = malo("«{a}» y «{b}» se cruzan en más de un lugar: cómo van esas ranuras lo decide tu IA", { a: ida, b: idb });
      const maneras = pares[0].c.opciones.filter((o) => pares.every((p) => p.c.opciones.some((q) => q.llave === o.llave)));
      if (!maneras.length) { faltan.push(frase); continue; }
      const elegida = decide({ tipo: "cruce", piezas: [ida, idb], frase, opciones: maneras.slice(0, En.OPCIONES_MAX) });
      for (const p of pares) aparte.add(p.i + "|" + p.j);
      if (!elegida) { pendiente = true; continue; }
      decididos += pares.length;
      for (const p of pares) {
        const o = p.c.opciones.find((q) => q.llave === elegida.llave);
        for (const R of o.ra) fijas.push({ k: p.i, R });
        for (const R of o.rb) fijas.push({ k: p.j, R });
      }
    }
    // Lo que armable.js ve cruzado y no es un cruce en escuadra que se pueda leer aquí: en ángulo, por ejemplo.
    for (const x of pisan) {
      const k = par(x.a, x.b);
      const hay = varios.has(k) || cruces.some((c) => par(copias[c.i].pieza.id, copias[c.j].pieza.id) === k);
      if (!hay && !faltan.some((f) => par(f.valores.a, f.valores.b) === k)) {
        faltan.push(malo("«{a}» y «{b}» se cruzan: esas ranuras las pone tu IA", { a: x.a, b: x.b }));
      }
    }
    if (faltan.length) return { receta, ranuras: 0, faltan };
    if (!cruces.length && !fijas.length) return { receta, ranuras: 0, faltan, pendiente, cruzadas: aparte };

    // 1. Quién entra deslizando: una copia cuyos cruces van todos en la misma dirección.
    const ejes = copias.map(() => []);
    for (const c of cruces) { ejes[c.i].push(c.L); ejes[c.j].push(c.L); }
    const desliza = ejes.map((ls) => ls.length > 0 && ls.every((L) => dot(L, ls[0]) > 1 - 1e-6));
    for (const c of cruces) {
      if (!desliza[c.i] && !desliza[c.j]) {
        faltan.push(malo("«{a}» y «{b}» se cruzan, y las dos se cruzan con otras en más de una dirección: esas ranuras las pone tu IA",
          { a: copias[c.i].pieza.id, b: copias[c.j].pieza.id }));
      }
    }
    if (faltan.length) return { receta, ranuras: 0, faltan };
    // Las que deslizan y se cruzan entre ellas van juntas: si una abre su ranura hacia arriba, la otra la abre hacia abajo.
    const rel = new Map(), grupo = new Map();
    for (let k = 0; k < copias.length; k++) {
      if (!desliza[k] || rel.has(k)) continue;
      rel.set(k, 1);
      grupo.set(k, k);
      const cola = [k];
      while (cola.length) {
        const x = cola.shift();
        for (const c of cruces) {
          if (c.i !== x && c.j !== x) continue;
          const y = c.i === x ? c.j : c.i;
          if (!desliza[y]) continue;
          if (!rel.has(y)) { rel.set(y, -rel.get(x)); grupo.set(y, k); cola.push(y); }
          else if (rel.get(y) !== -rel.get(x)) {
            faltan.push(malo("«{a}» y «{b}» se cruzan, pero sus ranuras tendrían que abrirse hacia los dos lados: esas ranuras las pone tu IA",
              { a: copias[c.i].pieza.id, b: copias[c.j].pieza.id }));
          }
        }
      }
    }
    if (faltan.length) return { receta, ranuras: 0, faltan };
    // σ de un cruce: hacia dónde abre la ranura de su primera copia, según hacia dónde abre el grupo (ρ).
    const sigma = (c, rho) => (desliza[c.i] ? rel.get(c.i) : -rel.get(c.j)) * rho;
    const grupoDe = (c) => grupo.get(desliza[c.i] ? c.i : c.j);
    // 2 y 3. De las dos maneras de cada grupo, la que corta menos. Si cortan lo mismo, la primera copia del grupo abre su
    // ranura hacia +y de su propio dibujo (o hacia +x, si el cruce va de lado): así, las copias giradas de una pieza (las
    // aletas de una lámpara) eligen todas lo mismo, y no según hacia dónde quedó cada una en el mueble.
    const elegido = new Map();
    for (const k of new Set(grupo.values())) {
      const suyos = cruces.filter((c) => grupoDe(c) === k);
      const costo = (rho) => suyos.reduce((t, c) => t + (c.op[sigma(c, rho)] ? c.op[sigma(c, rho)].costo : Infinity), 0);
      const mas = costo(1), menos = costo(-1);
      if (mas === Infinity && menos === Infinity) {
        for (const c of suyos.filter((x) => !x.op[1] && !x.op[-1]).concat(suyos).slice(0, 1)) {
          faltan.push(malo("«{a}» y «{b}» se cruzan lejos de sus orillas: una media ranura partiría una de las dos, así que las pone tu IA",
            { a: copias[c.i].pieza.id, b: copias[c.j].pieza.id }));
        }
        continue;
      }
      if (Math.abs(mas - menos) > 0.5) { elegido.set(k, mas < menos ? 1 : -1); continue; }
      const L = suyos[0].L, lx = dot(L, copias[k].ej[0]), ly = dot(L, copias[k].ej[1]);
      elegido.set(k, (Math.abs(ly) > Math.abs(lx) + 1e-9 ? ly : lx) > 0 ? 1 : -1);
    }
    if (faltan.length) return { receta, ranuras: 0, faltan };

    // Las ranuras de cada copia, en sus coordenadas: las que salen de las reglas y las que se decidieron.
    const porCopia = copias.map(() => []);
    for (const c of cruces) {
      const s = sigma(c, elegido.get(grupoDe(c))), o = c.op[s];
      porCopia[c.i].push(o.a);
      porCopia[c.j].push(o.b);
    }
    for (const f of fijas) porCopia[f.k].push(f.R);
    // ¿Son las mismas ranuras? Cada una con su par, esquina por esquina, a menos de En.IGUAL.
    const cerca4 = (R, Q) => R.every((q, i) => Math.hypot(q[0] - Q[i][0], q[1] - Q[i][1]) <= En.IGUAL);
    const mismas = (P, Q) => {
      if (P.length !== Q.length) return false;
      const usada = Q.map(() => false);
      return P.every((R) => {
        const i = Q.findIndex((x, k) => !usada[k] && cerca4(R, x));
        if (i >= 0) usada[i] = true;
        return i >= 0;
      });
    };
    // Las copias de una pieza comparten su forma: tienen que llevar las mismas ranuras. Si no, es un caso: las copias
    // iguales pueden pasar a ser una pieza distinta (dos crucetas que se cruzan: una abre hacia arriba y la otra hacia abajo).
    const r = copia(receta);
    const idDe = copias.map((x) => x.pieza.id);
    for (const p of receta.piezas) {
      const suyas = copias.map((x, k) => (x.pieza.id === p.id ? k : -1)).filter((k) => k >= 0);
      if (!suyas.some((k) => porCopia[k].length)) continue;
      const grupos = [];
      for (const k of suyas) {
        const gr = grupos.find((x) => mismas(porCopia[k], porCopia[x[0]]));
        if (gr) gr.push(k);
        else grupos.push([k]);
      }
      if (grupos.length < 2) continue;
      const frase = malo("las copias de «{pieza}» no se cruzan igual: si pasan a ser piezas distintas lo decide tu IA", { pieza: p.id });
      const elegida = decide({ tipo: "copias", piezas: [p.id], frase,
        opciones: [{ clase: "separar", llave: "separar", en: grupos.length }] });
      if (!elegida) { pendiente = true; continue; }
      separar(r, receta, copias, p.id, grupos, idDe);
    }
    if (pendiente) return { receta, ranuras: 0, faltan: [], pendiente, cruzadas: new Set([...cruces.map((c) => c.i + "|" + c.j), ...aparte]) };
    // Se abren, una por una, en la pieza de la receta.
    const porId = new Map(r.piezas.map((p) => [p.id, p]));
    const tocados = new Map();
    for (const pz of r.piezas) {
      const k = idDe.indexOf(pz.id);
      if (k < 0 || !porCopia[k].length) continue;
      const lazos = new Set();
      for (const R of porCopia[k]) {
        const x = abrirEn(pz, R);
        if (!x) {
          faltan.push(malo("en «{pieza}» se pisan las ranuras de dos piezas que se cruzan con ella: esas ranuras las pone tu IA", { pieza: pz.id }));
          break;
        }
        if (x.cual < 0) pz.contorno = x.cmds;
        else pz.huecos[x.cual] = x.cmds;
        lazos.add(x.cual < 0 ? "contorno" : "hueco");
      }
      tocados.set(pz.id, lazos);
    }
    if (faltan.length) return { receta, ranuras: 0, faltan };
    // El fondo de cada ranura es un rincón vivo: el corte que la abre lleva alivio. Una ranura que se abre hacia un hueco
    // (el ojo de un aro) se corta con un contorno por dentro, que es el que lleva el alivio en los huecos.
    for (const [id, lazos] of tocados) {
      const p = porId.get(id), ops = p.operaciones || (p.operaciones = []);
      const fuera = ops.find((o) => o.tipo === "contorno" && (o.lado || "fuera") === "fuera");
      const sinAlivio = (o) => !o.alivio || o.alivio === "ninguno";
      if (lazos.has("contorno") && fuera && sinAlivio(fuera)) fuera.alivio = "hueso-de-perro";
      if (lazos.has("hueco")) {
        const dentro = ops.find((o) => o.tipo === "contorno" && o.lado === "dentro");
        if (dentro) { if (sinAlivio(dentro)) dentro.alivio = "hueso-de-perro"; }
        else if (fuera) {
          const nueva = { tipo: "contorno", fresa: fuera.fresa, profundidad: fuera.profundidad, lado: "dentro", alivio: "hueso-de-perro" };
          if (fuera.pasada) nueva.pasada = fuera.pasada;
          ops.splice(ops.indexOf(fuera), 0, nueva);
        }
      }
    }
    return { receta: r, ranuras: cruces.length + decididos, faltan: [], cruzadas: new Set([...cruces.map((c) => c.i + "|" + c.j), ...aparte]) };
  }

  /**
   * Separa las copias de una pieza en piezas distintas: el primer grupo se queda con el id, y cada uno de los otros pasa a
   * ser una pieza nueva, igual a la original, con su propio id («cruceta-2»). Cambia `r` (la copia de la receta) y anota en
   * `idDe` de qué pieza es ahora cada copia. Los pasos del armado que nombraban a la pieza nombran también a las nuevas.
   */
  function separar(r, receta, copias, id, grupos, idDe) {
    const ids = new Set(r.piezas.map((p) => p.id).concat((r.extras || []).map((x) => x.id)));
    const original = r.piezas.find((p) => p.id === id);
    const nuevas = [];
    grupos.forEach((gr, n) => {
      let suya = original;
      if (n > 0) {
        let nuevo = `${id}-${n + 1}`;
        for (let k = n + 2; ids.has(nuevo); k++) nuevo = `${id}-${k}`;
        ids.add(nuevo);
        suya = { ...copia(original), id: nuevo };
        nuevas.push(suya);
      }
      suya.cantidad = gr.length;
      gr.forEach((k, orden) => {
        const e = r.ensamble[receta.ensamble.indexOf(copias[k].e)];
        e.pieza = suya.id;
        e.copia = orden;
        idDe[k] = suya.id;
      });
    });
    r.piezas.splice(r.piezas.indexOf(original) + 1, 0, ...nuevas);
    for (const paso of r.armado || []) {
      if (Array.isArray(paso.piezas) && paso.piezas.includes(id)) paso.piezas.push(...nuevas.map((p) => p.id));
    }
  }

  /**
   * Cada canto recto que se apoya en la cara de otra pieza: [{a, b, desde, hasta, cabe}]: las dos piezas, los extremos del
   * canto en la pieza `a` y si cabe una espiga lejos de su orilla. Sirve para saber, en la etapa de las formas, qué lado
   * tiene que seguir recto (ui/motor/etapas.js: Et.apoyosPerdidos). Nunca lanza: [] si algo no se lee.
   */
  En.apoyos = function (receta) {
    try {
      const porId = new Map((receta.piezas || []).map((p) => [p.id, p]));
      const copias = (receta.ensamble || []).filter((e) => porId.has(e.pieza))
        .map((e) => colocar(e, porId.get(e.pieza), G().materialDe(receta, porId.get(e.pieza))));
      const forma = leerFormas(porId), out = [];
      for (const a of copias) {
        for (const b of copias) {
          if (a === b) continue;
          const punta = Math.max(a.g, b.g, En.PUNTA);
          for (const s of forma.get(a.pieza.id).rectas) {
            const ap = apoyo(a, b, s, forma.get(b.pieza.id));
            if (ap) out.push({ a: a.pieza.id, b: b.pieza.id, desde: s.a, hasta: s.b, cabe: ap.tramos.some(([t0, t1]) => espigas(t0, t1, punta).length > 0) });
          }
        }
      }
      return out;
    } catch { return []; }
  };

  /** ¿Se pisan las cajas c y d de una misma copia? Por su rectángulo envolvente y, si ese se pisa, por su forma. */
  function sePisan(c, d) {
    const bc = G().caja(c), bd = G().caja(d);
    const x = Math.min(bc.x + bc.ancho, bd.x + bd.ancho) - Math.max(bc.x, bd.x);
    const y = Math.min(bc.y + bc.alto, bd.y + bd.alto) - Math.max(bc.y, bd.y);
    if (x <= 0.01 || y <= 0.01) return false;
    const centro = (p) => [p.reduce((t, q) => t + q[0], 0) / p.length, p.reduce((t, q) => t + q[1], 0) / p.length];
    return G().separacion(c, d) < 1e-4 || G().dentro(centro(c), d) || G().dentro(centro(d), c);
  }

  /**
   * Pone los encajes. Devuelve {receta (una copia), espigas: cuántas puso, ranuras: cuántos cruces resolvió, apoyos: cuántos
   * encontró, faltan: [{frase, valores}], sinEncaje: true si la unión no lleva encajes cortados}. Con algo en `faltan`, la
   * receta es la de entrada. Nunca lanza.
   *
   * Si todo lo que falta es una decisión, devuelve además `casos`: [{clave, tipo, piezas, frase, opciones: [{id, clase, …}]}].
   * `decisiones` es {clave del caso: id de la manera elegida}: con una por caso, dibuja. Un caso que aparece y no trae su
   * decisión queda en `faltan`. Sin `casos`, lo que falta no se decide: la etapa va a la IA con las piezas enteras.
   * Cuando dibuja con decisiones devuelve también `vistos`: los casos que aparecieron, con sus maneras, para mostrarle a
   * la persona qué se eligió y qué más se podía (ui/app/encajes.js: «Cómo encajan»).
   */
  En.poner = function (receta, decisiones) {
    // Lo que falta va una vez por frase: dos copias que se cruzan con la misma pieza dicen lo mismo.
    const unicas = (fs) => fs.filter((f, i) => fs.findIndex((x) => x.frase === f.frase && JSON.stringify(x.valores) === JSON.stringify(f.valores)) === i);
    const vacio = (faltan, extra) => ({ receta: copia(receta), espigas: 0, ranuras: 0, apoyos: 0, faltan: unicas(faltan).slice(0, 3), ...(extra || {}) });
    // Los casos que piden una decisión, en el orden en que aparecen. `decide` devuelve la manera elegida, o null.
    const casos = [];
    const decide = (caso) => {
      caso.clave = [caso.tipo, ...(caso.tipo === "cruce" ? [...caso.piezas].sort() : caso.piezas)].join("|");
      caso.opciones.forEach((o, i) => { o.id = String.fromCharCode(65 + i); });
      casos.push(caso);
      const id = decisiones ? decisiones[caso.clave] : null;
      const elegida = id ? caso.opciones.find((o) => o.id === id) : null;
      if (!elegida) caso.pendiente = true;
      return elegida || null;
    };
    // Lo que queda por decidir: sus frases y, si no son demasiados, los casos para preguntar.
    const pendientes = (apoyos) => {
      const sin = casos.filter((c) => c.pendiente);
      return vacio(sin.map((c) => c.frase), { apoyos, ...(casos.length <= En.CASOS_MAX ? { casos } : {}) });
    };
    try {
      if (En.SIN_ENCAJE.includes(receta.union)) return vacio([], { sinEncaje: true });
      if (!En.CON_ESPIGA.includes(receta.union)) return vacio([malo("la app no sabe poner los encajes de «{union}»", { union: receta.union })]);
      // El grueso y el material de cada pieza: con varios materiales, cada una tiene los suyos.
      const pon = (r, porId) => (e) => colocar(e, porId.get(e.pieza), G().materialDe(r, porId.get(e.pieza)));
      const porId0 = new Map((receta.piezas || []).map((p) => [p.id, p]));
      const copias0 = (receta.ensamble || []).filter((e) => porId0.has(e.pieza)).map(pon(receta, porId0));
      if (copias0.length < 2) return vacio([], { sinEncaje: true });
      // 1. Las piezas que se cruzan: una media ranura en cada una. Va primero, porque cambia la forma de las piezas y de
      //    ahí salen los cantos rectos donde van las espigas.
      const pisan = A().sePisan(receta);
      const cr = pisan.length ? ranuras(receta, copias0, leerFormas(porId0, En.FINO), pisan, decide) : { receta, ranuras: 0, faltan: [] };
      const cruzadas = cr.cruzadas || new Set();
      if (cr.faltan.length) return vacio(cr.faltan);
      const base = cr.receta;
      const porId = new Map((base.piezas || []).map((p) => [p.id, p]));
      const copias = (base.ensamble || []).filter((e) => porId.has(e.pieza)).map(pon(base, porId));
      const gDe = (id) => G().materialDe(base, id);
      // 2. Las espigas en T, y sus cajas.
      const forma = leerFormas(porId);
      const puestas = new Map(), cajas = new Map(), faltan = [];
      const anota = (m, id, copiaN, x) => {
        if (!m.has(id)) m.set(id, new Map());
        const porCopia = m.get(id);
        if (!porCopia.has(copiaN)) porCopia.set(copiaN, []);
        porCopia.get(copiaN).push(x);
      };
      // Una espiga del canto `s` de la copia `a`, de s0 a s1, y su caja en la copia `b`. La espiga mide de largo el grueso
      // de `b`, que la recibe; la caja mide de ancho el grueso de `a`, que entra.
      const pone = (a, b, s, ap, s0, s1) => {
        const espiga = { k: s.k, s0, s1, a: s.a, d: ap.d, u: ap.u, largo: b.g, recibe: b.g };
        anota(puestas, a.pieza.id, a.e.copia, espiga);
        const P = (t, z) => b.local(a.mundo([s.a[0] + ap.d[0] * t, s.a[1] + ap.d[1] * t], z)).slice(0, 2).map(r3);
        let pts = [P(s0, 0), P(s1, 0), P(s1, a.g), P(s0, a.g)];
        if (G().area(pts) < 0) pts = pts.reverse();
        anota(cajas, b.pieza.id, b.e.copia, { pts, largo: s1 - s0, cara: ap.cara, espigas: [espiga], entra: { tipo: a.tipo, grueso: a.g } });
      };
      let apoyos = 0;
      const cortos = new Map();          // los apoyos donde no cabe una espiga de las de siempre, por par de piezas
      for (const [ia, a] of copias.entries()) {
        for (const [ib, b] of copias.entries()) {
          // Dos copias que se cruzan ya están unidas por sus ranuras. Los lados de cada ranura quedan justo sobre las caras de
          // la otra pieza y parecen apoyos, pero no lo son.
          if (a === b || cruzadas.has(Math.min(ia, ib) + "|" + Math.max(ia, ib))) continue;
          for (const s of forma.get(a.pieza.id).rectas) {
            const ap = apoyo(a, b, s, forma.get(b.pieza.id));
            if (!ap) continue;
            apoyos++;
            const punta = Math.max(a.g, b.g, En.PUNTA);
            const es = ap.tramos.flatMap(([t0, t1]) => espigas(t0, t1, punta));
            if (!es.length) {
              const k = a.pieza.id + "|" + b.pieza.id;
              if (!cortos.has(k)) cortos.set(k, []);
              cortos.get(k).push({ a, b, s, ap, es: ap.tramos.flatMap(([t0, t1]) => espigaCorta(t0, t1)) });
              continue;
            }
            for (const [s0, s1] of es) pone(a, b, s, ap, s0, s1);
          }
        }
      }
      // Un apoyo sin lugar para una espiga de las de siempre es un caso: ese apoyo solo toca, o lleva una espiga corta.
      // «Solo toca» se ofrece cuando las dos piezas ya tienen otro encaje: si no, una quedaría suelta.
      const cruza = new Set();
      for (const k of cruzadas) for (const i of k.split("|")) cruza.add(copias[Number(i)].pieza.id);
      const tiene = (id) => puestas.has(id) || cajas.has(id) || cruza.has(id);
      for (const suyos of cortos.values()) {
        const ida = suyos[0].a.pieza.id, idb = suyos[0].b.pieza.id;
        const frase = malo("«{a}» se apoya en «{b}», pero no cabe una espiga lejos de su orilla", { a: ida, b: idb });
        const con = suyos.filter((x) => x.es.length);
        const opciones = tiene(ida) && tiene(idb) ? [{ clase: "sin-encaje", llave: "sin-encaje" }] : [];
        if (!opciones.length && !con.length) { faltan.push(frase); continue; }
        if (con.length) {
          const largo = Math.min(...con.flatMap((x) => x.es.map(([s0, s1]) => s1 - s0)));
          opciones.push({ clase: "espiga-corta", llave: "espiga-corta", largo: Math.round(largo * 10) / 10,
            cuantas: Math.max(...suyos.map((x) => x.es.length)) });
        }
        const elegida = decide({ tipo: "apoyo", piezas: [ida, idb], frase, opciones });
        if (elegida && elegida.clase === "espiga-corta") {
          for (const x of suyos) for (const [s0, s1] of x.es) pone(x.a, x.b, x.s, x.ap, s0, s1);
        }
      }
      if (faltan.length) return vacio(faltan, { apoyos });
      if (casos.some((c) => c.pendiente)) return pendientes(apoyos);
      if (!puestas.size && !cr.ranuras) return vacio([malo("no encontré dónde se apoya una pieza en otra")]);
      // Una caja para dos: dos espigas que llegan al mismo lugar de una copia, una por cada cara, comparten la caja y cada
      // una mide medio grueso. Dos que llegan por la misma cara, o que se pisan sin calzar, no tienen una sola respuesta.
      const igual = (c, d) => c.map((q) => q.map((v) => v.toFixed(2)).join(",")).sort().join(";")
        === d.map((q) => q.map((v) => v.toFixed(2)).join(",")).sort().join(";");
      for (const [id, porCopia] of cajas) {
        for (const [cp, cs] of porCopia) {
          for (let i = 0; i < cs.length; i++) {
            for (let j = i + 1; j < cs.length; j++) {
              if (!sePisan(cs[i].pts, cs[j].pts)) continue;
              if (igual(cs[i].pts, cs[j].pts) && cs[i].cara !== cs[j].cara && cs[i].espigas.length === 1) {
                cs[i].espigas.push(...cs[j].espigas);
                for (const e of cs[i].espigas) e.largo = gDe(id).grueso / 2;
                cs.splice(j, 1);
                j--;
              } else {
                faltan.push(malo("dos espigas llegan al mismo lugar de «{pieza}» y no calzan en una caja: esas cajas las pone tu IA", { pieza: id }));
              }
            }
          }
          porCopia.set(cp, cs);
        }
      }
      if (faltan.length) return vacio(faltan, { apoyos });
      // Las copias de una pieza tienen una sola forma: si en una copia la espiga de un canto es de medio largo, lo es en todas.
      const llave = (x) => `${x.k}:${r3(x.s0)}:${r3(x.s1)}`;
      for (const porCopia of puestas.values()) {
        const medias = new Set([...porCopia.values()].flat().filter((x) => x.largo < x.recibe - 1e-9).map(llave));
        for (const x of [...porCopia.values()].flat()) if (medias.has(llave(x))) x.largo = x.recibe / 2;
      }
      // Las copias de una pieza comparten su forma: tienen que recibir las mismas espigas y las mismas cajas.
      const clave = (x) => (x.pts ? x.pts.map((q) => q.map((v) => v.toFixed(2)).join(",")).sort().join(";") : `${llave(x)}:${r3(x.largo)}`);
      for (const [m, que] of [[puestas, "espigas"], [cajas, "cajas"]]) {
        for (const [id, porCopia] of m) {
          const nCopias = copias.filter((c) => c.pieza.id === id).length;
          const firmas = new Set([...porCopia.values()].map((xs) => xs.map(clave).sort().join("|")));
          if (porCopia.size !== nCopias || firmas.size !== 1) {
            faltan.push(malo(que === "espigas" ? "las copias de «{pieza}» no se apoyan igual: no les puedo poner las mismas espigas"
              : "las copias de «{pieza}» no reciben lo mismo: no les puedo poner las mismas cajas", { pieza: id }));
          }
        }
      }
      if (faltan.length) return vacio(faltan, { apoyos });
      const r = copia(base), nuevas = new Map(r.piezas.map((p) => [p.id, p]));
      let n = 0;
      // Las espigas: dibujadas en el contorno, de atrás hacia adelante para no correr los índices.
      for (const [id, porCopia] of puestas) {
        const p = nuevas.get(id), es = [...porCopia.values()][0];
        const porK = new Map();
        for (const x of es) porK.set(x.k, [...(porK.get(x.k) || []), x]);
        for (const k of [...porK.keys()].sort((x, y) => y - x)) {
          const xs = porK.get(k).sort((x, y) => x.s0 - y.s0);
          for (let i = 1; i < xs.length; i++) {
            if (xs[i].s0 < xs[i - 1].s1 + 2 * radio(null)) faltan.push(malo("dos espigas de «{pieza}» quedan pegadas", { pieza: id }));
          }
          const ls = xs.flatMap((x) => {
            const q = (t, h) => ["L", r3(x.a[0] + x.d[0] * t + x.u[0] * h), r3(x.a[1] + x.d[1] * t + x.u[1] * h)];
            return [q(x.s0, 0), q(x.s0, x.largo), q(x.s1, x.largo), q(x.s1, 0)];
          });
          p.contorno.splice(k, 0, ...ls);
          n += xs.length;
        }
      }
      // Las cajas: un hueco por espiga, con su cajera por el eje largo, metida el radio de la fresa.
      for (const [id, porCopia] of cajas) {
        const p = nuevas.get(id), cs = [...porCopia.values()][0];
        const recorta = (p.operaciones || []).find((o) => o.tipo === "contorno" && o.lado === "fuera")
          || (p.operaciones || []).find((o) => o.tipo === "contorno") || {};
        const md = gDe(id), gh = md.grueso;
        p.huecos = p.huecos || [];
        for (const c of cs) {
          // La caja se corta con la fresa del contorno. Si la pieza que entra es de otro material o de otro grueso, con la
          // que entra en una caja de su ancho y corta todo el grueso de esta pieza (fresas.js, F.entra). Si ninguna sirve,
          // queda la del contorno, y fresas.js lo bloquea con su porqué.
          const otra = c.entra && (c.entra.tipo !== md.tipo || Math.abs(c.entra.grueso - gh) > 1e-6) && Fr()
            ? Fr().entra({ tipo: md.tipo, grueso: gh }, c.entra).fresa : null;
          const fresa = otra ? otra.id : recorta.fresa || "recta-6";
          const pasada = otra ? ((Fr().corte(md.tipo, otra.id) || {}).pasada || Math.min(3, gh)) : recorta.pasada || Math.min(3, gh);
          const fr = radio(fresa);
          const [c0, c1, c2, c3] = c.pts;
          const mid = (x, y) => [(x[0] + y[0]) / 2, (x[1] + y[1]) / 2];
          const largo = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) >= Math.hypot(c3[0] - c0[0], c3[1] - c0[1]);
          const [m0, m1] = largo ? [mid(c0, c3), mid(c1, c2)] : [mid(c0, c1), mid(c3, c2)];
          const l = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]), v = [(m1[0] - m0[0]) / l, (m1[1] - m0[1]) / l];
          const dentro = Math.min(fr, l / 2 - 0.01);
          p.huecos.push([["M", ...c0], ["L", ...c1], ["L", ...c2], ["L", ...c3], ["Z"]]);
          p.operaciones.unshift({ tipo: "cajera", fresa, profundidad: gh,
            pasada, solape: 0.45, alivio: "hueso-de-perro",
            ruta: [[r3(m0[0] + v[0] * dentro), r3(m0[1] + v[1] * dentro)], [r3(m1[0] - v[0] * dentro), r3(m1[1] - v[1] * dentro)]] });
        }
        if (p.huecos.length > 60 || p.operaciones.length > 40) faltan.push(malo("«{pieza}» queda con demasiadas cajas", { pieza: id }));
      }
      if (faltan.length) return vacio(faltan, { apoyos });
      // Lo único que se revisa aquí: dos piezas que se cruzaban ya no ocupan el mismo lugar.
      if (cr.ranuras) {
        const siguen = A().sePisan(r);
        if (siguen.length) {
          return vacio(siguen.slice(0, 3).map((x) => malo("«{a}» y «{b}» se cruzan y sus ranuras no las separan: esas ranuras las pone tu IA", { a: x.a, b: x.b })), { apoyos });
        }
      }
      return { receta: r, espigas: n, ranuras: cr.ranuras, apoyos, faltan: [], ...(casos.length ? { decididos: casos.length, vistos: casos } : {}) };
    } catch (ex) {
      return vacio([malo("no pude calcular los encajes: {detalle}", { detalle: (ex && ex.message) || "error" })]);
    }
  };

  //: Lo que va al pedido de cada manera, y nada más (bin/receta_etapas.py: OPCION_CAMPOS).
  En.OPCION_CAMPOS = ["id", "clase", "entra", "hacia", "desde", "ancho", "hondo", "largo", "largos", "punta", "cuantas", "en"];
  /** Los casos como van al pedido de la IA: número, tipo, piezas y las maneras con sus medidas. Sin geometría. */
  En.paraPedir = function (casos) {
    return (casos || []).map((c, i) => ({ n: i + 1, tipo: c.tipo, piezas: c.piezas.slice(),
      opciones: c.opciones.map((o) => Object.fromEntries(En.OPCION_CAMPOS.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]))) }));
  };
  /**
   * Las decisiones de la IA ([{caso: número, opcion: id}], ya validadas por bin/receta_etapas.py) como las recibe En.poner:
   * {clave: id}. null si falta la de un caso, si alguna no es de las ofrecidas o si alguna es «ninguna».
   */
  En.decisiones = function (casos, lista) {
    if (!Array.isArray(lista) || !Array.isArray(casos) || lista.length !== casos.length) return null;
    const out = {};
    for (const d of lista) {
      const c = d && casos[d.caso - 1];
      if (!c || out[c.clave] || !c.opciones.some((o) => o.id === d.opcion)) return null;
      out[c.clave] = d.opcion;
    }
    return out;
  };

  /**
   * El diseño reducido a las piezas de un caso, para dibujar cómo queda una manera: las piezas `ids` y las que salieron de
   * ellas al separar sus copias (están en `receta`, no en `base`, y se llaman «<id>-n»). Sin armado ni extras. Es para
   * mirar: no pasa por ninguna revisión ni sale de la pantalla.
   */
  En.recorte = function (receta, base, ids) {
    const antes = new Set(((base && base.piezas) || []).map((p) => p.id));
    const suya = (id) => ids.includes(id) || (!antes.has(id) && ids.some((x) => String(id).startsWith(x + "-")));
    const { armado, extras, ...resto } = receta;
    return copia({ ...resto, piezas: (receta.piezas || []).filter((p) => suya(p.id)),
      ensamble: (receta.ensamble || []).filter((e) => suya(e.pieza)) });
  };

  //: A cuántos mm un punto del dibujo de una manera cuenta como parte del dibujo de otra: más que el error de leer una
  //: curva (TallaGeo.CUERDA), menos que cualquier encaje.
  En.CALCA = 0.2;
  //: El lado de una celda del índice con que En.propio busca qué tramos pasan cerca de un punto, en mm. Un contorno curvo
  //: trae miles de tramos cortos: sin índice, comparar dos aros de una lámpara demoraba segundos.
  En.CELDA = 8;

  /**
   * Lo propio de cada manera de un caso: los tramos del dibujo de cada pieza que esa manera corta (no están en la pieza sin
   * encajes) y que alguna otra manera no corta: la espiga, la ranura, la muesca. Es lo que distingue una manera de otra al
   * mostrarlas. Un encaje que va igual en todas las maneras no es propio de ninguna.
   * Se mira por distancia y no punto por punto: al abrir una muesca en un canto curvo, la curva se lee de nuevo y sus
   * puntos son otros. Un tramo está en otro dibujo si sus dos puntas y su medio quedan sobre él, a En.CALCA mm o menos.
   * @param {Array} recortes un recorte (En.recorte) por manera; null la que no se pudo dibujar
   * @param {Object} base la receta sin encajes: una pieza que salió de separar copias («cruceta-2») se compara con la original
   * @returns {{marcas: Array, focos: Array}} por manera, en el mismo orden. marcas[i]: {id de pieza: [[[x, y]…]…]}, los
   *   tramos propios de la manera i. focos[i]: {id de pieza: [[x, y]…]}, los puntos propios de TODAS las maneras en esa
   *   pieza: el lugar donde mirar, que es el mismo en todas. null en las que no se dibujaron. Con menos de dos maneras
   *   dibujadas no hay con qué comparar: todo vacío.
   */
  En.propio = function (recortes, base) {
    const anillos = (p) => [p.contorno, ...(p.huecos || [])].map((k) => G().leerContorno(k)).filter((a) => a.length >= 3);
    const sinEncajes = {};
    for (const p of (base && base.piezas) || []) sinEncajes[p.id] = anillos(p);
    const enBase = Object.keys(sinEncajes);
    const original = (id) => (enBase.includes(id) ? id
      : enBase.filter((x) => String(id).startsWith(x + "-")).sort((a, b) => b.length - a.length)[0] || id);
    const ms = (recortes || []).map((r) => (r ? (r.piezas || []).map((p) => ({ id: p.id, de: original(p.id), anillos: anillos(p) })) : null));
    const hechas = ms.filter(Boolean);
    if (hechas.length < 2) return { marcas: ms.map((s) => (s ? {} : null)), focos: ms.map((s) => (s ? {} : null)) };
    // El índice de unos contornos: los tramos largos aparte (son pocos: los cantos rectos) y los cortos por la celda de su
    // medio. Un tramo corto que pasa a En.CALCA de un punto tiene su medio a menos de media celda más En.CALCA: está en la
    // celda del punto o en una de las ocho de al lado. Deja fuera solo lo que no puede cambiar la respuesta.
    const T = En.CELDA;
    const indice = (aros) => {
      const largos = [], celdas = new Map();
      for (const a of aros) {
        for (let k = 0; k < a.length; k++) {
          const p = a[k], r = a[(k + 1) % a.length];
          if (Math.hypot(r[0] - p[0], r[1] - p[1]) > T) { largos.push([p, r]); continue; }
          const c = Math.floor((p[0] + r[0]) / 2 / T) + "," + Math.floor((p[1] + r[1]) / 2 / T);
          if (!celdas.has(c)) celdas.set(c, []);
          celdas.get(c).push([p, r]);
        }
      }
      return { largos, celdas };
    };
    const toca = (q, p, r) => {
      const dx = r[0] - p[0], dy = r[1] - p[1], l2 = dx * dx + dy * dy;
      const u = l2 ? Math.max(0, Math.min(1, ((q[0] - p[0]) * dx + (q[1] - p[1]) * dy) / l2)) : 0;
      return Math.hypot(q[0] - p[0] - u * dx, q[1] - p[1] - u * dy) <= En.CALCA;
    };
    const cerca = (q, ind) => {                            // ¿q está sobre alguno de esos contornos?
      for (const [p, r] of ind.largos) if (toca(q, p, r)) return true;
      const i = Math.floor(q[0] / T), j = Math.floor(q[1] / T);
      for (let a = i - 1; a <= i + 1; a++) {
        for (let b = j - 1; b <= j + 1; b++) {
          const c = ind.celdas.get(a + "," + b);
          if (c) for (const [p, r] of c) if (toca(q, p, r)) return true;
        }
      }
      return false;
    };
    const sobre = (q, r, ind) => cerca(q, ind) && cerca(r, ind) && cerca([(q[0] + r[0]) / 2, (q[1] + r[1]) / 2], ind);
    // Un índice por pieza sin encajes, y uno por pieza de cada manera: se arman una vez.
    const deBase = {}, deManera = new Map();
    const antesDe = (de) => deBase[de] || (deBase[de] = indice(sinEncajes[de] || []));
    const enManera = (x, de) => {
      if (!deManera.has(x)) deManera.set(x, {});
      const m = deManera.get(x);
      return m[de] || (m[de] = indice(x.filter((y) => y.de === de).flatMap((y) => y.anillos)));
    };
    const foco = {};
    const marcas = ms.map((s) => {
      if (!s) return null;
      const otras = hechas.filter((x) => x !== s), suyas = {};
      for (const z of s) {
        const antes = antesDe(z.de), aros = otras.map((x) => enManera(x, z.de));
        const tramos = [];
        for (const a of z.anillos) {
          const N = a.length;
          const propio = a.map((q, k) => {
            const r = a[(k + 1) % N];
            return !sobre(q, r, antes) && !aros.every((o) => sobre(q, r, o));
          });
          const parte = propio.indexOf(false);
          if (parte < 0) { tramos.push([...a, a[0]]); continue; }          // el anillo entero es de esta manera: una caja
          let tramo = null;
          for (let k = 1; k <= N; k++) {
            const n = (parte + k) % N;
            if (propio[n]) { if (!tramo) tramo = [a[n]]; tramo.push(a[(n + 1) % N]); continue; }
            if (tramo) tramos.push(tramo);
            tramo = null;
          }
          if (tramo) tramos.push(tramo);
        }
        if (!tramos.length) continue;
        suyas[z.id] = [...(suyas[z.id] || []), ...tramos];
        foco[z.de] = [...(foco[z.de] || []), ...tramos.flat()];
      }
      return suyas;
    });
    const focos = ms.map((s) => (s ? Object.fromEntries(s.filter((z) => foco[z.de]).map((z) => [z.id, foco[z.de]])) : null));
    return { marcas, focos };
  };

  globalThis.TallaEncajes = En;
  if (typeof module !== "undefined" && module.exports) module.exports = En;
})();
