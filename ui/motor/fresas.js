// Las fresas: qué forma tiene cada una, qué puede cortar y cuál es la mejor para esta pieza en este material.
//
// Esto no es una lista de repuestos. Es la parte del programa que sabe que una fresa recta de dos filos en acrílico derrite el
// plástico y lo vuelve a soldar en el corte; que el terciado se astilla por la cara de arriba con una espiral que sube y por la
// de abajo con una que baja, y que por eso existe la de compresión; que el MDF no hace viruta sino polvo y se come una fresa de
// acero rápido; y que una fresa es REDONDA, así que una caja cuadrada no queda cuadrada por más que el dibujo diga que sí.
//
// Tres cosas hace:
//   · `elegir(material, operacion, geometria)` devuelve la mejor fresa para eso, con el porqué en palabras.
//   · `revisar(receta)` bloquea lo que no se puede cortar: la fresa no cabe en el radio, no llega al fondo, no sirve para esa
//     operación, o es la que arruina ese material.
//   · `corte(material, fresa)` da las revoluciones, el avance y la pasada con que se parte.
//
// De dónde salen los números: son valores de partida conservadores para una router de pórtico 6090 con husillo chico, armados
// del avance por diente que recomiendan los fabricantes de fresas para cada material. NO están medidos en la máquina de David.
// El primer corte de cada material se hace en un retazo y se corrige desde ahí; cuando haya perfil de máquina (fase 4) y un
// corte real, esta tabla se calibra. Pasarse de avance rompe la fresa; quedarse corto quema la pieza.
//
// Expone globalThis.TallaFresas. En Node: require("ui/motor/geometria.js") primero.
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const F = {};

  /**
   * Las formas de fresa que entiende Talla. Para cada una: cuántos filos trae, qué deja el fondo, qué operaciones hace, hacia
   * dónde saca la viruta (`viruta`: arriba, abajo o las-dos; sin dato, hacia los lados) y qué hace bien y mal. `id` de una fresa es «familia-número»: recta-6, espiral-abajo-6, o-flute-3, v-60.
   */
  F.FAMILIAS = {
    "recta": {
      filos: 2, fondo: "plano", hace: ["contorno", "cajera", "ranura"],
      nombre: "fresa recta de {d} mm",
      dice: "Dos filos derechos. La más común y la más barata. En madera y MDF anda bien; en plástico derrite.",
    },
    "espiral-arriba": {
      filos: 2, fondo: "plano", hace: ["contorno", "cajera", "ranura"], viruta: "arriba",
      nombre: "espiral ascendente de {d} mm",
      dice: "La viruta sale para arriba, así el fondo queda limpio y no se tapa el corte. Astilla la cara de arriba.",
    },
    "espiral-abajo": {
      filos: 2, fondo: "plano", hace: ["contorno", "cajera", "ranura"], viruta: "abajo",
      nombre: "espiral descendente de {d} mm",
      dice: "Empuja la viruta hacia abajo y deja la cara de arriba impecable. No limpia el fondo: no sirve para cajeras hondas.",
    },
    "compresion": {
      filos: 2, fondo: "plano", hace: ["contorno"], minimo: 6, viruta: "las-dos",
      nombre: "fresa de compresión de {d} mm",
      dice: "Sube abajo y baja arriba a la vez: las DOS caras quedan sin astillar. Es la fresa del terciado y del enchapado.",
    },
    "o-flute": {
      filos: 1, fondo: "plano", hace: ["contorno", "cajera", "ranura"], viruta: "arriba",
      nombre: "fresa de un filo (O-flute) de {d} mm",
      dice: "Un solo filo pulido y mucho espacio para la viruta: el plástico sale entero en vez de derretirse y volver a pegarse.",
    },
    "ball": {
      filos: 2, fondo: "redondo", hace: ["cajera", "grabado"], viruta: "arriba",
      nombre: "fresa de punta redonda de {d} mm",
      dice: "Deja el fondo con forma de media caña. Para relieve y curvas, no para un fondo plano.",
    },
    "v": {
      filos: 2, fondo: "punta", hace: ["v-carve", "grabado"], grados: true,
      nombre: "fresa en V de {d}°",
      dice: "Termina en punta: el ancho del corte depende de cuánto baje. Es lo que deja las letras con filo.",
    },
    "grabador": {
      filos: 1, fondo: "plano", hace: ["grabado"],
      nombre: "punta de grabar de {d} mm",
      dice: "Marca la superficie sin atravesarla. Para líneas finas y números.",
    },
    "broca": {
      filos: 2, fondo: "punta", hace: ["taladro"], viruta: "arriba",
      nombre: "broca de {d} mm",
      dice: "Hace el agujero de un tiro, sin mover la máquina. Más rápida y más redonda que un agujero fresado.",
    },
    "avellanador": {
      filos: 3, fondo: "cono", hace: ["avellanado"],
      nombre: "avellanador de {d} mm",
      dice: "Hunde la cabeza del tornillo para que quede al ras de la madera.",
    },
  };

  /**
   * La máquina. Esto es lo que de verdad manda al elegir una fresa, y por eso va antes que el gusto.
   * Una 6090 corriente trae husillo de 1,5 kW refrigerado por aire con tuerca ER11, y una ER11 aprieta hasta 7 mm de vástago:
   * de ahí sale que el tope real sea 6,35 mm (1/4"), no 12. Una fresa de 12 mm no entra en la tuerca, y si entrara el husillo
   * no tiene fuerza para moverla. El avance tampoco es libre: el pórtico de una 6090 no corta parejo más allá de unos
   * 2500 mm/min, y pasarse de ahí se nota en el canto antes que en el amperímetro. Y la pasada no la pone la fresa sino el
   * husillo: una fresa de 6 mm aguanta bajar 6 mm de una vez, pero 1,5 kW por aire se ahoga; 4 mm es lo que saca.
   *
   * Son los datos de una 6090 GENÉRICA, a propósito conservadores: de la máquina del taller todavía no tenemos el área útil, la
   * potencia ni la tuerca. Cuando lleguen (basta una foto de la placa del husillo y de la tuerca), esto se corrige y el código G
   * queda calibrado. Mientras, la app elige como si la máquina fuera la más modesta de su clase.
   */
  F.MAQUINA = {
    nombre: "6090 genérica",
    diametroMax: 6.35,            // tuerca ER11: hasta 7 mm de vástago
    avanceMax: 2500,              // mm/min: más que esto, el pórtico no va parejo
    pasadaMax: 4.0,               // mm por vuelta: un husillo de 1,5 kW por aire no saca más en MDF de 15, aunque la fresa sí
    rpm: [8000, 24000],           // lo que da un husillo de 1,5 kW por aire
    calibrada: false,             // false: nadie midió esto en una máquina. La interfaz lo dice.
    // La superficie de corte: lo que la fresa alcanza de tope a tope, [ancho en X, largo en Y] en mm. NO es la medida de la
    // mesa: es el recorrido. 600 × 900 es la nominal de una 6090, y `areaMedida` dice si alguien la midió en la máquina de
    // verdad (Ajustes → Tu máquina). De aquí salen tres cosas: qué pieza no cabe (abajo, en `revisar`), en qué paños hay que
    // trozar una plancha, y más adelante el acomodo de los cortes y el tope del código G.
    area: [600, 900],
    areaMedida: false,
    // La franja libre: los milímetros de cada orilla del paño donde la fresa no entra, ni cortando ni de viaje. Es el lugar
    // de las prensas o de los tornillos que sujetan la tabla a la mesa. 3 mm es lo que Talla deja siempre; quien sujeta
    // por las orillas anota en Ajustes cuánto se meten sus prensas. De aquí sale el borde del acomodo (ui/motor/alcanza.js),
    // lo que bloquea el plan de corte (ui/motor/corte.js) y lo que revisa bin/codigo_revisa.py sobre el archivo.
    margen: 3,
  };
  //: La nominal, para volver a ella cuando la persona borra su medida.
  const AREA_NOMINAL = [600, 900];
  //: La franja libre que Talla deja si nadie anota otra, y lo más que se puede pedir, en mm.
  F.MARGEN = 3;
  F.MARGEN_MAX = 100;

  /**
   * La superficie de corte medida en la máquina de verdad, en mm. Con algo que no sea dos medidas posibles, vuelve a la
   * nominal. Devuelve si quedó una medida de la persona.
   */
  F.superficie = function (ancho, largo) {
    const ok = [ancho, largo].every((v) => typeof v === "number" && Number.isFinite(v) && v >= 100 && v <= 5000);
    F.MAQUINA.area = ok ? [ancho, largo] : AREA_NOMINAL.slice();
    F.MAQUINA.areaMedida = ok;
    return ok;
  };
  /**
   * La franja libre por lado que la persona anotó, en mm enteros. Con algo que no sea un número entre 0 y F.MARGEN_MAX,
   * vuelve a la de siempre. Devuelve si quedó la de la persona.
   */
  F.franja = function (mm) {
    const ok = typeof mm === "number" && Number.isInteger(mm) && mm >= 0 && mm <= F.MARGEN_MAX;
    F.MAQUINA.margen = ok ? mm : F.MARGEN;
    return ok;
  };
  /** ¿Un rectángulo de a × b mm cabe en la superficie de corte, derecho o girado un cuarto de vuelta? */
  F.cabe = function (a, b) {
    const [x, y] = F.MAQUINA.area;
    return (a <= x + 1e-6 && b <= y + 1e-6) || (b <= x + 1e-6 && a <= y + 1e-6);
  };

  //: Los diámetros que se consiguen, en mm. 3,175 y 6,35 son 1/8" y 1/4": los dos vástagos de casi toda fresa de router china.
  F.DIAMETROS = [1, 2, 3, 3.175, 4, 6, 6.35, 8, 10, 12];
  /**
   * Las que de verdad se encuentran, en orden de qué tan fácil es conseguirlas. Entre dos diámetros casi iguales, la app elige
   * la que se vende, no la más grande por 0,35 mm: 6,35 es 1/4" y 6 es la métrica, y en Chile la que está en el cajón es la de
   * 6. Pedir una fresa que la persona no tiene es un error, no un detalle.
   * Cuando la app aprenda qué fresas hay en el taller (ver el cajón de fresas en los ajustes), esta lista se reemplaza por esa.
   */
  F.COMUNES = [6, 3, 8, 4, 12, 6.35, 3.175, 10, 2, 1];

  //: Cuánto corta de largo cada diámetro, en mm, en una fresa corriente. Una fresa más larga que esto se dobla y vibra.
  const LARGO_UTIL = { 1: 4, 2: 8, 3: 12, 3.175: 17, 4: 15, 6: 22, 6.35: 25, 8: 30, 10: 35, 12: 40 };
  F.LARGO_UTIL = LARGO_UTIL;          // la repite bin/codigo_revisa.py, y pruebas/test_app.py revisa que digan lo mismo

  /**
   * Qué pide cada material, y es lo que cambia todo al cambiar de material:
   *   `familias`: en orden, las que sirven, SEGÚN LA SITUACIÓN, porque no es la misma fresa:
   *       `pasa`   atravesar la plancha de lado a lado (el contorno de la pieza).
   *       `encima` quedarse arriba sin atravesar (un grabado, un rebaje, una ranura poco honda).
   *       `cajera` vaciar por dentro, donde la viruta tiene que salir del hueco o se traba.
   *     Una espiral descendente deja la cara de arriba impecable, y por eso es la mejor para `encima`; pero en un corte que
   *     atraviesa empuja todo el polvo hacia abajo y tapa el corte, así que ahí es la peor.
   *   `filosMax`: cuántos filos aguanta el material. En los plásticos y en el panel de aluminio es UNO: lo que los arruina es
   *     el calor, y cada filo de más es calor de más. Con dos filos el plástico se derrite, se vuelve a soldar atrás de la
   *     fresa, el corte se cierra, la fresa se traba y la plancha se puede rajar entera. Es una regla por número de filos y no
   *     por nombre de fresa a propósito: una espiral de dos filos derrite igual que una recta de dos filos.
   *   `prohibidas`: las que arruinan la pieza por su forma, además de los filos, con el porqué.
   *   `diente`: cuánto avanza por filo, en mm. De aquí sale el avance: avance = rpm × filos × diente.
   *   `rpm`: revoluciones con que partir.
   *   `pasada`: cuánto baja en cada vuelta, como fracción del diámetro.
   */
  F.MATERIALES = {
    mdf: {
      familias: { pasa: ["espiral-arriba", "recta", "compresion"], encima: ["espiral-abajo", "recta"],
                  cajera: ["espiral-arriba", "recta"] },
      prohibidas: {}, diente: 0.15, rpm: 18000, pasada: 1.0,
      dice: "No hace viruta, hace polvo, y el polvo se come el acero rápido: la fresa tiene que ser de carburo.",
    },
    terciado: {
      familias: { pasa: ["compresion", "espiral-arriba", "recta"], encima: ["espiral-abajo", "recta"],
                  cajera: ["espiral-arriba", "recta"] },
      prohibidas: {}, diente: 0.13, rpm: 18000, pasada: 0.8,
      dice: "Se astilla en las dos caras. La de compresión es la que resuelve las dos de una vez.",
    },
    pino: {
      familias: { pasa: ["espiral-arriba", "recta", "compresion"], encima: ["espiral-abajo", "recta"],
                  cajera: ["espiral-arriba", "recta"] },
      prohibidas: {}, diente: 0.18, rpm: 18000, pasada: 1.0,
      dice: "Blando y resinoso: la viruta tiene que salir o se pega al filo y quema la madera.",
    },
    nativa: {
      familias: { pasa: ["espiral-arriba", "compresion", "recta"], encima: ["espiral-abajo", "recta"],
                  cajera: ["espiral-arriba", "recta"] },
      prohibidas: {}, diente: 0.12, rpm: 16000, pasada: 0.5,
      dice: "Dura y densa: menos pasada y más avance, porque lo que la quema es ir lento.",
    },
    acrilico: {
      familias: { pasa: ["o-flute"], encima: ["o-flute"], cajera: ["o-flute"] },
      filosMax: 1,
      prohibidas: {
        "recta": "dos filos derechos en acrílico derriten el plástico y lo vuelven a soldar atrás de la fresa: el corte se cierra, la fresa se traba y la plancha se puede rajar entera",
        "espiral-abajo": "empuja la viruta derretida hacia abajo y la deja dentro del corte",
      },
      diente: 0.15, rpm: 14000, pasada: 0.6,
      dice: "Lo que arruina el acrílico es el calor, no la fuerza: un filo solo, pulido, y aire para sacar la viruta.",
    },
    pvc: {
      familias: { pasa: ["o-flute", "espiral-arriba", "recta"], encima: ["o-flute", "espiral-abajo"],
                  cajera: ["o-flute", "espiral-arriba"] },
      prohibidas: {}, diente: 0.20, rpm: 14000, pasada: 1.0,
      dice: "Espumado y blando: corta fácil, pero a muchas revoluciones se vuelve chicle.",
    },
    policarbonato: {
      familias: { pasa: ["o-flute"], encima: ["o-flute"], cajera: ["o-flute"] },
      filosMax: 1,
      prohibidas: {
        "recta": "el policarbonato es más chicloso que el acrílico: dos filos derechos lo derriten y lo sueldan al corte",
      },
      diente: 0.10, rpm: 12000, pasada: 0.5,
      dice: "El más chicloso de todos. Despacio, un filo, y sin dejar que se caliente.",
    },
    "aluminio-compuesto": {
      familias: { pasa: ["o-flute"], encima: ["o-flute"], cajera: ["o-flute"] },
      filosMax: 1,
      prohibidas: {
        "recta": "el núcleo del panel es plástico: dos filos lo derriten y lo pegan entre las dos láminas de aluminio",
      },
      diente: 0.08, rpm: 20000, pasada: 0.3,
      dice: "Dos láminas de aluminio con plástico al medio. Un filo, pasadas chicas y lubricante en el corte.",
    },
  };

  const frase = (f, v) => ({ frase: f, valores: v || {} });
  /** La frase en español ya armada: para las pruebas y para quien no traduce. */
  F.texto = (p) => String(p.frase).replace(/\{(\w+)\}/g, (_, k) => (k in p.valores ? p.valores[k] : `{${k}}`));
  const malo = (f, v, g) => ({ frase: f, valores: v || {}, gravedad: g || "aviso" });

  /** Lee el id de una fresa: {familia, numero, diametro, filos, largoUtil}. Un id que no se entiende devuelve familia null. */
  F.leer = function (id) {
    const t = String(id || "");
    // La familia puede traer guiones («espiral-abajo-6»): se prueba la más larga que calce.
    for (const nombre of Object.keys(F.FAMILIAS).sort((a, b) => b.length - a.length)) {
      const m = new RegExp("^" + nombre + "-(\\d+(?:\\.\\d+)?)$").exec(t);
      if (!m) continue;
      const n = Number(m[1]);
      const fam = F.FAMILIAS[nombre];
      return {
        id: t, familia: nombre, numero: n, filos: fam.filos, fondo: fam.fondo, hace: fam.hace, viruta: fam.viruta || "",
        diametro: fam.grados ? null : n,
        largoUtil: fam.grados ? null : (LARGO_UTIL[n] || Math.round(n * 3.5)),
      };
    }
    return { id: t, familia: null, numero: null, diametro: null, largoUtil: null };
  };

  /** El nombre de una fresa en palabras: {frase, valores}. */
  F.nombre = function (id) {
    const f = F.leer(id);
    if (!f.familia) return frase("fresa «{id}»", { id: f.id });
    return frase(F.FAMILIAS[f.familia].nombre, { d: _corto(f.numero) });
  };
  const _corto = (x) => String(x).replace(".", ",");

  /** El diámetro que se consigue más cerca de `d` sin pasarse. */
  const cabe = (d) => {
    let mejor = null;
    for (const x of F.DIAMETROS) if (x <= d + 1e-9 && (mejor === null || x > mejor)) mejor = x;
    return mejor;
  };

  /**
   * El radio más apretado que la fresa tiene que alcanzar en un contorno, en mm. 0 quiere decir esquina viva: ninguna fresa
   * la hace, y ahí hace falta alivio.
   *
   * `dentro` dice de qué lado va la fresa, y cambia todo:
   *   dentro = true  → vaciando un hueco o una cajera: la fresa va POR DENTRO, así que las cuatro esquinas de un rectángulo
   *                    son esquinas donde tiene que meterse. Son las que importan para que una espiga cuadrada entre.
   *   dentro = false → cortando el borde de la pieza: la fresa va por fuera, y solo aprietan las esquinas cóncavas (las
   *                    entrantes). Las salientes las hace cualquier fresa.
   */
  F.radioInterno = function (pts, dentro) {
    const haciaDentro = dentro === undefined ? true : !!dentro;
    let menor = Infinity;
    const n = pts.length;
    if (n < 3) return 0;
    const signo = (G.area(pts) >= 0 ? 1 : -1) * (haciaDentro ? -1 : 1);
    for (let i = 0; i < n; i++) {
      const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
      const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
      const lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]);
      if (lu < 1e-6 || lv < 1e-6) continue;
      const cruz = ((u[0] * v[1] - u[1] * v[0]) / (lu * lv)) * signo;
      const punto = (u[0] * v[0] + u[1] * v[1]) / (lu * lv);
      const giro = Math.atan2(cruz, punto);
      if (giro < -0.05) {
        // Con tres puntos seguidos no hay radio: o la esquina es viva, o viene de un arco ya convertido en tramos cortos y
        // entonces el radio se estima con la cuerda y el ángulo del quiebre.
        const cuerda = Math.min(lu, lv);
        const vivo = Math.abs(giro) > 0.35;         // 20° o más en un solo paso: es una esquina, no una curva
        menor = Math.min(menor, vivo ? 0 : cuerda / (2 * Math.sin(Math.abs(giro) / 2)));
      }
    }
    return menor === Infinity ? Infinity : menor;
  };

  /** Lo más angosto de un contorno, en mm: el ancho de una caja, por girada que esté. La misma cuenta de armable.js. */
  function _angosto(pts) {
    let menor = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 1e-9) continue;
      const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      let lo = Infinity, hi = -Infinity;
      for (const q of pts) { const d = q[0] * nx + q[1] * ny; if (d < lo) lo = d; if (d > hi) hi = d; }
      if (hi - lo < menor) menor = hi - lo;
    }
    return menor;
  }

  /** En qué situación trabaja la fresa: atravesar, quedarse arriba, o vaciar por dentro. De aquí sale qué forma sirve. */
  F.situacion = function (operacion, profundidad, grueso) {
    if (operacion === "cajera") return "cajera";
    if (operacion === "contorno") return (profundidad || 0) >= (grueso || profundidad || 1) - 0.05 ? "pasa" : "encima";
    if (operacion === "ranura") return (profundidad || 0) >= (grueso || 1) - 0.05 ? "pasa" : "encima";
    return "encima";
  };

  /**
   * La mejor fresa para una operación, con el porqué. `geometria` es opcional:
   *   {radio} el radio más apretado que tiene que alcanzar, {profundidad} cuánto baja, {ancho} el canal más angosto por donde
   *   tiene que pasar, {grueso} el grueso del material (para saber si atraviesa).
   * Devuelve {id, nombre, forma, material, corte, avisos} o null si no hay ninguna que sirva.
   *
   * El diámetro se elige así, en este orden, porque es el orden en que mandan las razones:
   *   1. No puede ser más grande que lo que aprieta la tuerca de la máquina (F.MAQUINA.diametroMax).
   *   2. Tiene que caber por donde va: en el canal más angosto, y en la esquina más apretada.
   *   3. Tiene que llegar al fondo: una fresa fina no corta largo.
   *   4. De las que quedan, la más gruesa, porque se dobla menos, vibra menos y deja mejor canto.
   */
  F.elegir = function (material, operacion, geometria) {
    const m = F.MATERIALES[material];
    if (!m) return null;
    const g = geometria || {};
    if (operacion === "taladro") return _simple("broca", cabe(Math.min(g.ancho || 4, F.MAQUINA.diametroMax)) || 3, material, operacion, g);
    if (operacion === "avellanado") return _simple("avellanador", 10, material, operacion, g);
    if (operacion === "v-carve") return _simple("v", 60, material, operacion, g);
    // Grabar es seguir una línea sin atravesar: lo hace la punta en V, que deja la línea más fina mientras menos baja.
    if (operacion === "grabado") return _simple("v", 60, material, operacion, g);

    let tope = F.MAQUINA.diametroMax;
    if (Number.isFinite(g.ancho)) tope = Math.min(tope, g.ancho);
    // Una esquina viva no la hace ninguna fresa, así que no se baja el diámetro por ella: se corta con la que entre por el
    // canal y la esquina se resuelve con alivio. Bajar el diámetro ahí daría una fresa de 1 mm y el mismo problema.
    if (Number.isFinite(g.radio) && g.radio > 0.05) tope = Math.min(tope, g.radio * 2);
    let d = cabe(tope);
    if (!d) return null;
    // Que llegue al fondo. El largo no crece parejo con el diámetro: la de 1/8" (3,175) corta 17 mm y la de 4, 15. Por eso,
    // si la que cabe no llega, primero se busca una más fina que llegue, y que también cabe. Solo si no hay ninguna se sube
    // de diámetro, aunque esa no quepa: el aviso de _simple y las revisiones lo dicen.
    const alcanza = (x) => (LARGO_UTIL[x] || x * 3.5) >= (g.profundidad || 0) + 1;
    if (!alcanza(d)) {
      const fina = F.DIAMETROS.filter((x) => x < d && alcanza(x)).pop();
      const mayor = F.DIAMETROS.find((x) => x > d && x <= F.MAQUINA.diametroMax + 1e-9 && alcanza(x));
      if (fina) d = fina;
      else if (mayor) d = mayor;
    }
    // Entre la más gruesa que cabe y una medio milímetro más fina, gana la que se consigue. Medio milímetro de diámetro no
    // cambia nada en el canto; tener la fresa o no tenerla, sí.
    const cerca = F.DIAMETROS.filter((x) => x <= d + 1e-9 && x >= d - 0.5 && alcanza(x));
    const comun = F.COMUNES.find((x) => cerca.includes(x));
    if (comun) d = comun;

    const situacion = F.situacion(operacion, g.profundidad, g.grueso);
    const lista = (m.familias && m.familias[situacion]) || [];
    for (const fam of lista) {
      const info = F.FAMILIAS[fam];
      if (!info || !info.hace.includes(operacion)) continue;
      if (info.minimo && d < info.minimo) continue;
      return _simple(fam, d, material, operacion, { ...g, situacion });
    }
    return null;
  };

  //: Las uniones que llevan un encaje del ancho del material: una caja, una ranura o una muesca donde entra el canto de
  //: otra pieza. Las repite bin/receta.py para decírselo a la IA (pruebas/test_app.py revisa que sean las mismas).
  F.ENCAJAN = ["caja-y-espiga", "cola-de-milano", "encaje-a-presion", "ranura-y-lengueta", "cuna"];
  //: Cuánto más angosta que el encaje tiene que ser la fresa, en mm. En un encaje de su mismo ancho la fresa entra justa
  //: y no puede hacer el alivio de los rincones: el plan de corte lo bloquea (pruebas/lecciones.mjs lo mide).
  F.HOLGURA_ENCAJE = 0.5;
  /**
   * La fresa de un proyecto ANTES de que exista el diseño: la de contorno para ese material y ese grueso que además entra
   * en los encajes de esa unión. Con acrílico de 5 mm y encaje a presión los encajes miden 5 mm, y la fresa de 6 de
   * siempre no entra: va una de 4. Con un tablero de 15 no cambia nada. Es la que se le dice a la IA.
   */
  F.paraProyecto = function (material, grueso, union, gruesos) {
    const g = { profundidad: grueso, grueso };
    if (!F.ENCAJAN.includes(union)) return F.elegir(material, "contorno", g);
    // Con varios materiales, en una pieza de este puede entrar una de cualquier grueso del proyecto: la fresa es la que
    // entra en el encaje más angosto que sí se puede cortar. El que no se puede cortar lo dice F.entra, y no cambia la
    // fresa de los demás.
    const entran = [...new Set((Array.isArray(gruesos) && gruesos.length ? gruesos : [grueso]).filter((x) => x > 0))].sort((a, b) => a - b);
    for (const x of entran) {
      const e = F.entra({ tipo: material, grueso }, { grueso: x });
      if (e.fresa) return e.fresa;
    }
    return F.elegir(material, "contorno", g);
  };

  /**
   * La fresa que corta, en una pieza de `hospeda` ({tipo, grueso}), la caja pasante donde entra una pieza de `entra`
   * ({grueso}). La caja mide de ancho el grueso de la que entra; la fresa tiene que ser F.HOLGURA_ENCAJE más angosta que
   * eso (si no, no hace el alivio de los rincones) y cortar de largo todo el grueso de la que recibe, más 1 mm.
   * Devuelve {fresa} con la fresa elegida, o {fresa: null, frase, valores} con el porqué. Con las tablas de hoy, en terciado
   * de 15 entra un acrílico de 4, 5 o 6 (con la de 1/8", que corta 17 mm) y uno de 8 (con la de 6); uno de 3 no: la fresa que
   * entra en esa caja es la de 2, que corta 8 mm.
   */
  F.entra = function (hospeda, entra) {
    const h = hospeda || {}, ancho = ((entra || {}).grueso || 0) - F.HOLGURA_ENCAJE, baja = h.grueso || 0;
    const e = ancho > 0 ? F.elegir(h.tipo, "contorno", { profundidad: baja, grueso: baja, ancho }) : null;
    const f = e && F.leer(e.id);
    if (f && f.diametro <= ancho + 1e-9 && (f.largoUtil || 0) >= baja + 1) return { fresa: e };
    // La más larga que entra en la caja y en la tuerca de la máquina: es la que más se acerca, y es el número que se le
    // dice a la persona. Una de 12 mm no cabe en una ER11, y nombrarla sería decir que con otra fresa sí se puede.
    let largo = 0, diametro = 0;
    for (const x of F.DIAMETROS) {
      if (x <= ancho + 1e-9 && x <= F.MAQUINA.diametroMax + 1e-9 && (LARGO_UTIL[x] || 0) > largo) { largo = LARGO_UTIL[x]; diametro = x; }
    }
    if (!diametro) return { fresa: null, ...frase("una caja de {a} mm de ancho: no entra ninguna fresa", { a: _corto((entra || {}).grueso || 0) }) };
    return {
      fresa: null,
      ...frase("una caja de {a} mm de ancho que atraviesa {g} mm de {material}: la fresa más larga que entra en ella es la de {d} mm, que corta {l} mm",
        { a: _corto((entra || {}).grueso || 0), g: _corto(baja), material: h.tipo, d: _corto(diametro), l: largo }),
    };
  };

  function _simple(fam, numero, material, operacion, g) {
    const id = `${fam}-${_num(numero)}`;
    const m = F.MATERIALES[material];
    const info = F.FAMILIAS[fam];
    const avisos = [];
    const f = F.leer(id);
    if (Number.isFinite(g.profundidad) && f.largoUtil && g.profundidad > f.largoUtil) {
      avisos.push(frase("tiene que bajar {p} mm y una fresa de {d} mm corta {l} mm: hace falta una de corte largo",
        { p: _corto(g.profundidad), d: _corto(f.numero), l: f.largoUtil }));
    }
    if (Number.isFinite(g.radio) && g.radio < (f.diametro || 0) / 2 - 0.01) {
      avisos.push(g.radio < 0.05
        ? frase("la esquina es viva y la fresa es redonda: esa esquina necesita alivio (hueso de perro) o la otra pieza no entra")
        : frase("la esquina más cerrada tiene {r} mm de radio y la fresa deja {f} mm", { r: _corto(Math.round(g.radio * 10) / 10), f: _corto((f.diametro || 0) / 2) }));
    }
    return {
      id, familia: fam, diametro: f.diametro, filos: info.filos,
      nombre: F.nombre(id),
      // El porqué va en dos frases, cada una entera. Una sola frase «{forma} {material}» no se puede traducir: como patrón
      // calza con cualquier texto de dos palabras, y en ui/idiomas/en.json tapaba todo lo que faltaba traducir.
      forma: frase(info.dice), material: frase(m.dice),
      corte: F.corte(material, id),
      situacion: g.situacion || null,
      avisos,
    };
  }
  const _num = (x) => (Number.isInteger(x) ? String(x) : String(x));

  /**
   * Con qué números partir: {rpm, avance en mm/min, pasada en mm}. Es un punto de partida conservador, no una medición.
   * avance = rpm × filos × avance por diente. La pasada es una fracción del diámetro según el material.
   */
  F.corte = function (material, fresa) {
    const m = F.MATERIALES[material];
    const f = F.leer(fresa);
    if (!m || !f.familia) return null;
    const rpm = Math.min(Math.max(m.rpm, F.MAQUINA.rpm[0]), F.MAQUINA.rpm[1]);
    if (f.familia === "v") {
      // Una punta en V no tiene un diámetro: corta más ancho mientras más baja, y la punta misma casi no gira. Va a la mitad
      // de lo que pediría el diente y nunca a más de 1500 mm/min; baja poco, de una pasada.
      const pide = rpm * f.filos * m.diente * 0.5;
      return { rpm, avance: Math.min(Math.round(pide / 10) * 10, 1500, F.MAQUINA.avanceMax), pasada: 1.5, diente: m.diente * 0.5,
        limitado: false, calculado: true };
    }
    if (!f.diametro) return null;
    // avance = revoluciones × filos × lo que avanza cada filo. El pórtico pone el techo: si el cálculo se pasa, manda el techo
    // y se dice, porque cortar más lento de lo que pide el diente quema la pieza y hay que saberlo.
    const pide = rpm * f.filos * m.diente;
    const avance = Math.min(Math.round(pide / 10) * 10, F.MAQUINA.avanceMax);
    return {
      rpm, avance,
      pasada: Math.min(Math.round(f.diametro * m.pasada * 10) / 10, F.MAQUINA.pasadaMax),
      diente: m.diente,
      limitado: pide > F.MAQUINA.avanceMax,
      calculado: true,
    };
  };

  /**
   * Lo que no se puede cortar. Lista de {frase, valores, gravedad}: "bloquea" no sale a la máquina así, "aviso" sale pero hay
   * que saberlo. Nunca lanza.
   */
  F.revisar = function (receta) {
    const e = [];
    try {
      if (!receta) return e;
      // Los gruesos del proyecto: una caja mide lo que la pieza que entra, y esa puede ser de otro material.
      const gruesos = G.materiales(receta).map((x) => x.grueso).filter((x) => x > 0);
      for (const p of (receta.piezas || [])) {
        // Cada pieza con su material y su grueso: en una lámpara, la base de terciado y la pantalla de acrílico.
        const md = G.materialDe(receta, p), material = md.tipo, grueso = md.grueso;
        const m = F.MATERIALES[material];
        if (!m) continue;
        const huecos = (p.huecos || []).map((h) => G.leerContorno(h));
        // Una caja angosta que atraviesa una pieza gruesa no tiene fresa: la que entra en ella corta corto. Pasa con una
        // pieza delgada que entra en una gruesa (acrílico de 3 en terciado de 15). Las aberturas no piden alivio: la fresa
        // tiene que entrar, nada más.
        huecos.forEach((h, j) => {
          const ancho = _angosto(h);
          const esCaja = gruesos.some((x) => Math.abs(ancho - x) <= 1);
          const entra = esCaja ? ancho - F.HOLGURA_ENCAJE : ancho - 0.01;
          let largo = 0;
          for (const x of F.DIAMETROS) if (x <= entra + 1e-9) largo = Math.max(largo, LARGO_UTIL[x] || 0);
          if (Number.isFinite(grueso) && largo < grueso + 1) {
            e.push(malo("{pieza}: el hueco {n} mide {a} mm en lo más angosto y atraviesa {g} mm de {material}: ninguna fresa que entre ahí corta tan largo (la más larga corta {l} mm). Una pieza que entra en una caja pasante tiene que ser más gruesa, o la que la recibe, más delgada",
              { pieza: p.id, n: j + 1, a: _corto(Math.round(ancho * 10) / 10), g: _corto(grueso), material, l: largo }, "bloquea"));
          }
        });
        // La pieza contra la superficie de corte. Una pieza más grande que el recorrido de la máquina no se corta, ni
        // girada: eso bloquea. Una que cabe pero no deja lugar para que la fresa la rodee por fuera queda avisada: la
        // nominal de 600 × 900 no está medida, y dos milímetros de recorrido de más o de menos deciden el caso.
        const caja = G.caja(G.leerContorno(p.contorno));
        const [ax, ay] = F.MAQUINA.area;
        const medidas = { pieza: p.id, a: _corto(Math.round(caja.ancho * 10) / 10), b: _corto(Math.round(caja.alto * 10) / 10), x: _corto(ax), y: _corto(ay) };
        if (!F.cabe(caja.ancho, caja.alto)) {
          e.push(malo("{pieza}: mide {a} × {b} mm y la superficie de corte de la máquina es de {x} × {y} mm. No cabe ni girada: hay que partirla en dos piezas que se unan",
            medidas, "bloquea"));
        } else {
          const contorno = (p.operaciones || []).find((o) => o.tipo === "contorno");
          const d = (contorno && F.leer(contorno.fresa).diametro) || 6;
          if (!F.cabe(caja.ancho + d, caja.alto + d)) {
            e.push(malo("{pieza}: mide {a} × {b} mm y entra justa en la superficie de corte, de {x} × {y} mm. La fresa necesita {d} mm más para rodearla: mide el recorrido de tu máquina antes de cortarla",
              { ...medidas, d: _corto(d) }, "aviso"));
          }
        }
        for (const [k, o] of (p.operaciones || []).entries()) {
          const donde = { pieza: p.id, n: k + 1 };
          const f = F.leer(o.fresa);
          if (!f.familia) {
            e.push(malo("{pieza}: la operación {n} pide la fresa «{id}», que no existe", { ...donde, id: o.fresa }, "bloquea"));
            continue;
          }
          if (!f.hace.includes(o.tipo)) {
            e.push(malo("{pieza}: la operación {n} es un {tipo} y una {fresa} no lo hace",
              { ...donde, tipo: o.tipo, fresa: F.texto(F.nombre(o.fresa)) }, "bloquea"));
          }
          if (m.filosMax && f.filos > m.filosMax) {
            e.push(malo("{pieza}: la operación {n} usa una {fresa} ({filos} filos) en {material}, que aguanta {max}: {porque}",
              { ...donde, fresa: F.texto(F.nombre(o.fresa)), filos: f.filos, material, max: m.filosMax, porque: m.dice },
              "bloquea"));
          }
          const prohibida = m.prohibidas[f.familia];
          if (prohibida) {
            e.push(malo("{pieza}: la operación {n} usa una {fresa} en {material}, y {porque}",
              { ...donde, fresa: F.texto(F.nombre(o.fresa)), material, porque: prohibida }, "bloquea"));
          }
          if (f.largoUtil && (o.profundidad || 0) > f.largoUtil) {
            e.push(malo("{pieza}: la operación {n} baja {p} mm y una fresa de {d} mm corta {l} mm de largo",
              { ...donde, p: o.profundidad, d: _corto(f.numero), l: f.largoUtil }, "bloquea"));
          }
          if (f.diametro && f.diametro > F.MAQUINA.diametroMax + 1e-9) {
            e.push(malo("{pieza}: la operación {n} pide una fresa de {d} mm y la tuerca de la {maquina} aprieta hasta {max} mm",
              { ...donde, d: _corto(f.diametro), maquina: F.MAQUINA.nombre, max: _corto(F.MAQUINA.diametroMax) }, "bloquea"));
          }
          if (o.pasada && o.pasada > F.MAQUINA.pasadaMax + 1e-9) {
            e.push(malo("{pieza}: la operación {n} baja {p} mm por vuelta y la {maquina} aguanta {max} mm",
              { ...donde, p: o.pasada, maquina: F.MAQUINA.nombre, max: _corto(F.MAQUINA.pasadaMax) }, "bloquea"));
          }
          if (o.pasada && f.diametro && o.pasada > f.diametro * 1.5) {
            e.push(malo("{pieza}: la operación {n} baja {p} mm de una vez con una fresa de {d} mm: es más de una vez y media su diámetro",
              { ...donde, p: o.pasada, d: _corto(f.diametro) }, "bloquea"));
          }
          // La esquina: la fresa es redonda. Donde la operación vacía un hueco, el hueco tiene que poder recibirla, y si la
          // esquina es viva, la operación tiene que declarar su alivio. Una caja con la esquina redondeada no recibe una
          // espiga cuadrada: el mueble no se arma, y eso no se ve en el dibujo.
          if ((o.tipo === "cajera" || o.tipo === "ranura") && huecos.length && f.diametro) {
            const dentro = Array.isArray(o.ruta) && o.ruta.length
              ? huecos.find((h) => G.dentro(o.ruta[0], h)) : null;
            const cual = dentro || huecos[0];
            const radio = F.radioInterno(cual, true);
            if (radio < f.diametro / 2 - 0.01) {
              const alivio = o.alivio && o.alivio !== "ninguno";
              if (radio >= 0.05) {
                e.push(malo("{pieza}: la esquina más cerrada de la operación {n} tiene {r} mm de radio y la fresa de {d} mm no cabe",
                  { ...donde, d: _corto(f.diametro), r: _corto(Math.round(radio * 10) / 10) }, "bloquea"));
              } else if (!alivio) {
                e.push(malo("{pieza}: la operación {n} tiene esquinas vivas y la fresa de {d} mm las deja redondeadas: necesita alivio para que entre la otra pieza",
                  { ...donde, d: _corto(f.diametro) }, "bloquea"));
              } else {
                // El alivio está declarado: esto ya no es un problema, es lo que la máquina va a hacer y conviene saberlo.
                // Sin el número de operación: es un hecho de la pieza, y decirlo una vez por caja sería doce veces lo mismo.
                e.push(malo("{pieza}: las cajas llevan alivio «{alivio}» en las esquinas, porque la fresa de {d} mm no hace un ángulo recto",
                  { pieza: p.id, d: _corto(f.diametro), alivio: o.alivio }, "dice"));
              }
            }
          }
          // ¿Habría una mejor? No bloquea: avisa, con el porqué.
          if (o.tipo === "contorno" || o.tipo === "cajera") {
            // Al mismo diámetro o menos: una fresa más gruesa puede no entrar en las cajas de esta pieza.
            const mejor = F.elegir(material, o.tipo, { profundidad: o.profundidad || grueso, grueso, ancho: f.diametro || undefined });
            if (mejor && mejor.familia !== f.familia) {
              e.push(malo("{pieza}: la operación {n} queda mejor con una {mejor}: {porque}",
                { ...donde, mejor: F.texto(F.nombre(mejor.id)), porque: F.texto(mejor.forma) }, "mejor"));
            }
          }
        }
      }
    } catch (ex) {
      e.push(malo("no pude revisar las fresas: {detalle}", { detalle: (ex && ex.message) || "error" }, "aviso"));
    }
    return e;
  };

  globalThis.TallaFresas = F;
  if (typeof module !== "undefined" && module.exports) module.exports = F;
})();
