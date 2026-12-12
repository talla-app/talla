// ¿Alcanza con lo que tienes? El diseño contra el material que ya está en el taller.
//
// «Tengo una tabla de pino de 1200 × 300 y un fierro de 10» es otra forma de partir un proyecto: no se compra nada, se usa
// lo que hay. Para eso no basta con decírselo a la IA: hay que REVISAR que lo que propone de verdad salga de esa tabla y de
// ese fierro. Un diseño que pide 5 cm más de tabla de la que hay se descubre con la tabla ya cortada.
//
// Lo que se revisa, y todo bloquea:
//   · El material y el grueso del diseño son los de una de las tablas que hay.
//   · Las piezas caben en esas tablas. Se acomodan de verdad, una por una, con su separación; no es una cuenta de área.
//   · Cada extra (una barra, un tubo) existe en el inventario con esa forma y esas medidas, y sus trozos salen de los largos
//     que hay, contando lo que se come la sierra. Lo que la persona no puede cortar va entero, del largo exacto.
//
// El acomodo es por CAJAS: cada pieza ocupa su rectángulo envolvente, derecha o girada un cuarto de vuelta. Es conservador a
// propósito: si aquí cabe, cabe. El acomodo fino por contorno (el que aprovecha el hueco de una L) es de la fase del código G.
// Por lo mismo, un «no cabe» de aquí puede tener arreglo a mano, y el mensaje lo dice.
//
// Las frases salen en español, que es su clave de traducción: {frase, valores, gravedad}, igual que los otros guardias.
//
// Expone globalThis.TallaAlcanza. En Node: require geometria.js y cuerpos.js primero.
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const Cu = () => globalThis.TallaCuerpos;
  const A = {};

  //: Milímetros entre pieza y pieza: la fresa de 6 más aire para que nada se suelte. Es también lo menos que queda de
  //: cada pieza al borde de la tabla.
  A.SEPARA = 10;
  //: Lo que hay que sumarle a la franja libre para que la fresa más ancha que entra en la máquina (6,35 mm) rodee la pieza
  //: sin pisar la franja.
  A.RODEA = 7;
  /**
   * Milímetros de cada pieza al borde del paño. Sale de la franja libre de la máquina (F.MAQUINA.margen, donde van las
   * prensas): la fresa que rodea la pieza no puede entrar ahí. Con la franja de siempre (3 mm) da A.SEPARA.
   */
  A.borde = function () {
    const F = globalThis.TallaFresas;
    const m = F ? F.MAQUINA.margen : 3;
    return Math.max(A.SEPARA, m + A.RODEA);
  };
  //: Lo que se come cada corte a mano de una barra, en mm: una hoja de sierra de arco, con holgura.
  A.SIERRA = 3;
  //: La superficie de corte de la máquina, en mm: la del perfil de ui/motor/fresas.js (F.MAQUINA.area), que es donde vive
  //: todo lo de la máquina. Una tabla más grande hay que trozarla antes de ponerla. Sin fresas.js cargado, la nominal.
  Object.defineProperty(A, "MESA", { enumerable: true,
    get: () => ((globalThis.TallaFresas && globalThis.TallaFresas.MAQUINA.area) || [600, 900]) });

  const frase = (f, valores, gravedad) => ({ frase: f, valores: valores || {}, gravedad: gravedad || "bloquea" });
  A.texto = (p) => String(p.frase).replace(/\{(\w+)\}/g, (_, k) => (k in p.valores ? p.valores[k] : `{${k}}`));
  const num = (x, a, b) => (typeof x === "number" && Number.isFinite(x) && x >= a && x <= b ? x : null);
  const r1 = (x) => Math.round(x * 10) / 10;

  /**
   * Lo que la persona tiene, limpio: {tablas, extras}. Acepta la lista o su texto JSON (así se guarda en la config).
   * Lo que no se entiende se bota: aquí llega algo que escribió una persona, y un inventario a medias es mejor que ninguno.
   */
  A.leer = function (t) {
    let l = t;
    if (typeof t === "string") { try { l = JSON.parse(t); } catch { l = []; } }
    const fuera = { tablas: [], extras: [] };
    if (!Array.isArray(l)) return fuera;
    for (const x of l.slice(0, 12)) {
      if (!x || typeof x !== "object") continue;
      const cantidad = num(x.cantidad, 1, 20) && Math.round(x.cantidad) === x.cantidad ? x.cantidad : null;
      if (x.que === "tabla") {
        const [g, a, b] = [num(x.grueso, 0.5, 100), num(x.ancho, 10, 5000), num(x.largo, 10, 5000)];
        if (typeof x.material === "string" && g && a && b && cantidad) {
          fuera.tablas.push({ que: "tabla", material: x.material, grueso: g, ancho: a, largo: b, cantidad });
        }
      } else if (x.que === "extra" && Cu()) {
        const formas = Cu().MATERIALES[x.material] || [];
        const largo = num(x.largo, 1, 5000);
        if (formas.includes(x.forma) && Cu().seccion(x.forma, x.medidas) && largo && cantidad && Cu().CORTES.includes(x.corte)) {
          fuera.extras.push({ que: "extra", forma: x.forma, material: x.material, medidas: x.medidas.map(Number), largo,
            cantidad, corte: x.corte });
        }
      }
    }
    return fuera;
  };

  /** Las piezas de la receta como cajas por acomodar: una por copia. */
  function cajas(receta) {
    const cs = [];
    for (const p of (receta && receta.piezas) || []) {
      let pts;
      try { pts = G.leerContorno(p.contorno); } catch { pts = []; }
      if (pts.length < 3) continue;
      const k = G.caja(pts);
      for (let i = 0; i < Math.max(1, p.cantidad || 1); i++) cs.push({ pieza: p.id, copia: i, ancho: k.ancho, alto: k.alto, x0: k.x, y0: k.y });
    }
    return cs;
  }

  /**
   * Acomoda las piezas en las tablas, por cajas. Cada tabla lleva su lista de rectángulos libres; cada pieza, de la más
   * grande a la más chica, va al rectángulo libre donde menos sobra, derecha o girada, y ese rectángulo se parte en dos.
   * {hojas: [{ancho, largo, puestas: [{pieza, copia, x, y, ancho, alto, girada}]}], sobran: [{pieza, copia, ancho, alto}], usado}
   * `usado` es la parte del área de las tablas que ocupan las piezas, de 0 a 1.
   * `entre` (opcional) son los milímetros entre pieza y pieza cuando hacen falta más que A.SEPARA: el corte los pide para
   * que entre dos surcos quede material donde afirmar un puente. El margen al borde de la tabla no cambia: es A.borde().
   */
  A.acomodo = function (receta, tablas, entre) {
    const S = A.SEPARA, E = entre > S ? entre : S, B = A.borde();
    const hojas = [];
    for (const t of tablas || []) {
      const panos = A.panos(t);
      for (let i = 0; i < t.cantidad; i++) {
        panos.forEach((q, k) => hojas.push({ ancho: q.ancho, largo: q.largo, puestas: [],
          tabla: [t.ancho, t.largo], pano: k + 1, panos: panos.length,
          libres: [{ x: B, y: B, a: q.ancho - 2 * B + E, b: q.largo - 2 * B + E }] }));   // el margen de los cuatro bordes
      }
    }
    const piezas = cajas(receta).sort((p, q) => q.ancho * q.alto - p.ancho * p.alto);
    const sobran = [];
    let ocupado = 0;
    for (const p of piezas) {
      let mejor = null;
      hojas.forEach((h, hi) => h.libres.forEach((l, li) => {
        for (const girada of [false, true]) {
          const a = (girada ? p.alto : p.ancho) + E, b = (girada ? p.ancho : p.alto) + E;   // la separación va con la pieza
          if (a > l.a + 1e-6 || b > l.b + 1e-6) continue;
          const sobra = Math.min(l.a - a, l.b - b) + hi * 1e6;       // primero se llena una tabla, después la otra
          if (!mejor || sobra < mejor.sobra) mejor = { hi, li, a, b, girada, sobra };
        }
      }));
      if (!mejor) { sobran.push({ pieza: p.pieza, copia: p.copia, ancho: p.ancho, alto: p.alto }); continue; }
      const h = hojas[mejor.hi], l = h.libres[mejor.li];
      h.puestas.push({ pieza: p.pieza, copia: p.copia, x: l.x, y: l.y, ancho: mejor.a - E, alto: mejor.b - E, girada: mejor.girada,
        x0: p.x0, y0: p.y0, w: p.ancho, h: p.alto });
      ocupado += p.ancho * p.alto;
      // Se parte en dos, por el lado que deja el retazo más grande entero.
      h.libres.splice(mejor.li, 1);
      const da = l.a - mejor.a, db = l.b - mejor.b;
      if (da * l.b >= db * l.a) {
        if (da > 1) h.libres.push({ x: l.x + mejor.a, y: l.y, a: da, b: l.b });
        if (db > 1) h.libres.push({ x: l.x, y: l.y + mejor.b, a: mejor.a, b: db });
      } else {
        if (db > 1) h.libres.push({ x: l.x, y: l.y + mejor.b, a: l.a, b: db });
        if (da > 1) h.libres.push({ x: l.x + mejor.a, y: l.y, a: da, b: mejor.b });
      }
    }
    const area = (tablas || []).reduce((s, t) => s + t.ancho * t.largo * t.cantidad, 0);
    return { hojas: hojas.map(({ libres, ...h }) => h), sobran, usado: area ? ocupado / area : 0 };
  };

  //: Un retazo más angosto que esto no se puede sujetar en la mesa: no cuenta como paño.
  A.RETAZO = 60;
  /**
   * Los paños en que hay que trozar una tabla para que entre en la superficie de corte: [{ancho, largo, x, y}].
   * Una tabla que cabe es un solo paño. Si no cabe, se troza de a paños del mayor tamaño que entra y el último es lo que
   * sobra: así una pieza larga encuentra un paño largo. Entre paño y paño se pierde el corte de la sierra (A.SIERRA).
   * Esto es lo que hace que la superficie de corte mande en el acomodo: una pieza no puede quedar a caballo entre dos paños,
   * porque la máquina no alcanza los dos a la vez.
   */
  A.panos = function (t) {
    if (A.cabeEnMesa(t)) return [{ ancho: t.ancho, largo: t.largo, x: 0, y: 0 }];
    const corta = (total, max) => {
      const ps = [];
      for (let d = 0; total - d >= A.RETAZO;) {
        const l = Math.min(max, total - d);
        ps.push([d, l]);
        d += l + A.SIERRA;
      }
      return ps;
    };
    // La superficie se puede poner derecha o girada sobre la tabla: gana la que deja menos paños, y entre iguales la que
    // deja el primer paño más grande.
    let mejor = null;
    for (const [a, b] of [[A.MESA[0], A.MESA[1]], [A.MESA[1], A.MESA[0]]]) {
      const xs = corta(t.ancho, a), ys = corta(t.largo, b);
      if (!xs.length || !ys.length) continue;
      const n = xs.length * ys.length, primero = xs[0][1] * ys[0][1];
      if (!mejor || n < mejor.n || (n === mejor.n && primero > mejor.primero)) mejor = { n, primero, xs, ys };
    }
    if (!mejor) return [];
    return mejor.ys.flatMap(([y, largo]) => mejor.xs.map(([x, ancho]) => ({ ancho, largo, x, y })));
  };

  /** El contorno de una pieza ya acomodada, en las coordenadas de la tabla: lista de puntos. */
  A.puesta = function (receta, q) {
    const p = ((receta && receta.piezas) || []).find((x) => x.id === q.pieza);
    if (!p) return [];
    return G.leerContorno(p.contorno).map(([x, y]) => (q.girada
      ? [q.x + (y - q.y0), q.y + (q.w - (x - q.x0))]
      : [q.x + (x - q.x0), q.y + (y - q.y0)]));
  };

  const mismo = (a, b) => a.forma === b.forma && a.material === b.material && a.medidas.length === b.medidas.length
    && a.medidas.every((v, i) => Math.abs(v - b.medidas[i]) < 0.06);

  /**
   * Los trozos de un extra contra los largos que hay. Los «enteros» necesitan una barra de ese largo justo; los demás se
   * reparten en las barras que se pueden cortar, del trozo más largo al más corto, descontando la sierra.
   * Devuelve null si alcanza, o {pide, hay} en mm.
   */
  function largos(pedidos, hay) {
    const enteras = [], cortables = [];
    for (const h of hay) for (let i = 0; i < h.cantidad; i++) (h.corte === "entero" ? enteras : cortables).push(h.largo);
    const trozos = [];
    for (const p of pedidos) {
      for (let i = 0; i < p.cantidad; i++) {
        // Un trozo del largo justo de una barra se lleva esa barra, se pueda cortar o no.
        const k = enteras.findIndex((l) => Math.abs(l - p.largo) < 0.5);
        if (k >= 0) { enteras.splice(k, 1); continue; }
        if (p.corte === "entero") {
          const j = cortables.findIndex((l) => Math.abs(l - p.largo) < 0.5);
          if (j >= 0) { cortables.splice(j, 1); continue; }
          return { entero: p.largo };
        }
        trozos.push(p.largo);
      }
    }
    trozos.sort((a, b) => b - a);
    const resto = cortables.slice();
    for (const t of trozos) {
      const k = resto.findIndex((l) => l + 1e-6 >= t);
      if (k < 0) return { pide: trozos.reduce((s, x) => s + x, 0), hay: cortables.reduce((s, x) => s + x, 0), trozo: t };
      resto[k] -= t + A.SIERRA;
    }
    return null;
  }

  /**
   * ¿El diseño sale de lo que hay? Lista de {frase, valores, gravedad}. Nunca lanza.
   * @param {Object} receta
   * @param {Object|Array|string} tengo lo de A.leer, o lo que A.leer acepta
   */
  A.revisar = function (receta, tengo) {
    const e = [];
    try {
      const t = tengo && Array.isArray(tengo.tablas) ? tengo : A.leer(tengo);
      if (!t.tablas.length && !t.extras.length) return e;
      // Sin ninguna tabla anotada, la plancha se compra: lo que se revisa es solo lo otro (las barras, los tubos).
      // Con varios materiales, cada uno contra sus tablas: una pieza de acrílico no sale de una tabla de terciado.
      const partes = receta && Array.isArray(receta.piezas) ? G.porMaterial(receta) : [];
      const varios = partes.length > 1;
      for (const parte of t.tablas.length ? partes : []) {
        const tablas = t.tablas.filter((x) => x.material === parte.tipo && Math.abs(x.grueso - parte.grueso) < 0.06);
        if (!tablas.length) {
          e.push(frase(varios ? "Las piezas de {material} de {g} mm no salen de lo que tienes: ese material no está entre tus tablas."
            : "El diseño es de {material} de {g} mm, y eso no está entre tus tablas.", { material: parte.tipo, g: parte.grueso }));
          continue;
        }
        const a = A.acomodo(parte.receta, tablas);
        const total = a.hojas.reduce((s, h) => s + h.puestas.length, 0) + a.sobran.length;
        if (a.sobran.length) {
          const p = a.sobran[0];
          e.push(frase("No logré acomodar {n} de las {total} piezas en tus tablas. La primera que no cabe es «{pieza}», de {a} × {b} mm. El acomodo es por cajas: puede que a mano sí quepa, pero no lo doy por bueno.",
            { n: a.sobran.length, total, pieza: p.pieza, a: Math.round(p.ancho), b: Math.round(p.alto) }));
        } else if (varios) {
          e.push(frase("Las {total} piezas de {material} de {g} mm caben en tus tablas y ocupan el {p}% de ese material.",
            { total, material: parte.tipo, g: parte.grueso, p: Math.round(a.usado * 100) }, "dice"));
        } else {
          e.push(frase("Las {total} piezas caben en tus tablas y ocupan el {p}% de la madera.",
            { total, p: Math.round(a.usado * 100) }, "dice"));
        }
        // Una tabla que no entra en la máquina se troza antes, y el acomodo ya está hecho por paños: se dice, con las medidas.
        for (const t of tablas) {
          const n = A.panos(t).length;
          if (n > 1) {
            e.push(frase("Tu tabla de {a} × {b} mm no entra en la superficie de corte, de {x} × {y} mm: hay que trozarla en {n} paños antes de cortar. El acomodo ya lo cuenta.",
              { a: r1(t.ancho), b: r1(t.largo), x: A.MESA[0], y: A.MESA[1], n }, "aviso"));
          }
        }
      }
      // Los extras del diseño, agrupados por lo que son.
      const grupos = [];
      for (const x of (receta && receta.extras) || []) {
        const g = grupos.find((o) => mismo(o, x));
        if (g) g.pedidos.push(x); else grupos.push({ forma: x.forma, material: x.material, medidas: x.medidas, pedidos: [x] });
      }
      for (const g of grupos) {
        const hay = t.extras.filter((x) => mismo(x, g));
        const nombre = g.pedidos[0].id;
        if (!hay.length) {
          e.push(frase("«{extra}» no está entre lo que tienes: el diseño pide {forma} de {materialExtra} de {medidas} mm.",
            { extra: nombre, forma: g.forma, materialExtra: g.material, medidas: g.medidas.map(r1).join(" × ") }));
          continue;
        }
        const falta = largos(g.pedidos, hay);
        if (falta && falta.entero) {
          e.push(frase("«{extra}» va entero, de {largo} mm, y no tienes ninguno de ese largo justo.",
            { extra: nombre, largo: r1(falta.entero) }));
        } else if (falta) {
          e.push(frase("«{extra}» pide trozos que suman {pide} mm y no salen de los {hay} mm que puedes cortar: falta de dónde sacar el de {trozo} mm.",
            { extra: nombre, pide: r1(falta.pide), hay: r1(falta.hay), trozo: r1(falta.trozo) }));
        }
      }
    } catch (ex) {
      e.push(frase("no pude revisar si alcanza: {detalle}", { detalle: (ex && ex.message) || "error" }));
    }
    return e;
  };

  /** ¿La tabla cabe en la mesa de la máquina, derecha o girada? Si no, hay que trozarla antes. */
  A.cabeEnMesa = (t) => (t.ancho <= A.MESA[0] && t.largo <= A.MESA[1]) || (t.largo <= A.MESA[0] && t.ancho <= A.MESA[1]);

  globalThis.TallaAlcanza = A;
  if (typeof module !== "undefined" && module.exports) module.exports = A;
})();
