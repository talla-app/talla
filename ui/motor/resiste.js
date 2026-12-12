// ¿Esto aguanta? La tercera capa de validación de Talla, y la que separa un dibujo bonito de un mueble.
//
// Las otras dos revisan el formato (bin/receta_formato.py) y que las piezas encajen (armable.js). Las dos pueden pasar con un
// banco que se parte cuando alguien se sienta: encajar no es aguantar. Aquí se calcula.
//
// Qué se calcula, y cómo:
//   · Se busca cada tablero horizontal que recibe peso (el asiento, la cubierta, la repisa) y qué lo sostiene.
//   · La luz es el hueco libre más grande entre dos apoyos, medido entre sus caras interiores.
//   · El tablero trabaja como viga simplemente apoyada con la carga al medio, que es el peor caso de alguien sentándose:
//       flecha  f = P·L³ / (48·E·I)        tensión  σ = M·c / I,  con M = P·L/4
//     donde I = b·h³/12 del tablero, MÁS la de cada faldón o travesaño que vaya pegado debajo y a lo largo de la luz. Un
//     faldón de 15 × 100 de canto aporta quince veces más que el tablero de 300 × 15 acostado: por eso los muebles los llevan.
//   · También se revisa el vuelco: algo alto y angosto se cae de lado aunque ninguna pieza se rompa. Se mide dónde se
//     apoya de verdad (el polígono que envuelve lo que toca el suelo, no la caja de las piezas que lo tocan) y dónde cae
//     su peso (el centro de masa, con el peso de cada material). Una tabla parada de canto se apoya en su grueso, esté
//     girada como esté, y un peso que cae fuera del apoyo se cae solo.
//   · Y que el proyecto sea una sola cosa: se arman los grupos de piezas que se tocan, y un grupo que no llega al suelo
//     está en el aire. Una pantalla dibujada 300 mm sobre su base, sin nada entre las dos, pasaba todas las revisiones.
//
// Lo que esto NO es: un cálculo de ingeniería estructural firmado. Son fórmulas de viga y valores de manual, a propósito
// conservadores, sin medir nada en el material que vas a comprar. El MDF además fluye: una repisa cargada meses se queda
// pandeada aunque nunca se haya pasado de la tensión de un día. Por eso el límite de flecha es severo y el de tensión lleva
// factor 4. Sirve para parar una barbaridad, no para certificar nada, y la interfaz lo dice.
//
// Expone globalThis.TallaResiste. En Node: require("ui/motor/geometria.js"), cuerpos.js y armable.js primero. Sin
// cuerpos.js el vuelco no cuenta los extras (una barra, un tubo) ni los calados: solo las piezas, y no se revisa si
// alguna queda en el aire.
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const A = globalThis.TallaArmable;
  const R = {};

  /**
   * Valores de manual para tableros de 15–18 mm, conservadores. `E` es el módulo de elasticidad en MPa (N/mm²) y `rotura` el
   * módulo de rotura en MPa; la tensión que se deja pasar es `rotura / seguridad`.
   * No están medidos en el material de nadie: una plancha de MDF barata rinde menos que la del manual.
   */
  R.MATERIALES = {
    mdf: { E: 3000, rotura: 20, seguridad: 4, fluye: true },
    terciado: { E: 7000, rotura: 30, seguridad: 4 },
    pino: { E: 8000, rotura: 40, seguridad: 4 },
    nativa: { E: 11000, rotura: 70, seguridad: 4 },
    acrilico: { E: 3000, rotura: 70, seguridad: 6 },          // quebradizo: se raja de golpe, sin avisar
    pvc: { E: 900, rotura: 15, seguridad: 4, fluye: true },   // espumado: liviano y blando
    policarbonato: { E: 2300, rotura: 60, seguridad: 4 },
    "aluminio-compuesto": { E: 25000, rotura: 50, seguridad: 4 },
  };

  /**
   * Qué peso aguanta cada tipo de objeto, en newton (10 N ≈ 1 kg), y dónde.
   * `punto`: una persona o una cosa al medio, que es el peor caso. `metro`: carga repartida, en N por metro de luz.
   * Un tipo que no está aquí no se calcula: una lámpara o un trofeo no reciben peso, y decir que «aguanta» sería mentira.
   */
  R.CARGAS = {
    silla: { punto: 1000, que: "alguien sentado" },
    banco: { punto: 1000, que: "alguien sentado" },
    piso: { punto: 1000, que: "alguien sentado" },
    sitial: { punto: 1000, que: "alguien sentado" },
    "piso-bar": { punto: 1000, que: "alguien sentado" },
    banca: { punto: 1000, que: "alguien sentado" },
    sofa: { punto: 1200, que: "alguien sentado" },
    cama: { punto: 1500, que: "alguien acostado" },
    mesa: { punto: 500, que: "lo que pongas encima" },
    "mesa-centro": { punto: 500, que: "lo que pongas encima" },
    "mesa-lateral": { punto: 200, que: "lo que pongas encima" },
    "mesa-terraza": { punto: 500, que: "lo que pongas encima" },
    escritorio: { punto: 500, que: "lo que pongas encima" },
    velador: { punto: 200, que: "lo que pongas encima" },
    repisa: { metro: 250, que: "libros" },
    estante: { metro: 250, que: "libros" },
    mueble: { punto: 400, que: "lo que pongas encima" },
    soporte: { punto: 150, que: "lo que sostiene" },
    maceta: { punto: 250, que: "la tierra mojada" },
    // Los juegos. Sobre la base de baile se salta: va con tres veces lo de una persona sentada. Es una decisión de Talla,
    // no una medición. El control recibe las manos y los antebrazos de quien juega. Los otros tres no llevan carga: en un
    // arcade de sobremesa las manos van en el panel de control, que va inclinado y este motor solo calcula tableros
    // horizontales; el taca taca de mesa y el tablero de juego se apoyan enteros en una mesa.
    "base-de-baile": { punto: 3000, que: "alguien que salta" },
    "control-arcade": { punto: 300, que: "las manos al jugar" },
    // La tele y la música. Son decisiones de Talla, con margen sobre lo que pesa lo que va encima: una tele de 75" pesa
    // 32 kg con su pie, un amplificador 12 kg, y un metro de discos unos 65 kg, que es 2,6 veces lo de los libros. De dónde
    // sale cada número lo dice bin/receta_formato.py → CARGA_MUSICA, que se lo dice a la IA con los mismos kilos.
    "mueble-tv": { punto: 500, que: "la tele" },
    "mueble-vinilos": { metro: 650, que: "discos" },
    "rack-audio": { punto: 300, que: "un equipo" },
    "pedestal-parlante": { punto: 200, que: "el parlante" },
  };

  //: Cuánto se puede hundir un tablero: la luz dividida por esto. Más que esto y se ve a simple vista, aunque no se rompa.
  R.FLECHA = { avisa: 300, bloquea: 150 };
  //: Alto dividido por lo más angosto de lo que toca el suelo: más que esto y se cae de lado. La misma proporción se mide
  //: con el peso: la altura del centro de masa dividida por lo que le falta para salir de su apoyo. En una caja pareja
  //: parada derecha las dos cuentas dan lo mismo.
  R.VUELCO = { avisa: 3.5, bloquea: 5 };
  //: Hasta este alto, en mm, la primera cuenta no se hace: algo bajo se mide solo por su peso.
  R.BAJO = 150;
  //: Cuánto pesa cada material, en kg/m³. Son valores de manual, sin medir. Para el vuelco importa la proporción entre
  //: los materiales de un mismo proyecto: una pantalla de acrílico pesa el doble que la misma en terciado, y una barra de
  //: acero, trece veces más. Lo que se compra hecho (la ampolleta, el portalámparas, un parlante) no se cuenta.
  R.DENSIDAD = {
    mdf: 750, terciado: 600, pino: 500, nativa: 650, acrilico: 1190, pvc: 550, policarbonato: 1200, "aluminio-compuesto": 1350,
    acero: 7850, aluminio: 2700, bronce: 8800, madera: 600,
  };
  //: Un material que no está en la lista pesa como una madera cualquiera.
  R.DENSIDAD_OTRO = 650;
  //: Lo que cuelga de la pared o del techo no se para en nada: no se vuelca, y no se le pregunta. Sin esto un espejo de
  //: un metro «se paraba» en sus 15 mm de canto y quedaba bloqueado. Lo mismo que «cuelga» en bin/receta_formato.py → TIPOS.
  R.CUELGAN = ["repisa", "lampara-techo", "aplique", "espejo", "reloj"];
  //: Lo que a veces se para solo y a veces se fija, se cuelga o se guarda acostado (un letrero, un adorno, una tabla de
  //: cocina): Talla no sabe cuál es, así que el vuelco se dice y no bloquea. Un repuesto va fijo a otra cosa: una
  //: escuadra alta y angosta no se para sola, se atornilla.
  R.SE_FIJAN = ["letrero", "decoracion", "pieza", "utensilio", "juguete", "repuesto"];
  const TOL = 1.5;        // mm de juego para decir que dos piezas se tocan

  const malo = (frase, valores, gravedad) => ({ frase, valores: valores || {}, gravedad: gravedad || "aviso" });
  /** La frase en español ya armada: para las pruebas y para quien no traduce. */
  R.texto = (p) => String(p.frase).replace(/\{(\w+)\}/g, (_, k) => (k in p.valores ? p.valores[k] : `{${k}}`));

  const num = (x, d) => Math.round(x * Math.pow(10, d || 0)) / Math.pow(10, d || 0);

  /** Los cuerpos del conjunto, cada uno con su caja en el espacio del mueble. */
  function cuerpos(receta) {
    const porId = new Map(receta.piezas.map((p) => [p.id, p]));
    const fuera = [];
    for (const e of receta.ensamble || []) {
      const p = porId.get(e.pieza);
      if (!p) continue;
      // Cada pieza con su material y su grueso: en una lámpara, la base de terciado y la pantalla de acrílico.
      const md = G.materialDe(receta, p), grueso = md.grueso || receta.material.grueso;
      const caja = A.caja(p, grueso, e.pos, e.rot);
      const lado = [caja.max[0] - caja.min[0], caja.max[1] - caja.min[1], caja.max[2] - caja.min[2]];
      // Una pieza plana tiene un lado del grueso de su material: el eje donde pasa eso dice cómo está puesta.
      const plano = lado.findIndex((v) => Math.abs(v - grueso) < TOL);
      fuera.push({ e, pieza: p, caja, lado, plano, horizontal: plano === 2, grueso, tipo: md.tipo || receta.material.tipo });
    }
    return fuera;
  }

  // ── El equilibrio: dónde se apoya de verdad y dónde cae su peso ────────────────────────────────────────────────────

  /** El área (con signo) y el centro de un polígono cerrado: la fórmula del cordón. null si no encierra nada. */
  function centroDe(pts) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0, n = pts.length; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n], k = p[0] * q[1] - q[0] * p[1];
      a += k;
      cx += (p[0] + q[0]) * k;
      cy += (p[1] + q[1]) * k;
    }
    a /= 2;
    return Math.abs(a) < 1e-9 ? null : { area: a, c: [cx / (6 * a), cy / (6 * a)] };
  }

  const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  /** El polígono convexo que envuelve unos puntos del plano, en sentido antihorario (la cadena monótona de Andrew). */
  function envolvente(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (p.length < 3) return p;
    const media = (orden) => {
      const h = [];
      for (const q of orden) {
        while (h.length >= 2 && cruz(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop();
        h.push(q);
      }
      h.pop();
      return h;
    };
    return media(p).concat(media(p.slice().reverse()));
  }

  /** Lo más angosto de un polígono convexo, se mida por donde se mida. Una línea o un punto miden 0. */
  function anchoDe(h) {
    if (h.length < 3) return 0;
    let menor = Infinity;
    for (let i = 0; i < h.length; i++) {
      const a = h[i], b = h[(i + 1) % h.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 1e-9) continue;
      let lejos = 0;
      for (const p of h) lejos = Math.max(lejos, cruz(a, b, p) / l);
      menor = Math.min(menor, lejos);
    }
    return Number.isFinite(menor) ? menor : 0;
  }

  /** Cuánto le falta al punto `c` para salir del polígono convexo `h` (antihorario). Negativo: ya está fuera. */
  function margenDe(h, c) {
    if (!h.length) return -Infinity;
    if (h.length < 3) {
      // Una línea o un punto: no hay un adentro. Lo que falta es la distancia a esa línea, hacia afuera.
      const a = h[0], b = h[h.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      const k = l2 > 0 ? Math.max(0, Math.min(1, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / l2)) : 0;
      return -Math.hypot(c[0] - (a[0] + k * dx), c[1] - (a[1] + k * dy));
    }
    let m = Infinity;
    for (let i = 0; i < h.length; i++) {
      const a = h[i], b = h[(i + 1) % h.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 1e-9) continue;
      m = Math.min(m, cruz(a, b, c) / l);
    }
    return m;
  }

  /**
   * Lo que pesa y se apoya: las piezas y los extras de la receta, cada copia en su lugar. Los cuerpos sueltos de una
   * muestra (la pared de donde cuelga una repisa, un tornillo) no son del proyecto y no cuentan.
   */
  function solidos(receta) {
    const C = globalThis.TallaCuerpos;
    const piezas = new Map(receta.piezas.filter((p) => p && p.id).map((p) => [p.id, p]));
    const extras = new Map((Array.isArray(receta.extras) ? receta.extras : []).filter((x) => x && x.id).map((x) => [x.id, x]));
    const fuera = [];
    for (const e of receta.ensamble || []) {
      if (!e || !Array.isArray(e.pos)) continue;
      const p = piezas.get(e.pieza);
      if (p) {
        const md = G.materialDe(receta, p);
        // Una muestra de la interfaz pone el grueso directo en la pieza (un tallo de 250 mm): se respeta, como en cuerpos.js.
        fuera.push({ id: p.id, cnc: true, contorno: p.contorno, huecos: C ? C.huecosDe(p) : p.huecos || [],
          grueso: p.grueso > 0 ? p.grueso : md.grueso || receta.material.grueso, pos: e.pos, rot: e.rot,
          material: md.clave ? md.tipo : p.material || md.tipo || receta.material.tipo });
        continue;
      }
      const x = extras.get(e.pieza), s = x && C && C.seccion(x.forma, x.medidas);
      if (s && x.largo > 0) {
        fuera.push({ id: x.id, cnc: false, contorno: s.contorno, huecos: s.huecos, grueso: x.largo, pos: e.pos, rot: e.rot, material: x.material });
      }
    }
    return fuera;
  }

  /**
   * Cómo se para el proyecto, en mm: {alto, apoyo, ancho, centro, altura, margen}. null si no hay nada que medir.
   *   · apoyo   el polígono que envuelve lo que toca el suelo de verdad: los puntos de cada pieza que quedan abajo, no
   *             la caja de las piezas que lo tocan. Una tabla de canto girada 45° sigue apoyada en su grueso;
   *   · ancho   lo más angosto de ese polígono;
   *   · centro  el centro de masa, con lo que pesa cada material, y `altura` la suya sobre el suelo;
   *   · margen  cuánto le falta al centro de masa, visto desde arriba, para salir del apoyo. Negativo: ya está fuera.
   * Nunca lanza.
   */
  R.equilibrio = function (receta) {
    try {
      if (!receta || !receta.material || !Array.isArray(receta.piezas)) return null;
      const ss = solidos(receta);
      let suelo = Infinity, arriba = -Infinity, masa = 0;
      const centro = [0, 0, 0];
      for (const s of ss) {
        const afuera = G.leerContorno(s.contorno);
        s.puntos = [];
        for (const q of afuera) {
          for (const z of [0, s.grueso]) {
            const g = A.puntoGlobal(q, z, s.pos, s.rot);
            s.puntos.push(g);
            if (g[2] < suelo) suelo = g[2];
            if (g[2] > arriba) arriba = g[2];
          }
        }
        // Lo que pesa: el área de su forma sin los huecos, por lo que se estira, por lo que pesa su material.
        const c = centroDe(afuera);
        if (!c) continue;
        let area = Math.abs(c.area), x = c.c[0] * area, y = c.c[1] * area;
        for (const h of s.huecos || []) {
          const ch = centroDe(G.leerContorno(h));
          if (!ch) continue;
          const a = Math.abs(ch.area);
          area -= a;
          x -= ch.c[0] * a;
          y -= ch.c[1] * a;
        }
        if (!(area > 0)) continue;
        const m = area * s.grueso * (R.DENSIDAD[s.material] || R.DENSIDAD_OTRO);
        const g = A.puntoGlobal([x / area, y / area], s.grueso / 2, s.pos, s.rot);
        masa += m;
        for (let i = 0; i < 3; i++) centro[i] += g[i] * m;
      }
      if (!(masa > 0) || !Number.isFinite(suelo) || !centro.every(Number.isFinite)) return null;
      for (let i = 0; i < 3; i++) centro[i] /= masa;
      const tocan = [];
      for (const s of ss) for (const g of s.puntos) if (g[2] < suelo + TOL) tocan.push([g[0], g[1]]);
      const apoyo = envolvente(tocan);
      return { alto: arriba - suelo, apoyo, ancho: anchoDe(apoyo), centro, altura: centro[2] - suelo, margen: margenDe(apoyo, centro) };
    } catch (_) {
      return null;
    }
  };

  // ── ¿Es una sola cosa? Nada queda en el aire ───────────────────────────────────────────────────────────────────────

  //: A cuánto, en mm, dos piezas todavía se tocan. Lo mismo que TOCA en bin/receta_formato.py, que va al pedido.
  R.TOCA = TOL;
  //: A cuánto, en mm, una pieza que no toca a otra todavía puede estar sostenida por un herraje comprado: una puerta en
  //: sus bisagras, un cajón en sus correderas, una pantalla en su portalámparas. Hasta ahí se avisa; más lejos bloquea.
  //: Es una decisión de Talla, criterio de taller: no sale de la hoja de datos de ningún herraje. Lo mismo que CERCA en
  //: bin/receta_formato.py, que va al pedido.
  R.CERCA = 25;
  //: Donde una pieza suelta puede ser normal: lo que cuelga (lo une la pared, el techo o un cable), lo que a veces se
  //: fija o se guarda acostado, y un tablero de juego con sus fichas. Ahí se dice y no bloquea.
  R.SUELTAS = [...R.CUELGAN, ...R.SE_FIJAN, "tablero-de-juego"];
  //: Cada cuántos mm se toma un punto en un canto recto para preguntar si toca a otra pieza: el grueso de la pieza más
  //: delgada, entre `min` y `max`. Dos piezas vecinas que así no se tocan se miran otra vez con un punto cada `fino`.
  R.PASO = { min: 3, max: 12, fino: 1.5 };

  /**
   * Los puntos de un sólido donde se pregunta si toca a otro, ya en el espacio del mueble: cada vértice de su forma y de
   * sus huecos y, en los tramos largos, uno cada `paso` mm. En sus dos caras.
   */
  function puntosDe(s, paso) {
    const fuera = [];
    for (const an of s.anillos) {
      for (let i = 0; i < an.length; i++) {
        const p = an[i], q = an[(i + 1) % an.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / paso));
        for (let k = 0; k < n; k++) {
          const l = [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n];
          fuera.push(s.aGlobal(l, 0), s.aGlobal(l, s.grueso));
        }
      }
    }
    return fuera;
  }

  /** ¿El punto `g` (en el espacio del mueble) queda en el material del sólido `b`, o a `tol` mm de él? */
  function loToca(b, g, C, tol) {
    const l = C.puntoLocal(g, b.pos, b.rot);
    if (l[2] < -tol || l[2] > b.grueso + tol) return false;
    if (l[0] < b.caja2[0] - tol || l[0] > b.caja2[2] + tol || l[1] < b.caja2[1] - tol || l[1] > b.caja2[3] + tol) return false;
    if (b.en(l) && !b.enHuecos.some((h) => h(l))) return true;
    // Fuera del material (o dentro de un hueco): ¿a `tol` de alguno de sus bordes?
    for (const an of b.anillos) {
      for (let i = 0; i < an.length; i++) {
        const a = an[i], q = an[(i + 1) % an.length], dx = q[0] - a[0], dy = q[1] - a[1], l2 = dx * dx + dy * dy;
        const k = l2 > 0 ? Math.max(0, Math.min(1, ((l[0] - a[0]) * dx + (l[1] - a[1]) * dy) / l2)) : 0;
        if (Math.hypot(l[0] - (a[0] + k * dx), l[1] - (a[1] + k * dy)) <= tol) return true;
      }
    }
    return false;
  }

  /**
   * ¿Dos sólidos quedan a `tol` mm o menos? Un punto de uno queda en el material del otro, o a `tol` de él. Con R.TOCA es
   * «se tocan»; con R.CERCA, «uno puede sostener al otro con un herraje».
   */
  function seTocan(a, b, C, tol) {
    for (let i = 0; i < 3; i++) if (a.min[i] > b.max[i] + tol || b.min[i] > a.max[i] + tol) return false;
    const alcanza = (p, o) => p[0] >= o.min[0] - tol && p[0] <= o.max[0] + tol && p[1] >= o.min[1] - tol && p[1] <= o.max[1] + tol &&
      p[2] >= o.min[2] - tol && p[2] <= o.max[2] + tol;
    const alguno = (pts, o) => pts.some((p) => alcanza(p, o) && loToca(o, p, C, tol));
    if (alguno(a.puntos, b) || alguno(b.puntos, a)) return true;
    // Con una distancia más grande que el paso de los puntos no hace falta mirar más fino.
    if (tol > R.PASO.max) return false;
    // Vecinas que no se tocaron con el paso de siempre: se pregunta de nuevo con puntos más juntos, solo en este par.
    a.finos = a.finos || puntosDe(a, R.PASO.fino);
    b.finos = b.finos || puntosDe(b, R.PASO.fino);
    return alguno(a.finos, b) || alguno(b.finos, a);
  }

  /**
   * Los grupos de piezas y extras que se tocan entre sí, del más grande al más chico: [{piezas: [id, …], pisa, cerca}].
   * `pisa` dice si el grupo llega al suelo (lo más bajo del proyecto). Un proyecto bien armado es un solo grupo. De un
   * grupo que no llega al suelo, `cerca` dice si queda a R.CERCA o menos de uno que sí llega (o de otro que queda cerca
   * de uno que llega): ahí lo puede sostener un herraje comprado.
   * null si no hay cómo medirlo (falta cuerpos.js, o la receta no se entiende). Nunca lanza.
   */
  R.grupos = function (receta) {
    try {
      const C = globalThis.TallaCuerpos;
      if (!C || !receta || !receta.material || !Array.isArray(receta.piezas)) return null;
      const ss = solidos(receta);
      if (!ss.length) return null;
      const delgada = Math.min(...ss.filter((s) => s.cnc).map((s) => s.grueso));
      const paso = Math.max(R.PASO.min, Math.min(R.PASO.max, Number.isFinite(delgada) ? delgada : R.PASO.max));
      let suelo = Infinity;
      for (const s of ss) {
        const afuera = G.leerContorno(s.contorno), hs = (s.huecos || []).map((h) => G.leerContorno(h));
        s.anillos = [afuera, ...hs];
        s.aGlobal = C.aGlobal(s.pos, s.rot);
        s.en = G.dentroDe(afuera);
        s.enHuecos = hs.map((h) => G.dentroDe(h));
        s.caja2 = [Infinity, Infinity, -Infinity, -Infinity];
        for (const p of afuera) {
          s.caja2 = [Math.min(s.caja2[0], p[0]), Math.min(s.caja2[1], p[1]), Math.max(s.caja2[2], p[0]), Math.max(s.caja2[3], p[1])];
        }
        s.puntos = puntosDe(s, paso);
        s.min = [Infinity, Infinity, Infinity];
        s.max = [-Infinity, -Infinity, -Infinity];
        for (const g of s.puntos) {
          for (let i = 0; i < 3; i++) {
            if (g[i] < s.min[i]) s.min[i] = g[i];
            if (g[i] > s.max[i]) s.max[i] = g[i];
          }
        }
        if (!s.puntos.length || !s.min.every(Number.isFinite)) return null;
        suelo = Math.min(suelo, s.min[2]);
      }
      const jefe = ss.map((_, i) => i);
      const de = (i) => {
        while (jefe[i] !== i) { jefe[i] = jefe[jefe[i]]; i = jefe[i]; }
        return i;
      };
      for (let i = 0; i < ss.length; i++) {
        for (let j = i + 1; j < ss.length; j++) if (de(i) !== de(j) && seTocan(ss[i], ss[j], C, R.TOCA)) jefe[de(i)] = de(j);
      }
      const gs = new Map();
      ss.forEach((s, i) => {
        const k = de(i);
        if (!gs.has(k)) gs.set(k, { piezas: [], pisa: false, cerca: false, de: k });
        gs.get(k).piezas.push(s.id);
        if (s.min[2] < suelo + TOL) gs.get(k).pisa = true;
      });
      // Solo si algún grupo no llega al suelo: ¿queda cerca de uno que sí? Los grupos que quedan a R.CERCA se juntan en
      // «vecindades», y una vecindad con un grupo que pisa sostiene a los demás.
      if ([...gs.values()].some((g) => !g.pisa)) {
        const vecino = ss.map((_, i) => de(i));
        const dv = (i) => {
          while (vecino[i] !== i) { vecino[i] = vecino[vecino[i]]; i = vecino[i]; }
          return i;
        };
        for (let i = 0; i < ss.length; i++) {
          for (let j = i + 1; j < ss.length; j++) if (dv(i) !== dv(j) && seTocan(ss[i], ss[j], C, R.CERCA)) vecino[dv(i)] = dv(j);
        }
        const firmes = new Set();
        ss.forEach((_, i) => { if (gs.get(de(i)).pisa) firmes.add(dv(i)); });
        ss.forEach((_, i) => { if (!gs.get(de(i)).pisa && firmes.has(dv(i))) gs.get(de(i)).cerca = true; });
      }
      return [...gs.values()].sort((a, b) => b.piezas.length - a.piezas.length).map(({ piezas, pisa, cerca }) => ({ piezas, pisa, cerca }));
    } catch (_) {
      return null;
    }
  };

  const pisa = (a, b, i, j) =>
    a.caja.min[i] < b.caja.max[i] - TOL && b.caja.min[i] < a.caja.max[i] - TOL &&
    a.caja.min[j] < b.caja.max[j] - TOL && b.caja.min[j] < a.caja.max[j] - TOL;

  /**
   * La luz libre más grande bajo un tablero: se proyectan los apoyos sobre el eje largo y se busca el hueco mayor entre ellos.
   * Devuelve {luz, eje, apoyos, volado} en mm. `volado` es lo que sobresale después del último apoyo, que trabaja distinto.
   */
  function luzDe(tablero, apoyos) {
    const eje = tablero.lado[0] >= tablero.lado[1] ? 0 : 1;
    const bordes = apoyos.map((s) => [Math.max(s.caja.min[eje], tablero.caja.min[eje]),
                                      Math.min(s.caja.max[eje], tablero.caja.max[eje])])
      .sort((a, b) => a[0] - b[0]);
    if (!bordes.length) return { luz: tablero.lado[eje], eje, apoyos: 0, volado: 0 };
    // Apoyos que se tocan entre sí cuentan como uno solo.
    const juntos = [bordes[0].slice()];
    for (const b of bordes.slice(1)) {
      const u = juntos[juntos.length - 1];
      if (b[0] <= u[1] + TOL) u[1] = Math.max(u[1], b[1]);
      else juntos.push(b.slice());
    }
    let luz = 0;
    for (let i = 1; i < juntos.length; i++) luz = Math.max(luz, juntos[i][0] - juntos[i - 1][1]);
    const volado = Math.max(juntos[0][0] - tablero.caja.min[eje], tablero.caja.max[eje] - juntos[juntos.length - 1][1]);
    // Con un solo apoyo no hay luz entre apoyos: lo que manda es el volado, y trabaja el doble de mal.
    if (juntos.length === 1) luz = volado * 2;
    // Entre qué dos apoyos queda esa luz: ahí, al medio, es donde más trabaja el tablero.
    let tramo = null;
    for (let i = 1; i < juntos.length; i++) if (juntos[i][0] - juntos[i - 1][1] === luz) tramo = [juntos[i - 1][1], juntos[i][0]];
    return { luz, eje, apoyos: juntos.length, volado, tramo };
  }

  /**
   * Cuánto del ancho del tablero está calado, en el peor lugar: {quita, donde}.
   *
   * Un hueco o un calado le saca madera a la sección. Cuánto importa depende de dónde esté: al medio de la luz el tablero
   * trabaja entero, y sobre un apoyo casi nada. Por eso cada corte a lo ancho se pesa con lo que trabaja ahí (de 0 sobre el
   * apoyo a 1 al medio), y manda el peor. Con un solo apoyo no se sabe dónde trabaja más: se toma todo como el medio.
   * `quita` es en mm de ancho, ya pesado. Cuenta los huecos de los encajes y los calados de la capa creativa.
   */
  function calado(tablero, eje, tramo) {
    const C = globalThis.TallaCuerpos, G = globalThis.TallaGeo;
    const nada = { quita: 0, donde: 0 };
    if (!C || !G) return nada;
    const vacios = (C.huecosDe ? C.huecosDe(tablero.pieza) : tablero.pieza.huecos || [])
      .map((h) => G.leerContorno(h).map((q) => C.puntoGlobal(q, 0, tablero.e.pos, tablero.e.rot)));
    if (!vacios.length) return nada;
    const otro = eje === 0 ? 1 : 0;
    const desde = tablero.caja.min[eje], hasta = tablero.caja.max[eje];
    const paso = Math.max(1, (hasta - desde) / 240);
    let peor = nada;
    for (let s = desde + paso / 2; s < hasta; s += paso) {
      let peso = 1;
      if (tramo) {
        if (s <= tramo[0] || s >= tramo[1]) continue;                  // sobre un apoyo o en el volado
        const u = (s - tramo[0]) / (tramo[1] - tramo[0]);
        peso = 1 - Math.abs(2 * u - 1);                                // el momento de una carga al medio: un triángulo
      }
      let ancho = 0;
      for (const v of vacios) {
        const cortes = [];
        for (let i = 0; i < v.length; i++) {
          const a = v[i], b = v[(i + 1) % v.length];
          if ((a[eje] > s) !== (b[eje] > s)) cortes.push(a[otro] + ((s - a[eje]) / (b[eje] - a[eje])) * (b[otro] - a[otro]));
        }
        cortes.sort((x, y) => x - y);
        for (let i = 0; i + 1 < cortes.length; i += 2) ancho += cortes[i + 1] - cortes[i];
      }
      if (ancho * peso > peor.quita) peor = { quita: ancho * peso, donde: s };
    }
    return peor;
  }

  /**
   * El momento de inercia del tablero más el de cada faldón que va debajo y a lo largo de la luz, en mm⁴. Cada faldón, con
   * su propio grueso: puede ser de otro material.
   */
  function inercia(tablero, refuerzos, grueso, eje, quita) {
    // Lo ancho del tablero, perpendicular a la luz, menos lo que le sacan los huecos y los calados en el peor lugar.
    const ancho = Math.max(0, tablero.lado[eje === 0 ? 1 : 0] - (quita || 0));
    let I = (ancho * Math.pow(grueso, 3)) / 12;
    let canto = grueso / 2;
    for (const f of refuerzos) {
      const alto = f.lado[2];
      I += ((f.grueso || grueso) * Math.pow(alto, 3)) / 12;   // sin contar que van pegados: queda del lado seguro
      canto = Math.max(canto, alto / 2);
    }
    return { I, canto };
  }

  /**
   * Lista de problemas (vacía si aguanta). Cada uno es {frase, valores, gravedad}: "bloquea" no se puede cortar así,
   * "aviso" se puede pero hay que saberlo. Nunca lanza.
   * `R.calculo(receta)` da los números por tablero, para mostrarlos en pantalla.
   */
  R.revisar = function (receta) {
    return R.calculo(receta).problemas;
  };

  R.calculo = function (receta) {
    const vacio = { tipo: null, carga: null, tableros: [], problemas: [] };
    try {
      if (!receta || !receta.material || !Array.isArray(receta.piezas)) return vacio;
      const mat = R.MATERIALES[receta.material.tipo];
      const grueso = receta.material.grueso;
      const tipo = receta.tipo || receta.categoria;
      const carga = R.CARGAS[tipo];
      const cs = cuerpos(receta);
      if (!cs.length || !mat || !grueso) return vacio;
      const problemas = [];

      // ── Vuelco: dónde se apoya de verdad y dónde cae su peso ──
      const eq = R.CUELGAN.includes(tipo) ? null : R.equilibrio(receta);
      if (eq) {
        // Lo que a veces se fija o se guarda acostado (R.SE_FIJAN) se dice y no bloquea.
        const cuanto = (grave) => (grave && !R.SE_FIJAN.includes(tipo) ? "bloquea" : "aviso");
        const grado = (x) => (x > R.VUELCO.bloquea ? 2 : x > R.VUELCO.avisa ? 1 : 0);
        if (eq.ancho < TOL) {
          problemas.push(malo("se apoya solo en una línea o en un punto: no se para solo", {}, cuanto(true)));
        } else if (eq.margen <= 0) {
          problemas.push(malo("su peso cae {fuera} mm fuera de lo que toca el suelo: se cae solo",
            { fuera: num(-eq.margen) }, cuanto(true)));
        } else {
          // Dos cuentas con la misma vara: la forma (alto contra lo más angosto del apoyo) y el peso (la altura del centro
          // de masa contra lo que le falta para salir del apoyo). Se dice la más grave, y con la misma gravedad, la de la forma.
          const forma = eq.alto > R.BAJO ? grado(eq.alto / eq.ancho) : 0;
          const peso = grado(eq.altura / eq.margen);
          if (forma && forma >= peso) {
            problemas.push(malo("mide {alto} mm de alto y se para en {base} mm: se va de lado con un empujón",
              { alto: num(eq.alto), base: num(eq.ancho) }, cuanto(forma === 2)));
          } else if (peso) {
            problemas.push(malo(
              "su peso queda a {margen} mm de la orilla de lo que toca el suelo y a {altura} mm de alto: se va de lado con un empujón",
              { margen: num(eq.margen), altura: num(eq.altura) }, cuanto(peso === 2)));
          }
        }
      }

      // ── Nada queda en el aire: cada grupo de piezas que se tocan llega al suelo ──
      // Lejos de todo bloquea. A R.CERCA o menos de lo que sí llega al suelo, la puede sostener un herraje comprado (una
      // bisagra, una corredera): se dice y no bloquea, porque Talla no sabe qué herrajes lleva el proyecto.
      for (const g of (R.grupos(receta) || []).filter((x) => !x.pisa)) {
        const una = g.piezas.length === 1, datos = una ? { pieza: g.piezas[0] } : { pieza: g.piezas[0], n: g.piezas.length - 1 };
        if (g.cerca) {
          problemas.push(una
            ? malo("«{pieza}» no toca ninguna otra pieza: la tiene que sostener un herraje que no está en la receta", datos, "aviso")
            : malo("«{pieza}» y {n} más no tocan el resto del proyecto: las tiene que sostener un herraje que no está en la receta", datos, "aviso"));
          continue;
        }
        const cuanto = R.SUELTAS.includes(tipo) ? "aviso" : "bloquea";
        problemas.push(una
          ? malo("«{pieza}» queda en el aire: no la sostiene nada", datos, cuanto)
          : malo("«{pieza}» y {n} más quedan en el aire: no las sostiene nada", datos, cuanto));
      }

      if (!carga) return { tipo, carga: null, tableros: [], problemas };

      // ── Cada tablero horizontal que recibe peso ──
      const tableros = [];
      for (const t of cs.filter((c) => c.horizontal)) {
        const grueso = t.grueso;
        // Lo que llega por abajo: una pieza que arranca más abajo que el tablero, sube hasta tocarle la cara de abajo y le pisa
        // la huella. No se exige que termine justo ahí: una espiga que atraviesa el tablero y asoma arriba sigue siendo lo que
        // lo sostiene, y la caja envolvente de ese lateral pasa de largo.
        const debajo = cs.filter((o) => o !== t && o.caja.min[2] < t.caja.min[2] - TOL
          && o.caja.max[2] >= t.caja.min[2] - TOL && pisa(t, o, 0, 1));
        if (!debajo.length) continue;                        // un tablero que no se apoya en nada no es la superficie de uso
        const ejeLargo = t.lado[0] >= t.lado[1] ? 0 : 1;
        // Un faldón o travesaño corre a lo largo del tablero, de canto y por debajo. No es un apoyo: es parte de la viga, y es
        // lo que de verdad aguanta. Un faldón de 15 × 100 de canto aporta quince veces más que el tablero acostado.
        const alturaBajo = (o) => Math.min(o.lado[2], t.caja.min[2] - o.caja.min[2]);
        const refuerzos = debajo.filter((o) => !o.horizontal && o.lado[ejeLargo] > t.lado[ejeLargo] * 0.6
          && alturaBajo(o) > grueso * 1.5);
        const apoyos = debajo.filter((o) => !refuerzos.includes(o));
        if (!apoyos.length) continue;                        // sin nada que llegue al suelo no hay luz que medir
        const { luz, eje, volado, tramo } = luzDe(t, apoyos);
        if (luz < 1) continue;
        const hoyos = calado(t, eje, tramo);
        const { I, canto } = inercia(t, refuerzos.map((o) => ({ ...o, lado: [o.lado[0], o.lado[1], alturaBajo(o)] })), grueso, eje, hoyos.quita);
        // Con faldones de otro material, la viga entera se calcula con el más blando y con el que aguanta menos: queda del
        // lado seguro. Un material que Talla no conoce no se calcula.
        const delTablero = R.MATERIALES[t.tipo];
        if (!delTablero) continue;
        const todos = [{ tipo: t.tipo, ...delTablero }, ...refuerzos.filter((o) => R.MATERIALES[o.tipo]).map((o) => ({ tipo: o.tipo, ...R.MATERIALES[o.tipo] }))];
        const blando = todos.reduce((a, b) => (b.E < a.E ? b : a));
        const debil = todos.reduce((a, b) => (b.rotura / b.seguridad < a.rotura / a.seguridad ? b : a));
        const mat = { E: blando.E, rotura: debil.rotura, seguridad: debil.seguridad, fluye: todos.some((m) => m.fluye) };
        const nombre = debil.tipo;              // la frase dice el material que se parte primero
        if (!(I > 0)) {
          problemas.push(malo("«{pieza}» queda cortada de lado a lado por sus calados: no aguanta nada", { pieza: t.e.pieza }, "bloquea"));
          continue;
        }
        const P = carga.punto || (carga.metro * luz) / 1000;
        const flecha = (P * Math.pow(luz, 3)) / (48 * mat.E * I);
        const tension = ((P * luz) / 4) * canto / I;
        const admisible = mat.rotura / mat.seguridad;
        const limite = luz / (mat.fluye ? R.FLECHA.avisa : R.FLECHA.avisa * 0.7);
        const dato = {
          pieza: t.e.pieza, luz: num(luz), volado: num(volado), refuerzos: refuerzos.length,
          flecha: num(flecha, 1), tension: num(tension, 1), admisible: num(admisible, 1), carga: num(P / 10),
          calado: num(hoyos.quita),      // mm de ancho que le sacan los huecos y los calados donde más trabaja
        };
        tableros.push(dato);
        if (tension > admisible) {
          problemas.push(malo(
            "«{pieza}» se parte: con {kg} kg al medio de {luz} mm llega a {tension} MPa y el {material} aguanta {admisible}",
            { pieza: t.e.pieza, kg: dato.carga, luz: dato.luz, tension: dato.tension, admisible: dato.admisible,
              material: nombre }, "bloquea"));
        } else if (flecha > luz / R.FLECHA.bloquea) {
          problemas.push(malo("«{pieza}» se hunde {flecha} mm con {kg} kg: se nota a simple vista",
            { pieza: t.e.pieza, flecha: dato.flecha, kg: dato.carga }, "bloquea"));
        } else if (flecha > limite) {
          problemas.push(malo("«{pieza}» se hunde {flecha} mm con {kg} kg, y el {material} se queda pandeado con el tiempo",
            { pieza: t.e.pieza, flecha: dato.flecha, kg: dato.carga, material: nombre }, "aviso"));
        }
      }
      return { tipo, carga, tableros, problemas };
    } catch (ex) {
      return { ...vacio, problemas: [malo("no pude calcular si aguanta: {detalle}", { detalle: (ex && ex.message) || "error" }, "aviso")] };
    }
  };

  /**
   * Qué habría que cambiar para que aguante: el grueso que haría falta, o cuánto habría que acortar la luz.
   * Es la misma fórmula al revés, y sirve para decirlo en pantalla en vez de solo rechazar.
   */
  R.arreglo = function (receta, dato) {
    if (!dato) return null;
    const t = receta.piezas.find((p) => p.id === dato.pieza);
    if (!t) return null;
    // El material del tablero, que puede no ser el de arriba de la receta.
    const md = G.materialDe(receta, t);
    const mat = R.MATERIALES[md.tipo];
    if (!mat) return null;
    const tipo = receta.tipo || receta.categoria;
    const carga = R.CARGAS[tipo];
    if (!carga) return null;
    const P = carga.punto || (carga.metro * dato.luz) / 1000;
    const caja = G.caja(G.leerContorno(t.contorno));
    const ancho = Math.min(caja.ancho, caja.alto);
    const admisible = mat.rotura / mat.seguridad;
    // h = raíz(3·P·L / (2·b·σ)): el grueso que aguantaría la misma luz.
    const grueso = Math.sqrt((3 * P * dato.luz) / (2 * ancho * admisible));
    // L = 2·b·σ·h² / (3·P): la luz que aguanta el grueso que ya tiene.
    const luz = (2 * ancho * admisible * Math.pow(md.grueso, 2)) / (3 * P);
    return { grueso: Math.ceil(grueso), luz: Math.floor(luz), faldon: Math.ceil(Math.max(60, dato.luz / 9)) };
  };

  globalThis.TallaResiste = R;
  if (typeof module !== "undefined" && module.exports) module.exports = R;
})();
