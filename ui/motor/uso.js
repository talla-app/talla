/**
 * uso — el proyecto como se usa: dónde vive y lo que lleva puesto. Sin librerías.
 *
 * Un proyecto dibujado solo con sus piezas es lo que sale de la máquina, no lo que se usa: una lámpara sin ampolleta ni
 * cable, una repisa en el suelo, un banco sin nadie que diga de qué tamaño es. Este motor arma, desde la receta, lo que le
 * falta al dibujo para leerse como el objeto terminado: el lugar donde vive (una mesa, la pared, el techo), una persona de
 * referencia para ver el tamaño, y lo que lleva (la ampolleta con su soquete y su cable, los libros de una repisa, el
 * colchón de una cama).
 *
 * Nada de esto es parte del proyecto: no se corta, no está en la lista de compra y no entra a ninguna revisión. Son
 * cuerpos sueltos de clase «uso» (ui/motor/cuerpos.js), que el 3D dibuja aparte de las piezas. Salen de la receta cada
 * vez: la receta no los guarda, y a la IA no le llega nada de esto.
 *
 * Dónde va cada cosa se saca de la geometría de verdad (la caja del proyecto, el tablero donde alguien se sienta, el hoyo
 * por donde pasa un cable), y cada cosa se comprueba contra las piezas: lo que se topa con una pieza no se dibuja. Una
 * ampolleta que no tiene dónde ir no se inventa: se dice.
 *
 * Expone globalThis.TallaUso. En Node: require geometria.js y cuerpos.js primero. Nunca lanza.
 */
(function () {
  "use strict";
  const G = globalThis.TallaGeo, C = globalThis.TallaCuerpos;
  const U = {};

  //: Dónde vive cada tipo de objeto. Lo que no está aquí, Talla no sabe dónde va (un letrero, un repuesto, una pieza a
  //: medida) y no le dibuja lugar.
  const EN = {
    suelo: ["silla", "sitial", "piso", "piso-bar", "banco", "banca", "sofa", "mesa", "mesa-centro", "mesa-lateral", "mesa-terraza",
      "escritorio", "cama", "velador", "estante", "mueble", "mueble-tv", "mueble-vinilos", "rack-audio", "pedestal-parlante",
      "lampara-pie", "arcade", "base-de-baile", "taca-taca-grande", "maceta"],
    mesa: ["lampara", "caja", "organizador", "trofeo", "decoracion", "bartop", "control-arcade", "taca-taca", "tablero-de-juego",
      "juguete", "utensilio", "soporte"],
    pared: ["repisa", "aplique", "espejo", "reloj"],
    techo: ["lampara-techo"],
  };
  U.LUGAR = {};
  for (const [lugar, tipos] of Object.entries(EN)) for (const t of tipos) U.LUGAR[t] = lugar;
  //: Los grupos de cosas que se dibujan: el `que` de cada cuerpo de uso. La interfaz nombra cada uno (USO_LLEVA en
  //: ui/app/palabras.js), y pruebas/uso.mjs revisa que no se separen.
  U.GRUPOS = ["mesa", "pared", "techo", "persona", "luz", "loza", "libro", "computador", "libros", "colchon", "cojin", "planta",
    "agujas", "vidrio", "pantalla", "botones", "mangos"];

  //: Quién va con el proyecto, para ver el tamaño. Lo que vive en el suelo y no está aquí lleva una persona de pie al lado.
  U.PERSONA_EN = {
    sentada: ["silla", "sitial", "piso", "piso-bar", "banco", "banca", "sofa"],
    encima: ["base-de-baile"],
  };
  //: Lo que lleva luz: una ampolleta con su soquete y su cable.
  U.CON_LUZ = ["lampara", "lampara-pie", "lampara-techo", "aplique"];
  //: Lo que va sobre cada tipo de mesa.
  U.SOBRE = { mesa: "loza", "mesa-terraza": "loza", "mesa-centro": "libro", "mesa-lateral": "libro", velador: "libro", escritorio: "computador" };

  //: La ampolleta que se dibuja: una LED de forma clásica, con rosca E27. Su largo y su diámetro son los de la hoja de datos
  //: de LEDVANCE «LED Classic A 60 P 8.5W 827 Frosted E27» (28-sep-2023): «Overall length 107.00 mm», «Diameter 60.00 mm».
  //: El perfil entre esas dos medidas es un dibujo.
  U.AMPOLLETA = { diametro: 60, largo: 107 };
  //: El soquete, el cable y el enchufe son un dibujo de referencia. Sus medidas no salen de una hoja de datos, y Talla no
  //: corta nada con ellas. `entra`: cuánto de la rosca queda dentro del soquete, también de dibujo.
  U.SOQUETE = { diametro: 40, largo: 50, entra: 25 };
  U.CABLE = { diametro: 6, sale: 220 };
  //: La persona de referencia mide 1,70 m de pie. Es para ver el tamaño del proyecto, no la medida de nadie. `desde`: lo
  //: que tiene que medir el proyecto en su lado mayor para llevar una persona de pie al lado. Junto a algo más chico (una
  //: maceta), la persona ocupa todo el dibujo y el proyecto no se ve.
  U.PERSONA = { alto: 1700, ancho: 440, fondo: 200, al_lado: 260, desde: 500 };
  //: Entre qué alturas un tablero acostado puede ser un asiento, en mm.
  U.ASIENTO = [250, 900];
  //: Cuánto sobra la mesa, la pared o el techo alrededor del proyecto: una parte de su lado mayor, entre dos topes (mm).
  U.SOBRA = { parte: 0.35, min: 120, max: 450 };
  //: El hoyo por donde pasa un cable: redondo, entre estos diámetros (mm).
  U.HOYO = [6, 45];
  //: Cuánto queda sobre el suelo lo que va en la pared, y cuánto baja del techo lo que cuelga: una parte de su tamaño,
  //: entre dos topes (mm). Es un dibujo: Talla no sabe a qué altura lo va a poner cada casa.
  U.SUBE = { pared: [0.6, 200, 600], techo: [1, 300, 700] };
  U.CUELGA = 300;

  //: Lo que el proyecto necesita para usarse y que la CNC no corta, por tipo de objeto. Son frases completas: la interfaz
  //: las traduce tal cual.
  const LUZ = ["Una ampolleta LED. La del dibujo tiene rosca E27 y mide 60 mm de diámetro y 107 mm de largo: si usas otra, mira que quepa.",
    "Un soquete que ya traiga su cable, su interruptor y su enchufe. La parte eléctrica no es de Talla."];
  const RED = "La conexión a la red de la casa la hace un electricista.";
  const A_LA_PARED = "Tornillos y tarugos para tu tipo de pared: no es lo mismo el hormigón que un tabique.";
  const JUEGO = "La pantalla, la palanca, los botones, el parlante y su electrónica.";
  U.NECESITA = {
    lampara: LUZ, "lampara-pie": LUZ,
    aplique: [...LUZ, RED, A_LA_PARED],
    "lampara-techo": [...LUZ, RED, "Un anclaje al techo que aguante el peso: lo que sostiene la lámpara es el anclaje, no la madera."],
    repisa: [A_LA_PARED],
    espejo: ["El espejo, cortado a medida en una vidriería.", A_LA_PARED],
    reloj: ["Una máquina de reloj con sus agujas. Mide su eje antes de cortar: el hoyo del centro es para él.", A_LA_PARED],
    cama: ["Un colchón. Mídelo antes de cortar: la base se hace a su medida."],
    sofa: ["Los cojines y la espuma."],
    maceta: ["Un macetero para la planta, adentro: la tierra húmeda no tiene que tocar la madera."],
    bartop: [JUEGO], arcade: [JUEGO],
    "control-arcade": ["La palanca, los botones y su electrónica."],
    "base-de-baile": ["Los sensores de cada flecha y su electrónica."],
    "taca-taca": ["Las barras, los mangos y la pelota."],
    "taca-taca-grande": ["Las barras, los mangos y la pelota.", "El tablero de la cancha, cortado a medida y sin juntas."],
  };

  const num = (v) => typeof v === "number" && Number.isFinite(v);
  const n1 = (v) => Math.round(v * 10) / 10;
  const entre = (v, a, b) => Math.max(a, Math.min(b, v));
  const rect = (a, b, x, y) => [["M", x, y], ["L", x + a, y], ["L", x + a, y + b], ["L", x, y + b], ["Z"]];
  const circulo = (r, cx, cy) => [["M", (cx || 0) + r, cy || 0], ["A", r, r, 0, 1, 1, (cx || 0) - r, cy || 0],
    ["A", r, r, 0, 1, 1, (cx || 0) + r, cy || 0], ["Z"]];
  const poli = (pts) => [["M", n1(pts[0][0]), n1(pts[0][1])], ...pts.slice(1).map((p) => ["L", n1(p[0]), n1(p[1])]), ["Z"]];
  const mas = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];

  /**
   * Un cuerpo de clase «uso». `que` dice a qué grupo pertenece (la luz, la mesa, la persona): con eso la interfaz lo
   * nombra. `parte`, qué es dentro del grupo. `material`, cómo lo dibuja el 3D (ui/motor/visor.js → MATERIALES «uso-…»).
   */
  function cuerpo(que, parte, material, contorno, grueso, pos, rot, n) {
    return { id: `uso-${que}-${parte}${n === undefined ? "" : "-" + n}`, clase: "uso", material: `uso-${material}`, que, parte,
      contorno, huecos: [], grueso: n1(Math.max(0.5, grueso)), pos: pos.map(n1), rot: rot || [0, 0, 0], explota: [0, 0, 0] };
  }
  const caja3 = (que, parte, material, a, b, alto, x, y, z, n) => cuerpo(que, parte, material, rect(a, b, 0, 0), alto, [x, y, z], [0, 0, 0], n);
  const disco = (que, parte, material, r, alto, x, y, z, n) => cuerpo(que, parte, material, circulo(r), alto, [x, y, z], [0, 0, 0], n);
  /** Una bola hecha de discos apilados, apoyada en `abajo` (su punto más bajo). */
  function bola(que, parte, material, r, abajo, n0) {
    const cs = [], N = 7;
    for (let i = 0; i < N; i++) {
      const t = ((i + 0.5) / N) * 2 - 1;
      cs.push(disco(que, parte, material, r * Math.sqrt(1 - t * t), (2 * r) / N, abajo[0], abajo[1], abajo[2] + (i * 2 * r) / N, `${n0 || 0}-${i}`));
    }
    return cs;
  }

  /** La caja de varios cuerpos: {min, max}, o null si no hay ninguno. */
  function cajaDe(cuerpos) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const c of cuerpos) {
      const k = cajaCuerpo(c);
      for (let i = 0; i < 3; i++) { if (k.min[i] < min[i]) min[i] = k.min[i]; if (k.max[i] > max[i]) max[i] = k.max[i]; }
    }
    return cuerpos.length && min.every(num) && max.every(num) ? { min, max } : null;
  }
  const cajaCuerpo = (c) => c._caja || (c._caja = C.caja(c));
  /** ¿El punto cae en el material de alguna pieza o de algún extra? Primero se mira la caja de cada cuerpo, que es barato. */
  function ocupado(cuerpos, p) {
    for (const c of cuerpos) {
      const k = cajaCuerpo(c);
      if (p[0] < k.min[0] || p[0] > k.max[0] || p[1] < k.min[1] || p[1] > k.max[1] || p[2] < k.min[2] || p[2] > k.max[2]) continue;
      if (C.contiene(c, p, 0)) return true;
    }
    return false;
  }
  /** Puntos del interior de un cuerpo de uso, en el espacio del proyecto: una rejilla en su forma, a tres alturas. */
  function interior(c) {
    const pts = G.leerContorno(c.contorno), k = G.caja(pts), en = G.dentroDe(pts), a = C.aGlobal(c.pos, c.rot), ps = [], N = 4;
    for (let i = 0; i <= N; i++) {
      for (let j = 0; j <= N; j++) {
        const p = [k.x + k.ancho * (0.08 + (0.84 * i) / N), k.y + k.alto * (0.08 + (0.84 * j) / N)];
        if (!en(p)) continue;
        for (const f of [0.15, 0.5, 0.85]) ps.push(a(p, c.grueso * f));
      }
    }
    return ps;
  }
  /** ¿Ese cuerpo de uso se topa con una pieza? Es la regla de todo lo que se dibuja: lo que se topa no va. */
  const choca = (c, cuerpos) => interior(c).some((p) => ocupado(cuerpos, p));
  U.choca = choca;

  /** Los giros que estiran un cuerpo hacia cada lado del espacio (su z local) y la dirección que resulta. */
  const HACIA = {
    arriba: { rot: [0, 0, 0], d: [0, 0, 1] },
    abajo: { rot: [180, 0, 0], d: [0, 0, -1] },
    frente: { rot: [90, 0, 0], d: [0, -1, 0] },
    fondo: { rot: [-90, 0, 0], d: [0, 1, 0] },
    derecha: { rot: [0, 90, 0], d: [1, 0, 0] },
    izquierda: { rot: [0, -90, 0], d: [-1, 0, 0] },
  };
  const CONTRARIO = { arriba: "abajo", abajo: "arriba", frente: "fondo", fondo: "frente", derecha: "izquierda", izquierda: "derecha" };
  /** El nombre de la dirección que va por ese eje (0 = x, 1 = y) hacia ese lado (+1 o −1). */
  const haciaEje = (eje, lado) => (eje === 0 ? (lado > 0 ? "derecha" : "izquierda") : lado > 0 ? "fondo" : "frente");
  /** Un cilindro que parte en `desde` y se estira `largo` hacia `hacia`. */
  const cilindro = (que, parte, material, r, largo, desde, hacia, n) => cuerpo(que, parte, material, circulo(r), largo, desde, HACIA[hacia].rot, n);

  /** Los tableros acostados que corta la CNC, de arriba hacia abajo: [{c, caja, area}]. */
  function acostados(cuerpos) {
    const ts = [];
    for (const c of cuerpos) {
      if (!c.cnc || Math.abs(C.direccion([0, 0, 1], c.rot)[2]) < 0.99) continue;
      const k = cajaCuerpo(c);
      ts.push({ c, caja: k, area: (k.max[0] - k.min[0]) * (k.max[1] - k.min[1]) });
    }
    return ts.sort((a, b) => b.caja.max[2] - a.caja.max[2]);
  }
  /** El tablero de arriba: el acostado más grande entre los que quedan a `margen` mm de lo más alto. */
  function cubierta(cuerpos, margen) {
    const ts = acostados(cuerpos);
    return ts.filter((t) => t.caja.max[2] >= ts[0].caja.max[2] - margen).sort((a, b) => b.area - a.area)[0] || null;
  }
  /** ¿Se puede dejar algo de `alto` mm sobre ese tablero, con su centro en (x, y)? Hay tablero debajo y nada encima. */
  function sePosa(cuerpos, t, x, y, radio, alto) {
    const z = t.caja.max[2];
    return [[x, y], [x - radio, y], [x + radio, y], [x, y - radio], [x, y + radio]].every((p) => ocupado(cuerpos, [p[0], p[1], z - 1])
      && ![3, alto / 2, alto].some((h) => ocupado(cuerpos, [p[0], p[1], z + h])));
  }
  /** Cuánto hay libre hacia arriba desde ese punto, hasta `tope` mm. */
  function libreArriba(cuerpos, p, tope) {
    for (let h = 4; h <= tope; h += 8) if (ocupado(cuerpos, [p[0], p[1], p[2] + h])) return h - 8;
    return tope;
  }

  // ── El lugar ─────────────────────────────────────────────────────────────

  /**
   * De qué lado está la pared de lo que va fijo a ella: {eje, lado}. Es el lado donde el proyecto apoya más tabla de
   * plano (un respaldo, la placa de un aplique, el marco de un espejo). Si ninguno apoya nada, el fondo (+y), que es donde
   * la ponen las muestras.
   */
  function muroDe(cuerpos, k) {
    let mejor = { eje: 1, lado: 1, area: 0 };
    for (const [eje, lado] of [[1, 1], [1, -1], [0, 1], [0, -1]]) {
      let area = 0;
      for (const c of cuerpos) {
        if (!c.cnc || Math.abs(C.direccion([0, 0, 1], c.rot)[eje]) < 0.99) continue;
        const b = cajaCuerpo(c);
        if (Math.abs((lado > 0 ? b.max[eje] : b.min[eje]) - (lado > 0 ? k.max[eje] : k.min[eje])) > 2) continue;
        const o = 1 - eje;
        area += (b.max[o] - b.min[o]) * (b.max[2] - b.min[2]);
      }
      if (area > mejor.area + 1) mejor = { eje, lado, area };
    }
    return { eje: mejor.eje, lado: mejor.lado };
  }

  function lugar(donde, k, muro) {
    const ancho = k.max[0] - k.min[0], fondo = k.max[1] - k.min[1], alto = k.max[2] - k.min[2];
    const m = entre(U.SOBRA.parte * Math.max(ancho, fondo, donde === "pared" ? alto : 0), U.SOBRA.min, U.SOBRA.max);
    if (donde === "mesa") {
      return [cuerpo("mesa", "cubierta", "lugar", rect(ancho + 2 * m, fondo + 2 * m, 0, 0), 25, [k.min[0] - m, k.min[1] - m, k.min[2] - 25])];
    }
    if (donde === "techo") {
      return [cuerpo("techo", "cielo", "lugar", rect(ancho + 2 * m, fondo + 2 * m, 0, 0), 2, [k.min[0] - m, k.min[1] - m, k.max[2] + U.CUELGA])];
    }
    if (donde === "pared") {
      // Del suelo hasta arriba del proyecto, pegada al lado donde el proyecto se apoya.
      const o = 1 - muro.eje, largo = k.max[o] - k.min[o] + 2 * m, sube = k.max[2] + m;
      if (muro.eje === 1) {
        const y = muro.lado > 0 ? k.max[1] + 2 : k.min[1];
        return [cuerpo("pared", "muro", "lugar", rect(largo, sube, 0, 0), 2, [k.min[0] - m, y, 0], [90, 0, 0])];
      }
      const x = muro.lado > 0 ? k.max[0] : k.min[0] - 2;
      return [cuerpo("pared", "muro", "lugar", rect(largo, sube, 0, 0), 2, [x, k.min[1] - m, 0], [90, 0, 90])];
    }
    return [];
  }

  // ── La persona ───────────────────────────────────────────────────────────

  /** Una persona de pie, de frente (mira hacia −y), con los pies en `pies` (su centro, en el suelo). Dos cuerpos. */
  function dePie(pies) {
    const P = U.PERSONA, h = P.alto, a = P.ancho / 2, r = 0.062 * h;
    // La silueta de frente, de la entrepierna hacia la derecha y de vuelta por la izquierda. Medidas en partes del alto.
    const mitad = [[0.012 * h, 0.46 * h], [0.012 * h, 0], [0.085 * h, 0], [0.1 * h, 0.47 * h], [a * 0.72, 0.5 * h],
      [a, 0.8 * h], [a * 0.92, 0.835 * h], [a * 0.3, 0.85 * h]];
    const contorno = poli([...mitad, ...mitad.slice().reverse().map(([x, y]) => [-x, y])]);
    return [
      cuerpo("persona", "cuerpo", "persona", contorno, P.fondo, [pies[0], pies[1] + P.fondo / 2, pies[2]], [90, 0, 0]),
      cuerpo("persona", "cabeza", "persona", circulo(r, 0, h - r), P.fondo * 0.8, [pies[0], pies[1] + P.fondo * 0.4, pies[2]], [90, 0, 0]),
    ];
  }
  /**
   * Una persona sentada, de perfil. `cadera`: [x, y, z] donde la espalda baja toca el asiento, al centro de su ancho.
   * `alto`: del suelo al asiento. `g`: hacia dónde mira, en grados (0 mira hacia −y, 90 hacia +x). Dos cuerpos.
   */
  function sentada(cadera, alto, g) {
    const P = U.PERSONA, H = Math.max(120, alto), a = (g * Math.PI) / 180, l = [Math.cos(a), Math.sin(a)];
    // De perfil: la x local va hacia la espalda y la y local sube. El origen es la cadera, sobre el asiento.
    const pts = [[-540, -H], [-330, -H], [-330, 0], [40, 0], [60, 600], [-150, 600], [-150, 150], [-450, 150], [-450, -H + 70], [-540, -H + 70]];
    const r = 0.062 * P.alto, w = P.ancho * 0.8, rot = [90, 0, 90 + g];
    const pos = (ancho) => [cadera[0] - (l[0] * ancho) / 2, cadera[1] - (l[1] * ancho) / 2, cadera[2]];
    return [
      cuerpo("persona", "cuerpo", "persona", poli(pts), w, pos(w), rot),
      cuerpo("persona", "cabeza", "persona", circulo(r, -40, 600 + r + 25), w * 0.5, pos(w * 0.5), rot),
    ];
  }

  /** El asiento: de los tableros acostados a la altura de un asiento, el más alto que no es mucho más chico que el mayor. */
  function asientoDe(cuerpos, piso) {
    const ts = acostados(cuerpos).filter((t) => t.caja.max[2] - piso >= U.ASIENTO[0] && t.caja.max[2] - piso <= U.ASIENTO[1]);
    const mayor = Math.max(0, ...ts.map((t) => t.area));
    return ts.find((t) => t.area >= mayor * 0.5) || null;
  }
  /** La persona sentada en ese asiento, mirando hacia donde cabe; de preferencia, con el respaldo a la espalda. */
  function sentar(cuerpos, a, piso, sobre) {
    const z = a.max[2] + (sobre || 0), alto = z - piso;
    const aLoAncho = a.max[0] - a.min[0] >= a.max[1] - a.min[1];
    let sin = null;
    for (const g of aLoAncho ? [0, 180, 90, 270] : [90, 270, 0, 180]) {
      const t = (g * Math.PI) / 180, b = [-Math.sin(t), Math.cos(t)], l = [Math.cos(t), Math.sin(t)];
      // El asiento visto desde la persona: de su canto de adelante (sF) al de atrás (sB), y de lado a lado.
      const esquinas = [[a.min[0], a.min[1]], [a.max[0], a.min[1]], [a.min[0], a.max[1]], [a.max[0], a.max[1]]];
      const enB = esquinas.map((e) => e[0] * b[0] + e[1] * b[1]), enL = esquinas.map((e) => e[0] * l[0] + e[1] * l[1]);
      const sF = Math.min(...enB), sB = Math.max(...enB), cl = (Math.min(...enL) + Math.max(...enL)) / 2;
      for (let corre = 0; corre <= 240; corre += 40) {
        // La corva queda un poco delante del canto del asiento, y la espalda no pasa de su canto de atrás.
        const cb = Math.min(sF + 310, sB - 40) - corre;
        const cadera = [b[0] * cb + l[0] * cl, b[1] * cb + l[1] * cl, z];
        const cs = sentada(cadera, alto, g);
        if (cs.some((c) => choca(c, cuerpos))) continue;
        // ¿Hay respaldo? Una pieza justo detrás de la espalda, sobre el asiento.
        const respaldo = [80, 130, 180].some((d) => [250, 400].some((h) => ocupado(cuerpos, [cadera[0] + b[0] * d, cadera[1] + b[1] * d, z + h])));
        if (respaldo) return cs;
        if (!sin) sin = cs;
        break;
      }
    }
    return sin || [];
  }

  function persona(tipo, donde, cuerpos, k, sobre) {
    const piso = k.min[2];
    if (U.PERSONA_EN.encima.includes(tipo)) {
      const cs = dePie([(k.min[0] + k.max[0]) / 2, (k.min[1] + k.max[1]) / 2, k.max[2]]);
      return cs.some((c) => choca(c, cuerpos)) ? [] : cs;
    }
    if (U.PERSONA_EN.sentada.includes(tipo)) {
      const asiento = asientoDe(cuerpos, piso);
      return asiento ? sentar(cuerpos, asiento.caja, piso, sobre) : [];
    }
    if (donde !== "suelo" || Math.max(k.max[0] - k.min[0], k.max[1] - k.min[1], k.max[2] - k.min[2]) < U.PERSONA.desde) return [];
    return dePie([k.max[0] + U.PERSONA.al_lado + U.PERSONA.ancho / 2, (k.min[1] + k.max[1]) / 2, piso]);
  }

  // ── La luz ───────────────────────────────────────────────────────────────

  /** Lo que mide el conjunto de la luz a lo largo: el soquete y lo que sobresale de la ampolleta. */
  const largoLuz = () => U.SOQUETE.largo + U.AMPOLLETA.largo - U.SOQUETE.entra;
  /** El conjunto de la luz, con el fondo del soquete en `desde` y la ampolleta hacia `hacia`. */
  function ampolleta(desde, hacia) {
    const A = U.AMPOLLETA, S = U.SOQUETE, d = HACIA[hacia].d, R = A.diametro / 2, visto = A.largo - S.entra, N = 10;
    const cs = [cilindro("luz", "soquete", "oscuro", S.diametro / 2, S.largo, desde, hacia)];
    // De la ampolleta se ve lo que sobresale del soquete: un cuello que se abre y una punta redonda.
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N;
      const r = t < 0.58 ? R * (0.45 + 0.55 * Math.sin((Math.PI / 2) * (t / 0.58))) : R * Math.sqrt(1 - ((t - 0.58) / 0.42) ** 2);
      cs.push(cilindro("luz", "ampolleta", "luz", r, visto / N, mas(desde, d, S.largo + (i * visto) / N), hacia, i));
    }
    return cs;
  }
  /** ¿El eje del conjunto queda libre? Es la cuenta barata: un punto cada 2,5 mm, para no saltarse una placa delgada. */
  function ejeLibre(cuerpos, desde, hacia) {
    const d = HACIA[hacia].d, total = largoLuz();
    for (let s = 1; s <= total; s += 2.5) if (ocupado(cuerpos, mas(desde, d, s))) return false;
    return true;
  }
  /**
   * ¿El conjunto entero cabe ahí sin toparse con una pieza? Mira el eje, anillos de puntos en su orilla y a medio radio y,
   * al final, la regla de todo cuerpo de uso (`choca`) sobre los cuerpos que se van a dibujar.
   */
  const cabe = (cuerpos, desde, hacia) => envuelta(cuerpos, desde, hacia) && !ampolleta(desde, hacia).some((c) => choca(c, cuerpos));
  function envuelta(cuerpos, desde, hacia) {
    if (!ejeLibre(cuerpos, desde, hacia)) return false;
    const d = HACIA[hacia].d, R = U.AMPOLLETA.diametro / 2, S = U.SOQUETE, total = largoLuz();
    const u = d[2] ? [1, 0, 0] : [0, 0, 1], v = d[2] ? [0, 1, 0] : d[1] ? [1, 0, 0] : [0, 1, 0];      // perpendiculares al eje
    for (let s = 3; s <= total; s += 8) {
      const r = s < S.largo ? S.diametro / 2 : R, centro = mas(desde, d, s);
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8, co = Math.cos(a), si = Math.sin(a);
        for (const q of i % 2 ? [r] : [r, r / 2]) {
          if (ocupado(cuerpos, [centro[0] + q * (u[0] * co + v[0] * si), centro[1] + q * (u[1] * co + v[1] * si), centro[2] + q * (u[2] * co + v[2] * si)])) return false;
        }
      }
    }
    return true;
  }
  /**
   * ¿Cuántos de los cuatro lados (perpendiculares al eje) tienen una pieza cerca de ese punto? De 0 a 4. Se camina de a
   * 3 mm, para no saltarse una pantalla delgada, y solo hasta la orilla del proyecto (`k`).
   */
  function abrigo(cuerpos, p, hacia, alcance, k) {
    const d = HACIA[hacia].d, lados = d[2] ? [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]] : d[1] ? [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]
      : [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    let n = 0;
    for (const l of lados) {
      const i = l[0] ? 0 : l[1] ? 1 : 2, hasta = Math.min(alcance, (l[i] > 0 ? k.max[i] - p[i] : p[i] - k.min[i]) + 1);
      for (let s = 18; s <= hasta; s += 3) if (ocupado(cuerpos, mas(p, l, s))) { n++; break; }
    }
    return n;
  }

  /** Los hoyos redondos de las piezas, entre esos diámetros: [{c, diametro, abajo, arriba, normal}]. */
  function hoyos(cuerpos, rango) {
    const hs = [];
    for (const c of cuerpos) {
      if (!c.cnc) continue;
      for (const h of c.huecos || []) {
        const pts = G.leerContorno(h);
        if (pts.length < 8) continue;
        const k = G.caja(pts), d = (k.ancho + k.alto) / 2;
        if (Math.abs(k.ancho - k.alto) > 0.6 || d < rango[0] || d > rango[1]) continue;
        const cx = k.x + k.ancho / 2, cy = k.y + k.alto / 2;
        if (pts.some((p) => Math.abs(Math.hypot(p[0] - cx, p[1] - cy) - d / 2) > 0.6)) continue;      // redondo de verdad
        hs.push({ c, diametro: d, abajo: C.puntoGlobal([cx, cy], 0, c.pos, c.rot), arriba: C.puntoGlobal([cx, cy], c.grueso, c.pos, c.rot),
          normal: C.direccion([0, 0, 1], c.rot) });
      }
    }
    return hs;
  }

  /**
   * Dónde va la luz mirando hacia ese lado: {desde, atras, hacia, por, nota} o null. `por` dice cómo se supo: «hoyo» (hay
   * un hoyo para el cable y el soquete va sobre él) o «lugar» (no hay hoyo: Talla buscó dónde cabe, al abrigo de las piezas).
   */
  function haciaAlla(cuelga, cuerpos, k, hacia) {
    const d = HACIA[hacia].d;
    // 1. Un hoyo redondo en una pieza que mira hacia donde va la ampolleta: el cable pasa por ahí.
    const candidatos = hoyos(cuerpos, U.HOYO).filter((h) => Math.abs(h.normal[0] * d[0] + h.normal[1] * d[1] + h.normal[2] * d[2]) > 0.99)
      .map((h) => {
        const a = h.abajo, b = h.arriba, adelante = (b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1] + (b[2] - a[2]) * d[2] > 0;
        return { desde: adelante ? b : a, atras: adelante ? a : b };
      }).filter((x) => cabe(cuerpos, mas(x.desde, d, 0.5), hacia));
    if (candidatos.length) {
      // Si hay varios, el que deja la ampolleta más al abrigo de las piezas; después, el más cerca del centro.
      const centro = [(k.min[0] + k.max[0]) / 2, (k.min[1] + k.max[1]) / 2, (k.min[2] + k.max[2]) / 2];
      const lejos = (x) => Math.hypot(x.desde[0] - centro[0], x.desde[1] - centro[1], d[2] ? 0 : x.desde[2] - centro[2]);
      for (const x of candidatos) x.abrigo = abrigo(cuerpos, mas(x.desde, d, 90), hacia, 400, k);
      candidatos.sort((x, y) => y.abrigo - x.abrigo || lejos(x) - lejos(y));
      return { desde: candidatos[0].desde, atras: candidatos[0].atras, hacia, por: "hoyo", nota: 100 };
    }
    // 2. Sin hoyo: se busca dónde cabe, primero en el eje del proyecto y al abrigo de las piezas (adentro de la pantalla).
    const total = largoLuz(), eje = d[0] ? 0 : d[1] ? 1 : 2, otros = [0, 1, 2].filter((i) => i !== eje);
    const medio = otros.map((i) => (k.min[i] + k.max[i]) / 2), lado = otros.map((i) => k.max[i] - k.min[i]);
    const pasos = [0, 0.14, -0.14, 0.28, -0.28];
    let mejor = null;
    for (const pa of pasos) {
      for (const pb of pasos) {
        const fuera = (Math.abs(pa) + Math.abs(pb)) * 6;
        if (mejor && 16 - fuera <= mejor.nota) continue;             // ni con todo a favor le gana al que ya hay
        for (let t = 0; t <= 24; t++) {
          // A lo largo del eje, del fondo hacia donde apunta la ampolleta.
          const s = (t / 24) * Math.max(0, k.max[eje] - k.min[eje] - total * 0.4);
          const desde = [0, 0, 0];
          desde[otros[0]] = medio[0] + pa * lado[0];
          desde[otros[1]] = medio[1] + pb * lado[1];
          desde[eje] = d[eje] > 0 ? k.min[eje] + s : k.max[eje] - s;
          if (ocupado(cuerpos, desde)) continue;
          // De dónde se sujeta: una pieza justo detrás del soquete. Una lámpara de techo cuelga de su cable.
          const apoyo = [3, 8, 16].some((q) => ocupado(cuerpos, mas(desde, d, -q)));
          if (mejor && (apoyo ? 16 : 8) - fuera <= mejor.nota) continue;
          if (!ejeLibre(cuerpos, desde, hacia)) continue;
          // Al abrigo: con piezas a los lados, adentro de la pantalla. Se mira a la altura del soquete y de la ampolleta.
          let ab = abrigo(cuerpos, mas(desde, d, 25), hacia, 300, k);
          if (ab < 4) ab = Math.max(ab, abrigo(cuerpos, mas(desde, d, 95), hacia, 300, k));
          // Solo donde se entiende: rodeada por tres lados, o por dos y sujeta de algo (o colgando de su cable).
          if (!(ab >= 3 || (ab >= 2 && (apoyo || cuelga)))) continue;
          const nota = (apoyo ? 8 : 0) + ab * 2 - fuera;
          if (mejor && nota <= mejor.nota) continue;
          if (cabe(cuerpos, desde, hacia)) mejor = { desde, hacia, por: "lugar", nota };
        }
      }
    }
    return mejor;
  }
  function dondeLaLuz(tipo, cuerpos, k, muro) {
    // Hacia dónde puede apuntar la ampolleta en cada tipo, en orden de preferencia.
    const lados = tipo === "lampara-techo" ? ["abajo", "arriba"] : tipo === "aplique" ? ["arriba", "abajo", haciaEje(muro.eje, -muro.lado)]
      : ["arriba", "abajo"];
    let mejor = null;
    for (const hacia of lados) {
      const en = haciaAlla(tipo === "lampara-techo", cuerpos, k, hacia);
      if (en && en.por === "hoyo") return en;
      if (en && (!mejor || en.nota > mejor.nota)) mejor = en;
    }
    return mejor;
  }

  function luz(tipo, cuerpos, k, muro, avisos) {
    const en = dondeLaLuz(tipo, cuerpos, k, muro);
    if (!en) {
      avisos.push({ frase: "Este diseño no dice dónde va la ampolleta: no trae un hoyo para el cable, y Talla no encontró un lugar al abrigo de la pantalla donde quepa.", valores: {} });
      return [];
    }
    if (en.por === "lugar") {
      avisos.push({ frase: "Este diseño no trae un hoyo para el cable: Talla dibujó la ampolleta donde cabe. Mira dónde se sujeta el soquete y por dónde sale el cable.", valores: {} });
    }
    const cs = ampolleta(en.desde, en.hacia), r = U.CABLE.diametro / 2;
    // El cable sale por detrás del soquete (por el hoyo, si lo hay) y sigue hasta donde vive el proyecto. Pasa por donde
    // tenga que pasar: es el único cuerpo de uso que puede cruzar una pieza.
    const sale = en.atras || en.desde;
    if (tipo === "lampara-techo") {
      const hasta = k.max[2] + U.CUELGA;
      if (hasta - sale[2] > 1) cs.push(cilindro("luz", "cable", "oscuro", r, hasta - sale[2], sale, "arriba", 0));
    } else if (tipo === "aplique") {
      const i = muro.eje, hasta = muro.lado > 0 ? k.max[i] : k.min[i], largo = Math.abs(hasta - sale[i]);
      if (largo > 1) cs.push(cilindro("luz", "cable", "oscuro", r, largo, sale, haciaEje(i, muro.lado), 0));
    } else {
      // Llega a la superficie donde está la lámpara y sale por el lado más cercano, apoyado en ella, hasta el enchufe.
      const piso = k.min[2], aDerecha = k.max[0] - sale[0] <= sale[0] - k.min[0], lado = aDerecha ? "derecha" : "izquierda", sx = aDerecha ? 1 : -1;
      const alBorde = Math.abs((aDerecha ? k.max[0] : k.min[0]) - sale[0]);
      let fin;
      if (en.hacia === "abajo") {
        // La ampolleta cuelga: el cable sale de lado por arriba, baja por fuera y sigue por la superficie.
        const xf = sale[0] + sx * (alBorde + 30);
        cs.push(cilindro("luz", "cable", "oscuro", r, alBorde + 30, sale, lado, 0));
        if (sale[2] - piso > 1) cs.push(cilindro("luz", "cable", "oscuro", r, sale[2] - piso, [xf, sale[1], sale[2]], "abajo", 1));
        cs.push(cilindro("luz", "cable", "oscuro", r, U.CABLE.sale - 30, [xf, sale[1], piso + r], lado, 2));
        fin = xf + sx * (U.CABLE.sale - 30);
      } else {
        if (sale[2] - piso > 1) cs.push(cilindro("luz", "cable", "oscuro", r, sale[2] - piso, sale, "abajo", 0));
        cs.push(cilindro("luz", "cable", "oscuro", r, alBorde + U.CABLE.sale, [sale[0], sale[1], piso + r], lado, 1));
        fin = sale[0] + sx * (alBorde + U.CABLE.sale);
      }
      cs.push(caja3("luz", "enchufe", "oscuro", 36, 26, 20, aDerecha ? fin : fin - 36, sale[1] - 13, piso));
    }
    return cs;
  }

  // ── Lo que lleva encima ──────────────────────────────────────────────────

  /** Suma a `cs` los cuerpos que no se topan con una pieza. Dice si entraron todos. */
  function pon(cs, cuerpos, ...nuevos) {
    if (nuevos.some((c) => choca(c, cuerpos))) return false;
    cs.push(...nuevos);
    return true;
  }

  function sobreLaMesa(tipo, cuerpos) {
    const t = cubierta(cuerpos, 40), que = U.SOBRE[tipo], cs = [];
    if (!t) return cs;
    const a = t.caja, z = a.max[2], L = a.max[0] - a.min[0] >= a.max[1] - a.min[1] ? 0 : 1, W = 1 - L;
    const largo = a.max[L] - a.min[L], fondo = a.max[W] - a.min[W], medio = [(a.min[0] + a.max[0]) / 2, (a.min[1] + a.max[1]) / 2];
    const en = (l, w) => { const p = [0, 0]; p[L] = l; p[W] = w; return p; };
    if (que === "loza") {
      // Un puesto por lado largo, o dos si la mesa da: el plato a 20 cm del canto y el vaso al lado.
      const alo = largo >= 1100 ? [0.27, 0.73] : [0.5], lados = fondo >= 650 ? [a.min[W] + 200, a.max[W] - 200] : [medio[W]];
      let n = 0;
      for (const w of lados) {
        for (const f of alo) {
          const p = en(a.min[L] + f * largo, w);
          if (!sePosa(cuerpos, t, p[0], p[1], 120, 20) || !pon(cs, cuerpos, disco("loza", "plato", "cosa", 130, 18, p[0], p[1], z, n))) continue;
          const v = en(a.min[L] + f * largo + 175, w + (w < medio[W] ? 70 : w > medio[W] ? -70 : 0));
          if (sePosa(cuerpos, t, v[0], v[1], 30, 120)) pon(cs, cuerpos, disco("loza", "vaso", "vidrio", 34, 120, v[0], v[1], z, n));
          n++;
        }
      }
    } else if (que === "libro") {
      const p = en(medio[L] - Math.min(90, largo * 0.18), medio[W]), q = en(medio[L] + Math.min(120, largo * 0.24), medio[W]);
      let hay = false;
      if (largo >= 330 && fondo >= 250 && sePosa(cuerpos, t, p[0], p[1], 70, 28)) {
        const lado = en(150, 215);
        hay = pon(cs, cuerpos, caja3("libro", "libro", "cosa", lado[0], lado[1], 28, p[0] - lado[0] / 2, p[1] - lado[1] / 2, z));
      }
      const taza = hay ? q : medio;
      if (sePosa(cuerpos, t, taza[0], taza[1], 36, 95)) pon(cs, cuerpos, disco("libro", "taza", "cosa", 40, 95, taza[0], taza[1], z));
    } else if (que === "computador" && largo >= 420 && fondo >= 330) {
      // Un computador portátil abierto al centro, con la pantalla hacia el fondo de la cubierta (+y, o +x si va de lado).
      const b = en(320, 220), s = en(320, 10), o = [medio[0] - b[0] / 2, medio[1] - b[1] / 2];
      const so = [0, 0];
      so[L] = o[L]; so[W] = o[W] + 210;
      pon(cs, cuerpos, caja3("computador", "base", "oscuro", b[0], b[1], 16, o[0], o[1], z),
        caja3("computador", "pantalla", "oscuro", s[0], s[1], 210, so[0], so[1], z + 16));
    }
    return cs;
  }

  /**
   * Los libros de una repisa o de un estante: una fila en cada tablero acostado que tenga lugar encima. En un estante de
   * varias baldas, la tapa de arriba queda libre: los libros van adentro.
   */
  function libros(cuerpos, muro) {
    const cs = [], anchos = [28, 36, 24, 40, 30, 34], altos = [215, 240, 190, 228, 205, 235];
    const tablas = acostados(cuerpos);
    let n = 0;
    for (const t of tablas.slice(!muro && tablas.length >= 3 ? 1 : 0, 7)) {
      const a = t.caja, z = a.max[2], L = a.max[0] - a.min[0] >= a.max[1] - a.min[1] ? 0 : 1, W = 1 - L;
      const largo = a.max[L] - a.min[L], hondo = a.max[W] - a.min[W], fondo = Math.min(150, hondo - 24);
      if (largo < 200 || fondo < 80) continue;
      // Parados hacia el lado de la pared, si se sabe cuál es; si no, al medio. Desde una punta y hasta cerca de la mitad:
      // el resto queda libre.
      const w0 = muro && muro.eje === W ? (muro.lado > 0 ? a.max[W] - fondo - 14 : a.min[W] + 14) : (a.min[W] + a.max[W]) / 2 - fondo / 2;
      let l = a.min[L] + 30, puestos = 0;
      for (let i = 0; i < 14 && puestos < 6 && l < a.min[L] + largo * 0.58; i++) {
        const g = anchos[(n + i) % anchos.length], centro = [0, 0, z];
        centro[L] = l + g / 2; centro[W] = w0 + fondo / 2;
        const h = Math.min(altos[(n + i) % altos.length], libreArriba(cuerpos, centro, 260) - 12);
        if (h >= 110 && sePosa(cuerpos, t, centro[0], centro[1], Math.min(g, fondo) / 2 - 2, h)) {
          const x = L === 0 ? l : w0, y = L === 0 ? w0 : l;
          if (pon(cs, cuerpos, caja3("libros", "libro", "cosa", L === 0 ? g : fondo, L === 0 ? fondo : g, h, x, y, z, cs.length))) puestos++;
        }
        l += g + 2;
      }
      n += 3;
    }
    return cs;
  }

  /** El colchón de una cama, sobre sus tablas acostadas, y la almohada del lado de la cabecera. */
  function colchon(cuerpos) {
    const ts = acostados(cuerpos);
    if (!ts.length) return [];
    // El nivel donde hay más tabla acostada: ahí va el colchón.
    let mejor = null;
    for (const t of ts) {
      const nivel = ts.filter((o) => Math.abs(o.caja.max[2] - t.caja.max[2]) <= 25), area = nivel.reduce((s, o) => s + o.area, 0);
      if (!mejor || area > mejor.area) mejor = { nivel, area, z: Math.max(...nivel.map((o) => o.caja.max[2])) };
    }
    const min = [0, 1].map((i) => Math.min(...mejor.nivel.map((o) => o.caja.min[i]))), max = [0, 1].map((i) => Math.max(...mejor.nivel.map((o) => o.caja.max[i])));
    for (const borde of [15, 40, 70]) {
      const a = max[0] - min[0] - 2 * borde, b = max[1] - min[1] - 2 * borde, cs = [];
      if (a < 400 || b < 400) return [];
      if (!pon(cs, cuerpos, caja3("colchon", "colchon", "cosa", a, b, 180, min[0] + borde, min[1] + borde, mejor.z))) continue;
      // La cabecera: la pieza parada más alta. La almohada va de ese lado; si no hay, hacia el fondo.
      const L = a >= b ? 0 : 1, paradas = cuerpos.filter((c) => c.cnc && Math.abs(C.direccion([0, 0, 1], c.rot)[2]) < 0.5)
        .map(cajaCuerpo).sort((p, q) => q.max[2] - p.max[2]);
      const alta = paradas[0], medio = (min[L] + max[L]) / 2;
      const alFinal = alta ? (alta.min[L] + alta.max[L]) / 2 >= medio : true;
      const ancho = Math.min(500, (L === 0 ? b : a) - 100);
      if (ancho >= 250) {
        const l0 = alFinal ? max[L] - borde - 60 - 320 : min[L] + borde + 60, w0 = (min[1 - L] + max[1 - L]) / 2 - ancho / 2;
        pon(cs, cuerpos, L === 0 ? caja3("colchon", "almohada", "cosa", 320, ancho, 90, l0, w0, mejor.z + 180)
          : caja3("colchon", "almohada", "cosa", ancho, 320, 90, w0, l0, mejor.z + 180));
      }
      return cs;
    }
    return [];
  }

  /** El cojín del asiento de un sofá: {cuerpos, alto}. */
  function cojin(cuerpos, k) {
    const asiento = asientoDe(cuerpos, k.min[2]);
    if (!asiento) return { cuerpos: [], alto: 0 };
    const a = asiento.caja, cs = [];
    for (const borde of [12, 35]) {
      const x = a.max[0] - a.min[0] - 2 * borde, y = a.max[1] - a.min[1] - 2 * borde;
      if (x >= 250 && y >= 250 && pon(cs, cuerpos, caja3("cojin", "cojin", "cosa", x, y, 100, a.min[0] + borde, a.min[1] + borde, a.max[2]))) {
        return { cuerpos: cs, alto: 100 };
      }
    }
    return { cuerpos: [], alto: 0 };
  }

  /** La planta de una maceta: tres hojas cruzadas que salen de adentro. */
  function planta(cuerpos, k) {
    const alto = k.max[2] - k.min[2], H = Math.max(240, alto * 1.15), A = Math.max(170, Math.min(k.max[0] - k.min[0], k.max[1] - k.min[1]) * 0.95);
    const mitad = [[0, 0], [0.1, 0.3], [0.5, 0.62], [0.24, 0.6], [0.34, 0.86], [0.11, 0.8], [0, 1]];
    const hoja = poli([...mitad, ...mitad.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x * A, y * H]));
    const c = [(k.min[0] + k.max[0]) / 2, (k.min[1] + k.max[1]) / 2, k.max[2] - Math.min(60, alto * 0.25)], cs = [];
    [0, 60, 120].forEach((g, i) => {
      const a = (g * Math.PI) / 180;
      pon(cs, cuerpos, cuerpo("planta", "hoja", "planta", hoja, 3, [c[0] - 1.5 * Math.sin(a), c[1] + 1.5 * Math.cos(a), c[2]], [90, 0, g], i));
    });
    return cs;
  }

  /** La pieza más grande que va de plano contra la pared: la cara de un reloj, el marco de un espejo. */
  function cara(cuerpos, muro) {
    const o = 1 - muro.eje;
    return cuerpos.filter((c) => c.cnc && Math.abs(C.direccion([0, 0, 1], c.rot)[muro.eje]) > 0.99)
      .map((c) => ({ c, caja: cajaCuerpo(c) }))
      .sort((p, q) => (q.caja.max[o] - q.caja.min[o]) * (q.caja.max[2] - q.caja.min[2]) - (p.caja.max[o] - p.caja.min[o]) * (p.caja.max[2] - p.caja.min[2]))[0] || null;
  }
  /**
   * Un cuerpo plano puesto delante de la cara, mirando hacia afuera de la pared. `contorno`: en un dibujo donde x va a lo
   * largo de la pared y la y sube, con el origen en `centro` ([a lo largo, alto]). Queda a `separa` mm de la cara.
   */
  function alFrente(que, parte, material, contorno, grueso, f, muro, centro, separa, n) {
    const e = muro.eje, frente = muro.lado > 0 ? f.caja.min[e] : f.caja.max[e];
    if (e === 1) {
      // Con este giro el cuerpo se estira hacia −y.
      const y = muro.lado > 0 ? frente - separa : frente + separa + grueso;
      return cuerpo(que, parte, material, contorno, grueso, [centro[0], y, centro[1]], [90, 0, 0], n);
    }
    // Con este, hacia +x.
    const x = muro.lado > 0 ? frente - separa - grueso : frente + separa;
    return cuerpo(que, parte, material, contorno, grueso, [x, centro[0], centro[1]], [90, 0, 90], n);
  }
  /** Las agujas de un reloj, en el hoyo del centro de su cara (o en su centro, si no trae hoyo). Marcan las diez y diez. */
  function agujas(cuerpos, muro) {
    const f = cara(cuerpos, muro);
    if (!f) return [];
    const o = 1 - muro.eje, a = f.caja, R = Math.min(a.max[o] - a.min[o], a.max[2] - a.min[2]) / 2;
    if (R < 60) return [];
    let centro = [(a.min[o] + a.max[o]) / 2, (a.min[2] + a.max[2]) / 2];
    const eje = hoyos([f.c], [3, 16]).map((h) => [h.abajo[o], h.abajo[2]])
      .sort((p, q) => Math.hypot(p[0] - centro[0], p[1] - centro[1]) - Math.hypot(q[0] - centro[0], q[1] - centro[1]))[0];
    if (eje && Math.hypot(eje[0] - centro[0], eje[1] - centro[1]) < R * 0.5) centro = eje;
    const ancho = Math.max(6, R * 0.05);
    const aguja = (largo, grados) => {
      const g = (grados * Math.PI) / 180, d = [Math.sin(g), Math.cos(g)], n = [d[1], -d[0]];
      return poli([[-0.14 * largo, -1], [-0.14 * largo, 1], [largo, 0.5], [largo, -0.5]].map(([s, w]) => [d[0] * s + (n[0] * w * ancho) / 2, d[1] * s + (n[1] * w * ancho) / 2]));
    };
    const cs = [];
    pon(cs, cuerpos, alFrente("agujas", "hora", "oscuro", aguja(R * 0.5, -60), 2, f, muro, centro, 1),
      alFrente("agujas", "minutos", "oscuro", aguja(R * 0.74, 60), 2, f, muro, centro, 3.5),
      alFrente("agujas", "eje", "oscuro", circulo(Math.max(5, R * 0.05)), 7, f, muro, centro, 1));
    return cs;
  }

  /**
   * Lo que llena la abertura más grande de una pieza: el vidrio de un espejo o la pantalla de un arcade. Va dentro de la
   * abertura, a medio grueso de la pieza. `sirve(c)` dice en qué piezas se busca.
   */
  function enLaAbertura(que, parte, material, cuerpos, grueso, ladoMin, sirve) {
    let mejor = null;
    for (const c of cuerpos) {
      if (!c.cnc || !sirve(c)) continue;
      const suya = G.caja(G.leerContorno(c.contorno));
      for (const h of c.huecos || []) {
        const kh = G.caja(G.leerContorno(h)), area = kh.ancho * kh.alto;
        if (kh.ancho < ladoMin || kh.alto < ladoMin || area < 0.1 * suya.ancho * suya.alto) continue;
        if (!mejor || area > mejor.area) mejor = { c, h, area };
      }
    }
    if (!mejor) return [];
    const c = mejor.c, g = Math.min(grueso, c.grueso), cs = [];
    pon(cs, cuerpos, cuerpo(que, parte, material, mejor.h, g, C.puntoGlobal([0, 0], Math.max(0, c.grueso / 2 - g / 2), c.pos, c.rot), c.rot));
    return cs;
  }
  /** El espejo: en la abertura de su marco; si el marco no tiene abertura, pegado por delante, más chico que la pieza. */
  function espejo(cuerpos, muro) {
    const enMarco = enLaAbertura("vidrio", "espejo", "vidrio", cuerpos, 3, 60, (c) => Math.abs(C.direccion([0, 0, 1], c.rot)[muro.eje]) > 0.99);
    const f = enMarco.length ? null : cara(cuerpos, muro);
    if (!f) return enMarco;
    const o = 1 - muro.eje, a = f.caja, centro = [(a.min[o] + a.max[o]) / 2, (a.min[2] + a.max[2]) / 2];
    // La forma de la pieza, vista de frente y achicada hacia su centro.
    const ag = C.aGlobal(f.c.pos, f.c.rot), pts = G.leerContorno(f.c.contorno).map((p) => { const q = ag(p, 0); return [(q[o] - centro[0]) * 0.82, (q[2] - centro[1]) * 0.82]; });
    if (pts.length < 3) return [];
    const cs = [];
    pon(cs, cuerpos, alFrente("vidrio", "espejo", "vidrio", poli(pts), 3, f, muro, centro, 0.5));
    return cs;
  }

  /** Los botones puestos en sus recortes: cada componente «boton-…» de una pieza, asomado por las dos caras. */
  function botones(receta, cuerpos) {
    const cs = [], piezas = new Map((Array.isArray(receta.piezas) ? receta.piezas : []).filter((p) => p && p.id).map((p) => [p.id, p]));
    for (const c of cuerpos) {
      const p = c.cnc && piezas.get(c.id);
      for (const x of p && Array.isArray(p.componentes) ? p.componentes : []) {
        const m = x && /^boton-(\d+)$/.exec(String(x.componente));
        if (!m || !num(x.x) || !num(x.y) || cs.length >= 40) continue;
        // Más angosto que su recorte: lo que se dibuja es el émbolo, que pasa por el hoyo.
        pon(cs, cuerpos, cuerpo("botones", "boton", "acento", circulo(Number(m[1]) / 2 - 0.8, x.x, x.y), c.grueso + 16,
          C.puntoGlobal([0, 0], -8, c.pos, c.rot), c.rot, `${c.copia || 0}-${cs.length}`));
      }
    }
    return cs;
  }

  /** Los mangos de un taca taca, uno en cada barra y alternando el lado, y la pelota en la cancha. */
  function mangos(cuerpos) {
    const cs = [];
    const barras = cuerpos.filter((c) => c.clase === "extra" && /redond/.test(String(c.forma)) && Math.abs(C.direccion([0, 0, 1], c.rot)[2]) < 0.1).slice(0, 8);
    barras.forEach((b, i) => {
      const d = C.direccion([0, 0, 1], b.rot), largo = 110;
      const desde = i % 2 ? mas(b.pos, d, -largo) : mas(b.pos, d, b.grueso);
      pon(cs, cuerpos, cuerpo("mangos", "mango", "oscuro", circulo(16), largo, desde, b.rot, i));
    });
    if (!barras.length) return cs;
    // La cancha: el tablero acostado más grande, lo corte la CNC o se compre hecho.
    const cancha = cuerpos.filter((c) => Math.abs(C.direccion([0, 0, 1], c.rot)[2]) > 0.99 && (c.cnc || /tablero/.test(String(c.forma))))
      .map(cajaCuerpo).sort((p, q) => (q.max[0] - q.min[0]) * (q.max[1] - q.min[1]) - (p.max[0] - p.min[0]) * (p.max[1] - p.min[1]))[0];
    if (cancha) {
      const p = [(cancha.min[0] + cancha.max[0]) / 2 + 45, (cancha.min[1] + cancha.max[1]) / 2 + 30, cancha.max[2]];
      const pelota = bola("mangos", "pelota", "acento", 17, p);
      if (!pelota.some((c) => choca(c, cuerpos))) cs.push(...pelota);
    }
    return cs;
  }

  /** Lo que lleva encima o adentro cada tipo de objeto, además del lugar, de la luz y de la persona. */
  function loSuyo(tipo, receta, cuerpos, k, muro) {
    const cs = botones(receta, cuerpos);
    if (U.SOBRE[tipo]) cs.push(...sobreLaMesa(tipo, cuerpos));
    else if (tipo === "repisa" || tipo === "estante") cs.push(...libros(cuerpos, tipo === "repisa" ? muro : null));
    else if (tipo === "cama") cs.push(...colchon(cuerpos));
    else if (tipo === "maceta") cs.push(...planta(cuerpos, k));
    else if (tipo === "reloj") cs.push(...agujas(cuerpos, muro));
    else if (tipo === "espejo") cs.push(...espejo(cuerpos, muro));
    else if (tipo === "bartop" || tipo === "arcade") {
      cs.push(...enLaAbertura("pantalla", "pantalla", "pantalla", cuerpos, 6, 100, (c) => Math.abs(C.direccion([0, 0, 1], c.rot)[2]) < 0.9));
    } else if (tipo === "taca-taca" || tipo === "taca-taca-grande") cs.push(...mangos(cuerpos));
    return cs;
  }

  // ── Todo junto ───────────────────────────────────────────────────────────

  /** La receta con todo corrido hacia arriba: lo que va en la pared o cuelga del techo no se dibuja en el suelo. */
  function subir(receta, mm) {
    return { ...receta, ensamble: (Array.isArray(receta.ensamble) ? receta.ensamble : []).map((e) => (e && Array.isArray(e.pos)
      ? { ...e, pos: [e.pos[0], e.pos[1], (Number(e.pos[2]) || 0) + mm] } : e)) };
  }

  /**
   * Lo que el proyecto lleva cuando se usa: {cuerpos, lugar, lleva, avisos, necesita, sube}.
   * `cuerpos`: los cuerpos de clase «uso». `lugar`: «suelo», «mesa», «pared», «techo» o «». `lleva`: los grupos que se
   * dibujaron, sin repetir («mesa», «persona», «luz»…). `avisos`: lo que hay que mirar, como frases con valores.
   * `necesita`: lo que hace falta para usarlo y la CNC no corta. `sube`: cuánto se levanta el proyecto del suelo en el
   * dibujo (lo que va en la pared o cuelga). Nunca lanza: una receta que no se entiende no lleva nada.
   */
  U.de = function (receta) {
    const nada = { cuerpos: [], lugar: "", lleva: [], avisos: [], necesita: [], sube: 0 };
    try {
      if (!receta || typeof receta !== "object" || !G || !C) return nada;
      const tipo = String(receta.categoria || ""), donde = U.LUGAR[tipo] || "", necesita = (U.NECESITA[tipo] || []).slice();
      const limpia = { ...receta, cuerpos: undefined };
      const k0 = cajaDe(C.de(limpia));
      if (!k0) return { ...nada, necesita };
      let sube = 0;
      if (U.SUBE[donde]) {
        const [parte, min, max] = U.SUBE[donde];
        const lado = donde === "pared" ? Math.max(k0.max[0] - k0.min[0], k0.max[1] - k0.min[1], k0.max[2] - k0.min[2]) : k0.max[2] - k0.min[2];
        sube = Math.max(0, Math.round(entre(parte * lado, min, max) - k0.min[2]));
      }
      const cuerpos = C.de(sube ? subir(limpia, sube) : limpia), k = cajaDe(cuerpos), avisos = [];
      const muro = donde === "pared" ? muroDe(cuerpos, k) : { eje: 1, lado: 1 };
      const cs = lugar(donde, k, muro);
      const blando = tipo === "sofa" ? cojin(cuerpos, k) : { cuerpos: [], alto: 0 };
      cs.push(...blando.cuerpos, ...persona(tipo, donde, cuerpos, k, blando.alto));
      if (U.CON_LUZ.includes(tipo)) cs.push(...luz(tipo, cuerpos, k, muro, avisos));
      cs.push(...loSuyo(tipo, receta, cuerpos, k, muro));
      return { cuerpos: cs, lugar: donde, lleva: [...new Set(cs.map((c) => c.que))], avisos, necesita, sube };
    } catch {
      return nada;
    }
  };
  /**
   * La receta lista para dibujarse en uso: con sus cuerpos de uso y, si va en la pared o cuelga, levantada del suelo.
   * No cambia la que recibe. `uso`: lo que devolvió U.de para esa receta, si ya se tiene.
   */
  U.con = function (receta, uso) {
    const u = uso || U.de(receta);
    if (!u.cuerpos.length) return receta;
    const base = u.sube ? subir(receta, u.sube) : receta;
    return { ...base, cuerpos: [...(Array.isArray(receta.cuerpos) ? receta.cuerpos : []), ...u.cuerpos] };
  };

  globalThis.TallaUso = U;
  if (typeof module !== "undefined" && module.exports) module.exports = U;
})();
