// Las muestras: qué es cada opción ANTES de elegirla.
//
// Quien nunca armó un mueble no sabe qué es un «encaje a presión», y un menú con nueve nombres no se lo enseña. Aquí cada
// opción (cada unión, cada material, cada tipo de objeto, cada estilo) tiene su muestra: geometría de verdad, en milímetros,
// que el mismo motor de la app dibuja en líneas (dibujo.js) y muestra en 3D (visor.js), abriéndose y cerrándose.
//
// No son imágenes pegadas. La muestra de una unión es una receta chica con dos tablas unidas de esa forma, y
// pruebas/muestras.mjs le pasa `armable.js` a cada una: si la muestra de «caja y espiga» no encajara, la prueba se cae.
// Cambia con lo elegido: en pino de 18 mm, la muestra es de pino y de 18 mm.
//
// Junto a cada muestra van sus palabras: qué es, cómo queda, qué pide además de la CNC y a qué hay que ponerle ojo. Las
// frases están en español, que es su clave de traducción (ui/idiomas/en.json).
//
// Expone globalThis.TallaMuestras. En Node: require geometria.js y cuerpos.js primero.
(function () {
  "use strict";
  const C = globalThis.TallaCuerpos;
  const M = {};
  const rect = C.rect, circulo = C.circulo;

  /* ---------- Uniones ---------- */

  //: Lo que hay que saber de cada unión para elegirla. `firme` va de 1 a 3; `desarma` dice si se puede volver a abrir.
  M.UNIONES = {
    "caja-y-espiga": {
      es: "Una pieza termina en espigas, que son lengüetas. La otra tiene cajas, que son huecos del mismo tamaño. Las espigas cruzan las cajas.",
      queda: "Las puntas de las espigas se ven por el otro lado. Queda firme y se nota que está hecho a medida.",
      pide: "Solo la CNC. Con cola queda fijo para siempre.",
      ojo: "La fresa es redonda y no hace esquinas vivas por dentro. Talla agrega un alivio en cada esquina de la caja para que la espiga entre.",
      firme: 3, desarma: "sin-cola",
    },
    "cola-de-milano": {
      es: "Una pieza tiene una cola, más ancha en la punta que en el cuello. La otra tiene un hueco con la misma forma.",
      queda: "Las dos piezas quedan en el mismo plano, como un rompecabezas. No se separan tirando: solo levantando una.",
      pide: "Solo la CNC. Sirve para alargar una tabla o juntar dos planchas.",
      ojo: "Une piezas acostadas en el mismo plano. Para una esquina en ángulo, usa caja y espiga.",
      firme: 2, desarma: "si",
    },
    "encaje-a-presion": {
      es: "Cada pieza tiene una ranura hasta la mitad. Se cruzan, y cada una entra en la ranura de la otra.",
      queda: "Las piezas quedan cruzadas, en X o en rejilla. Entra apretado y se sostiene solo, sin cola ni tornillos.",
      pide: "Solo la CNC, y un mazo de goma para asentarlo.",
      ojo: "El ancho de la ranura tiene que ser el grueso real de tu plancha. Mídela con pie de metro: una plancha de 15 mm puede medir 14,6.",
      firme: 2, desarma: "si",
    },
    "ranura-y-lengueta": {
      es: "Una pieza tiene una lengüeta larga en el canto. La otra tiene una ranura del mismo largo, y la lengüeta entra ahí.",
      queda: "La unión corre a todo lo largo, así que la pieza no se ladea. Por fuera se ve la línea de la lengüeta.",
      pide: "Solo la CNC. Con cola queda fijo.",
      ojo: "Va bien en paredes y divisiones de cajas y muebles. Si recibe fuerza de lado, súmale cola.",
      firme: 2, desarma: "sin-cola",
    },
    tarugo: {
      es: "Palitos redondos de madera que entran la mitad en una pieza y la mitad en la otra.",
      queda: "Por fuera no se ve nada: la unión queda escondida.",
      pide: "Tarugos, cola y prensas mientras seca.",
      ojo: "Los agujeros del canto no los puede hacer una CNC de tres ejes: van con taladro, usando la otra pieza como guía.",
      firme: 2, desarma: "no",
    },
    tornillo: {
      es: "Un tornillo cruza una pieza y se agarra en el canto de la otra. La CNC deja hechos los agujeros de la primera.",
      queda: "Las cabezas de los tornillos se ven. Es lo más rápido de armar y se puede desarmar.",
      pide: "Tornillos para madera y un atornillador.",
      ojo: "En MDF, un tornillo en el canto raja la plancha si no tiene agujero guía. Ese agujero lo haces tú con taladro.",
      firme: 2, desarma: "si",
    },
    clavo: {
      es: "Clavos que cruzan una pieza y se entierran en el canto de la otra.",
      queda: "Las cabezas quedan a la vista, o se hunden y se tapan con masilla.",
      pide: "Clavos, martillo y cola. El clavo sujeta mientras la cola seca: la que une es la cola.",
      ojo: "Es lo que menos aguanta. No lo uses solo en algo donde alguien se siente o se suba.",
      firme: 1, desarma: "no",
    },
    cuna: {
      es: "Una espiga larga cruza la otra pieza y asoma por atrás. Una cuña atraviesa la parte que asoma y la tranca.",
      queda: "La cuña queda a la vista y es parte del diseño. Se arma y se desarma sin herramientas.",
      pide: "Solo la CNC, y un mazo de goma para asentar la cuña.",
      ojo: "La espiga tiene que asomar lo suficiente para que quede madera detrás de la cuña. Si asoma poco, se raja.",
      firme: 3, desarma: "si",
    },
    pegado: {
      es: "Las piezas se juntan canto contra cara, solo con cola.",
      queda: "Limpio: no se ve nada. Pero toda la fuerza la hace la cola.",
      pide: "Cola fría para madera, prensas y esperar un día.",
      ojo: "Canto contra cara es la unión más débil que hay. Sirve para letreros y adornos, no para muebles.",
      firme: 1, desarma: "no",
    },
  };

  //: Las uniones cuya muestra puede ir entre dos materiales (`opc.entre` de M.union).
  const ENTRE_MUESTRA = ["caja-y-espiga", "encaje-a-presion", "tarugo", "tornillo", "clavo", "pegado"];

  /* ---------- Entre dos materiales ---------- */

  //: Los materiales que se pegan con cola fría (lo mismo que L.MADERAS en lista.js).
  M.MADERAS = ["mdf", "terciado", "pino", "nativa"];
  //: Los que rajan o no agarran con una cuña, un clavo o un tarugo.
  M.RAJAN = ["acrilico", "policarbonato", "aluminio-compuesto"];
  //: Los plásticos: un tornillo al canto no agarra, y la madera que se hincha en una caja de plástico la raja.
  M.PLASTICOS = ["acrilico", "pvc", "policarbonato"];
  //: Lo más delgado que recibe un tornillo al canto.
  M.TORNILLO_CANTO = 12;

  /**
   * Qué pasa con una unión entre dos materiales: [{gravedad, frase, valores}]. `a` y `b` son {tipo, grueso}.
   * «bloquea» es lo que se mide y no se puede cortar (Talla lo bloquea en el diseño): una caja pasante sin fresa, con los
   * números de F.entra, en las dos direcciones, y la cola de milano entre dos gruesos. «aviso» es criterio de taller, como
   * M.avisos: no se midió, y no bloquea nada. Con un solo material (o el mismo tipo y grueso) devuelve [].
   */
  M.ENTRE = function (a, b, union) {
    const F = globalThis.TallaFresas;
    if (!a || !b || (a.tipo === b.tipo && a.grueso === b.grueso)) return [];
    const out = [], par = { a: a.tipo, ga: a.grueso, b: b.tipo, gb: b.grueso };
    if (F && F.ENCAJAN && F.ENCAJAN.includes(union)) {
      for (const [h, e] of [[a, b], [b, a]]) {
        const r = F.entra({ tipo: h.tipo, grueso: h.grueso }, { tipo: e.tipo, grueso: e.grueso });
        if (!r.fresa) out.push({ gravedad: "bloquea", frase: r.valores && r.valores.d
          ? "{entra} de {ge} mm no entra en una caja pasante de {hospeda} de {gh} mm: la fresa más larga que cabe en la caja es la de {d} mm, y corta {l} mm"
          : "{entra} de {ge} mm no entra en una caja pasante de {hospeda} de {gh} mm: no cabe ninguna fresa",
          valores: { ...r.valores, entra: e.tipo, ge: e.grueso, hospeda: h.tipo, gh: h.grueso } });
      }
    }
    if (union === "cola-de-milano" && a.grueso !== b.grueso) out.push({ gravedad: "bloquea",
      frase: "la cola de milano une piezas del mismo grueso, y {a} mide {ga} mm y {b}, {gb} mm", valores: par });
    const madera = (m) => M.MADERAS.includes(m.tipo), plastico = (m) => M.PLASTICOS.includes(m.tipo);
    if (union === "encaje-a-presion") {
      for (const [h, e] of [[a, b], [b, a]]) {
        if (plastico(h) && madera(e)) out.push({ gravedad: "aviso",
          frase: "a presión, una espiga de {madera} en una caja de {plastico}: la madera se hincha con la humedad y raja el plástico. Deja la caja en la madera",
          valores: { madera: e.tipo, plastico: h.tipo } });
      }
    }
    if (["cuna", "clavo", "tarugo"].includes(union)) {
      for (const m of [a, b]) if (M.RAJAN.includes(m.tipo)) out.push({ gravedad: "aviso",
        frase: "{material} se raja o no agarra con {union}", valores: { material: m.tipo, union } });
    }
    if (union === "tornillo") {
      for (const m of [a, b]) if (plastico(m) || m.grueso < M.TORNILLO_CANTO) out.push({ gravedad: "aviso",
        frase: "un tornillo al canto de {material} de {g} mm no agarra: el tornillo va al canto de una plancha de madera de {min} mm o más",
        valores: { material: m.tipo, g: m.grueso, min: M.TORNILLO_CANTO } });
    }
    const pega = ["pegado", "tarugo", "caja-y-espiga", "ranura-y-lengueta", "cola-de-milano"];
    if (pega.includes(union) && (!madera(a) || !madera(b))) out.push({ gravedad: "aviso",
      frase: "la cola fría no pega {otro}: entre {a} y {b} va epoxi o cianoacrilato",
      valores: { ...par, otro: !madera(a) ? a.tipo : b.tipo } });
    return out;
  };

  /** Rectángulo con lengüetas hacia arriba (y > alto): [contorno, tramos]. Igual que herramientas/recetas_ejemplo.py. */
  function conEspigas(ancho, alto, cuantas, anchoEspiga, largo) {
    const paso = ancho / cuantas;
    const ls = [];
    for (let i = 0; i < cuantas; i++) ls.push([paso * (i + 0.5) - anchoEspiga / 2, paso * (i + 0.5) + anchoEspiga / 2]);
    const c = [["M", 0, 0], ["L", ancho, 0], ["L", ancho, alto]];
    for (const [desde, hasta] of ls.slice().reverse()) {
      c.push(["L", hasta, alto], ["L", hasta, alto + largo], ["L", desde, alto + largo], ["L", desde, alto]);
    }
    c.push(["L", 0, alto], ["Z"]);
    return [c, ls];
  }

  /**
   * La muestra de una unión: dos tablas (o tres) unidas así, en el material y el grueso elegidos.
   * Tiene forma de receta (material, piezas, ensamble) más `cuerpos` para lo que no es tabla: tarugos, tornillos, la cola.
   * Con `opc.entre` ({material, grueso}), la pieza que entra es de ese otro material: el tablero de terciado y el lateral
   * de acrílico. Las cajas miden el grueso de la pieza que entra, y las espigas, el de la que las recibe. Va en caja y
   * espiga, encaje a presión, tarugo, tornillo, clavo y pegado; en las demás, la muestra es de un solo material.
   * @returns {Object|null}
   */
  M.union = function (id, opc) {
    const o = opc || {};
    const ajusta = (x) => (x > 0 ? Math.min(Math.max(x, 6), 30) : 15);   // en la muestra, una plancha de 3 mm no se ve
    const g = ajusta(o.grueso);
    const material = o.material || "pino";
    const H = 90, X0 = 50;
    const base = { formato: 2, id: "muestra-" + id, categoria: "pieza", union: id,
      material: { tipo: material, grueso: g, plancha: [1220, 2440] } };
    // La pieza que entra, de otro material si lo hay. Si es el mismo material con el mismo grueso, no es otro.
    const ge0 = o.entre ? ajusta(o.entre.grueso) : g;
    const hayOtro = !!(o.entre && o.entre.material && ENTRE_MUESTRA.includes(id) && (o.entre.material !== material || ge0 !== g));
    const ge = hayOtro ? ge0 : g;
    const otro = hayOtro ? { material: "otro" } : {};
    if (hayOtro) base.materiales = { otro: { tipo: o.entre.material, grueso: ge, plancha: [1220, 2440] } };
    // El caso de siempre: un tablero acostado encima de un lateral parado.
    const te = (huecos, lateral) => ({
      piezas: [
        { id: "tablero", cantidad: 1, contorno: rect(200, 120), huecos: huecos || [] },
        { id: "lateral", cantidad: 1, contorno: lateral || rect(120, H), ...otro },
      ],
      ensamble: [
        { pieza: "tablero", copia: 0, pos: [0, 0, H], rot: [0, 0, 0], explota: [0, 0, 70] },
        { pieza: "lateral", copia: 0, pos: [X0, 0, 0], rot: [90, 0, 90], explota: [0, 0, 0] },
      ],
    });
    const herraje = (id, contorno, grueso, pos, explota, material, clase) =>
      ({ id, contorno, grueso, pos, rot: [0, 0, 0], explota, material, clase: clase || "herraje" });

    switch (id) {
      case "caja-y-espiga": {
        const [lateral, ls] = conEspigas(120, H, 2, 30, g);
        return { ...base, ...te(ls.map(([a, b]) => rect(ge, b - a, X0, a)), lateral) };
      }
      case "ranura-y-lengueta": {
        const y0 = 60 - g / 2;
        return { ...base,
          piezas: [
            { id: "base", cantidad: 1, contorno: rect(200, 120), huecos: [rect(100, g, 50, y0)] },
            { id: "pared", cantidad: 1, contorno: [["M", 0, 0], ["L", 30, 0], ["L", 30, -g], ["L", 130, -g], ["L", 130, 0],
              ["L", 160, 0], ["L", 160, 80], ["L", 0, 80], ["Z"]] },
          ],
          ensamble: [
            { pieza: "base", copia: 0, pos: [0, 0, 0], rot: [0, 0, 0], explota: [0, 0, 0] },
            { pieza: "pared", copia: 0, pos: [20, y0 + g, g], rot: [90, 0, 0], explota: [0, 0, 75] },
          ] };
      }
      case "encaje-a-presion": {
        const a = 90, b = 70, alto = 80;
        return { ...base,
          piezas: [
            // La ranura de cada una mide el grueso de la otra.
            { id: "larga", cantidad: 1, contorno: [["M", 0, 0], ["L", 180, 0], ["L", 180, alto], ["L", a + ge / 2, alto],
              ["L", a + ge / 2, alto / 2], ["L", a - ge / 2, alto / 2], ["L", a - ge / 2, alto], ["L", 0, alto], ["Z"]] },
            { id: "corta", cantidad: 1, contorno: [["M", 0, 0], ["L", b - g / 2, 0], ["L", b - g / 2, alto / 2],
              ["L", b + g / 2, alto / 2], ["L", b + g / 2, 0], ["L", 140, 0], ["L", 140, alto], ["L", 0, alto], ["Z"]], ...otro },
          ],
          ensamble: [
            { pieza: "larga", copia: 0, pos: [0, b + g / 2, 0], rot: [90, 0, 0], explota: [0, 0, 0] },
            { pieza: "corta", copia: 0, pos: [a - ge / 2, 0, 0], rot: [90, 0, 90], explota: [0, 0, 95] },
          ] };
      }
      case "cola-de-milano":
        return { ...base,
          piezas: [
            { id: "cola", cantidad: 1, contorno: [["M", 0, 0], ["L", 110, 0], ["L", 110, 45], ["L", 140, 35], ["L", 140, 85],
              ["L", 110, 75], ["L", 110, 120], ["L", 0, 120], ["Z"]] },
            { id: "hueco", cantidad: 1, contorno: [["M", 0, 0], ["L", 110, 0], ["L", 110, 120], ["L", 0, 120], ["L", 0, 75],
              ["L", 30, 85], ["L", 30, 35], ["L", 0, 45], ["Z"]] },
          ],
          ensamble: [
            { pieza: "cola", copia: 0, pos: [0, 0, 0], rot: [0, 0, 0], explota: [0, 0, 60] },
            { pieza: "hueco", copia: 0, pos: [110, 0, 0], rot: [0, 0, 0], explota: [0, 0, 0] },
          ] };
      case "tarugo": {
        const x = X0 + ge / 2;
        return { ...base, ...te(),
          cuerpos: [35, 85].map((y, i) => herraje("tarugo-" + i, circulo(4), 30, [x, y, H - 15], [0, 0, 38], "madera")) };
      }
      case "tornillo": {
        const x = X0 + ge / 2, cs = [];
        [35, 85].forEach((y, i) => {
          cs.push(herraje("tornillo-" + i, circulo(2), 35, [x, y, H + g - 35], [0, 0, 135], "acero"));
          cs.push(herraje("cabeza-" + i, circulo(4.5), 3, [x, y, H + g], [0, 0, 135], "acero"));
        });
        return { ...base, ...te([35, 85].map((y) => circulo(2, x, y))), cuerpos: cs };
      }
      case "clavo": {
        const x = X0 + ge / 2, cs = [];
        [30, 60, 90].forEach((y, i) => {
          cs.push(herraje("clavo-" + i, circulo(1.3), 40, [x, y, H + g - 40], [0, 0, 135], "acero"));
          cs.push(herraje("cabeza-" + i, circulo(2.8), 1.2, [x, y, H + g], [0, 0, 135], "acero"));
        });
        return { ...base, ...te(), cuerpos: cs };
      }
      case "cuna": {
        const x = 60, asoma = g + 20;
        return { ...base,
          piezas: [
            { id: "lateral", cantidad: 1, contorno: rect(120, 130), huecos: [rect(g, 30, 60 - g / 2, 50)] },
            { id: "travesano", cantidad: 1,
              contorno: [["M", x + g, 40], ["L", 230, 40], ["L", 230, 90], ["L", x + g, 90], ["L", x + g, 80],
                ["L", x - asoma, 80], ["L", x - asoma, 50], ["L", x + g, 50], ["Z"]],
              huecos: [rect(g, 20, x - g, 55)] },
            { id: "cuna", cantidad: 1, contorno: [["M", 0, 0], ["L", 100, 6], ["L", 100, 20], ["L", 0, 26], ["Z"]] },
          ],
          ensamble: [
            { pieza: "lateral", copia: 0, pos: [x, 0, 0], rot: [90, 0, 90], explota: [0, 0, 0] },
            { pieza: "travesano", copia: 0, pos: [0, 60 + g / 2, 0], rot: [90, 0, 0], explota: [95, 0, 0] },
            { pieza: "cuna", copia: 0, pos: [x - g, 10, 52], rot: [90, 0, 90], explota: [0, -125, 0] },
          ] };
      }
      case "pegado":
        return { ...base, ...te(),
          cuerpos: [herraje("cola", rect(ge, 120), 1.2, [X0, 0, H], [0, 0, 0], "cola", "cola")] };
      default: return null;
    }
  };

  /* ---------- Materiales ---------- */

  //: Lo que hay que saber de cada material antes de comprarlo.
  M.MATERIALES = {
    mdf: {
      es: "Fibra de madera prensada. Es parejo por todos lados, sin vetas ni nudos.",
      sirve: "Muebles de interior, cajas y plantillas. Se pinta muy bien.",
      ojo: "Se hincha con el agua y no vuelve. Su polvo es muy fino: corta con aspiración y mascarilla.",
    },
    terciado: {
      es: "Capas delgadas de madera pegadas con la veta cruzada. En el canto se ven las capas.",
      sirve: "Muebles que reciben peso. Es más del doble de rígido que el MDF del mismo grueso.",
      ojo: "La capa de arriba se astilla al cortar. Por eso Talla elige una fresa que empuja la viruta hacia abajo.",
    },
    pino: {
      es: "Madera maciza clara, con vetas y nudos. Viene en tablas o en tableros de listones pegados.",
      sirve: "Muebles a la vista, repisas y bancos.",
      ojo: "Los nudos son duros y se pueden soltar. A lo largo de la veta aguanta; a lo ancho se quiebra.",
    },
    nativa: {
      es: "Madera maciza dura: raulí, lenga, roble, coigüe.",
      sirve: "Piezas finas que van a durar: tablas de cortar, utensilios y muebles chicos.",
      ojo: "Es cara y es dura: la fresa baja menos por vuelta y avanza más lento.",
    },
    acrilico: {
      es: "Plástico rígido y brillante, transparente o de color.",
      sirve: "Letreros, cajas a la vista y lámparas.",
      ojo: "Se derrite si la fresa no saca la viruta. Va con una fresa de un solo filo, sí o sí.",
    },
    pvc: {
      es: "PVC espumado: una plancha blanca, liviana y blanda.",
      sirve: "Letreros y números para exterior. No se pudre ni se hincha.",
      ojo: "Es blando: no aguanta peso ni tornillos apretados.",
    },
    policarbonato: {
      es: "Plástico transparente que no se quiebra.",
      sirve: "Protecciones, ventanas y piezas que reciben golpes.",
      ojo: "Se raya fácil y se derrite antes que el acrílico: un solo filo y avance alto.",
    },
    "aluminio-compuesto": {
      es: "Dos láminas delgadas de aluminio con plástico al medio.",
      sirve: "Letreros y revestimientos. Tiene cara de metal y pesa poco.",
      ojo: "No es aluminio macizo: no sirve para piezas de fuerza. Se corta con fresa de un filo.",
    },
  };

  //: Los gruesos en que suele venir cada material, en mm. Son para no partir de un número en blanco: se puede escribir otro.
  M.GRUESOS = {
    mdf: [3, 5.5, 9, 12, 15, 18], terciado: [6, 9, 12, 15, 18], pino: [18, 20, 30], nativa: [18, 20, 25],
    acrilico: [2, 3, 4, 5, 6, 8, 10], pvc: [3, 5, 6, 10], policarbonato: [2, 3, 4, 6], "aluminio-compuesto": [3, 4],
  };

  /** La muestra de un material: una plancha con un disco recién cortado saliendo de ella. */
  M.material = function (id, grueso) {
    const g = grueso > 0 ? Math.min(Math.max(grueso, 3), 40) : 15;
    return {
      material: { tipo: id, grueso: g, plancha: [1220, 2440] },
      piezas: [
        { id: "plancha", cantidad: 1, contorno: rect(240, 150), huecos: [circulo(36, 165, 75)] },
        { id: "disco", cantidad: 1, contorno: circulo(32, 0, 0) },
      ],
      ensamble: [
        { pieza: "plancha", copia: 0, pos: [0, 0, 0], rot: [0, 0, 0], explota: [0, 0, 0] },
        { pieza: "disco", copia: 0, pos: [165, 75, 0], rot: [0, 0, 0], explota: [0, 0, 70] },
      ],
    };
  };

  /* ---------- Tipos de objeto ---------- */

  const caja = (a, b, c, x, y, z, rot) => ({ contorno: rect(a, b), grueso: c, pos: [x || 0, y || 0, z || 0], rot: rot || [0, 0, 0] });
  const cil = (r, h, x, y, z, rot) => ({ contorno: circulo(r), grueso: h, pos: [x || 0, y || 0, z || 0], rot: rot || [0, 0, 0] });
  const forma = (contorno, grueso, pos, rot, huecos) => ({ contorno, grueso, pos, rot: rot || [0, 0, 0], huecos: huecos || [] });
  /**
   * La pared de una muestra. Lo que va colgado se entiende solo si se ve de dónde cuelga: sin ella, una repisa con sus
   * escuadras es un banco parado en el piso. No es una pieza: no se corta ni se compra, y el dibujo la deja atrás y tenue.
   * Su cara queda en y = `fondo`, va de x a x + ancho y sube desde el piso hasta `alto`.
   */
  const pared = (x, fondo, ancho, alto) => ({ id: "pared", clase: "pared", material: "pared", contorno: rect(ancho, alto),
    grueso: 2, pos: [x, fondo + 2, 0], rot: [90, 0, 0], explota: [0, 90, 0] });
  const patas4 = (lado, alto, ancho, fondo, m) => [[m, m], [ancho - m - lado, m], [m, fondo - m - lado], [ancho - m - lado, fondo - m - lado]]
    .map(([x, y]) => caja(lado, lado, alto, x, y, 0));
  const abierta = (ancho, fondo, alto, g) => [
    caja(ancho, fondo, g, 0, 0, 0),
    caja(ancho, g, alto, 0, 0, g), caja(ancho, g, alto, 0, fondo - g, g),
    caja(g, fondo - 2 * g, alto, 0, g, g), caja(g, fondo - 2 * g, alto, ancho - g, g, g),
  ];
  const estrella = (r, n) => {
    const c = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (Math.PI * i) / n - Math.PI / 2, d = i % 2 ? r * 0.45 : r;
      c.push([i ? "L" : "M", Math.cos(a) * d, Math.sin(a) * d]);
    }
    c.push(["Z"]);
    return c;
  };

  //: La idea de cada tipo de objeto, en bloques. No es un diseño: es para reconocer de qué se habla.
  const IDEAS = {
    silla: () => [caja(400, 400, 30, 0, 0, 420), caja(400, 30, 420, 0, 370, 450), ...patas4(35, 420, 400, 400, 0)],
    banco: () => [caja(900, 300, 30, 0, 0, 420), caja(30, 300, 420, 70, 0, 0), caja(30, 300, 420, 800, 0, 0)],
    piso: () => [cil(170, 30, 170, 170, 420), ...patas4(30, 420, 340, 340, 60)],
    sitial: () => [caja(650, 600, 60, 0, 0, 340), caja(650, 60, 420, 0, 540, 400), caja(60, 600, 560, 0, 0, 0),
      caja(60, 600, 560, 590, 0, 0)],
    "piso-bar": () => [cil(170, 30, 170, 170, 720), ...patas4(30, 720, 340, 340, 60), caja(160, 20, 30, 90, 65, 250),
      caja(160, 20, 30, 90, 255, 250)],
    banca: () => [caja(1200, 400, 30, 0, 0, 430), caja(1200, 30, 400, 0, 370, 460), caja(30, 400, 430, 80, 0, 0),
      caja(30, 400, 430, 1090, 0, 0)],
    sofa: () => [caja(1500, 700, 300, 0, 0, 100), caja(1500, 150, 450, 0, 550, 400), caja(130, 550, 250, 0, 0, 400),
      caja(130, 550, 250, 1370, 0, 400), ...patas4(70, 100, 1500, 700, 40)],
    cama: () => [caja(1900, 1400, 250, 0, 0, 150), caja(60, 1400, 950, -60, 0, 0), ...patas4(90, 150, 1900, 1400, 30)],
    mesa: () => [caja(1200, 700, 30, 0, 0, 720), ...patas4(50, 720, 1200, 700, 50)],
    "mesa-centro": () => [caja(1000, 550, 30, 0, 0, 370), ...patas4(50, 370, 1000, 550, 50), caja(840, 390, 20, 80, 80, 120)],
    "mesa-lateral": () => [cil(220, 25, 220, 220, 530), cil(25, 505, 220, 220, 25), cil(150, 25, 220, 220, 0)],
    "mesa-terraza": () => [...[0, 1, 2, 3, 4].map((i) => caja(1200, 130, 30, 0, i * 150, 720)), ...patas4(60, 720, 1200, 730, 60)],
    escritorio: () => [caja(1200, 600, 30, 0, 0, 720), caja(30, 600, 720, 0, 0, 0), caja(30, 600, 720, 1170, 0, 0),
      caja(1140, 20, 320, 30, 560, 400)],
    velador: () => [caja(400, 350, 20, 0, 0, 480), caja(20, 350, 480, 0, 0, 0), caja(20, 350, 480, 380, 0, 0),
      caja(360, 350, 20, 20, 0, 230), caja(360, 350, 20, 20, 0, 40)],
    repisa: () => {
      const escuadra = [["M", 200, 0], ["L", 200, 150], ["L", 30, 150], ["Z"]];      // la pared queda en x = 200
      return [pared(-70, 200, 740, 520), caja(600, 200, 25, 0, 0, 290),
        forma(escuadra, 25, [90, 0, 140], [90, 0, 90]), forma(escuadra, 25, [485, 0, 140], [90, 0, 90])];
    },
    estante: () => [caja(25, 300, 1500, 0, 0, 0), caja(25, 300, 1500, 775, 0, 0),
      ...[40, 510, 980, 1450].map((z) => caja(750, 300, 25, 25, 0, z))],
    mueble: () => [caja(800, 400, 25, 0, 0, 775), caja(800, 400, 25, 0, 0, 60), caja(25, 400, 690, 0, 0, 85),
      caja(25, 400, 690, 775, 0, 85), caja(25, 400, 690, 388, 0, 85), caja(363, 400, 20, 25, 0, 420)],
    // La tele y la música, con lo que va encima: sin la tele, un mueble bajo y largo es un banco. Las medidas de lo que va
    // encima son de sus hojas de datos: la tele, LG OLED65C4 (1441 × 826 mm de pantalla, pie de 470 × 230); el tocadiscos,
    // Technics SL-1500C (453 × 372 mm); el amplificador, Yamaha A-S801 (435 × 152 × 387 mm). La carátula de un LP, 314 mm.
    "mueble-tv": () => [caja(1600, 420, 25, 0, 0, 475), caja(25, 420, 475, 0, 0, 0), caja(25, 420, 475, 1575, 0, 0),
      caja(1550, 420, 20, 25, 0, 70), caja(20, 420, 380, 525, 0, 90), caja(20, 420, 380, 1055, 0, 90),
      caja(470, 230, 20, 565, 95, 500), caja(1441, 45, 826, 80, 190, 520), caja(435, 387, 152, 60, 10, 90)],
    "mueble-vinilos": () => [caja(18, 420, 754, 0, 0, 0), caja(18, 420, 754, 696, 0, 0), caja(678, 420, 18, 18, 0, 40),
      caja(678, 420, 18, 18, 0, 388), caja(18, 420, 330, 348, 0, 58), caja(18, 420, 330, 348, 0, 406),
      caja(714, 420, 18, 0, 0, 754), caja(453, 372, 120, 130, 24, 772), cil(150, 12, 356, 210, 892),
      caja(200, 314, 314, 40, 30, 58), caja(140, 314, 314, 420, 30, 406)],
    "rack-audio": () => [caja(25, 440, 805, 0, 0, 0), caja(25, 440, 805, 535, 0, 0),
      ...[60, 300, 540].map((z) => caja(510, 440, 25, 25, 0, z)), caja(560, 440, 25, 0, 0, 805), caja(510, 25, 60, 25, 415, 0),
      caja(435, 387, 152, 62, 20, 85), caja(435, 330, 100, 62, 20, 325), caja(453, 372, 120, 53, 30, 830)],
    "pedestal-parlante": () => [caja(300, 300, 25, 0, 0, 0), caja(90, 90, 575, 105, 105, 25), caja(220, 260, 20, 40, 20, 600),
      caja(180, 250, 300, 60, 25, 620)],
    caja: () => abierta(300, 200, 150, 15),
    organizador: () => [...abierta(400, 250, 60, 10), caja(10, 230, 50, 130, 10, 10), caja(10, 230, 50, 260, 10, 10)],
    maceta: () => abierta(300, 300, 260, 18),
    soporte: () => [caja(250, 200, 15, 0, 0, 0), forma(rect(250, 220), 15, [0, 170, 15], [70, 0, 0]), caja(250, 15, 30, 0, 25, 15)],
    lampara: () => [cil(95, 20, 0, 0, 0), cil(10, 340, 0, 0, 20),
      forma(circulo(130), 180, [0, 0, 330], [0, 0, 0], [circulo(120)])],
    "lampara-techo": () => [cil(55, 18, 0, 0, 640), cil(4, 330, 0, 0, 310),
      forma(circulo(170), 150, [0, 0, 160], [0, 0, 0], [circulo(158)]), cil(60, 14, 0, 0, 296)],
    "lampara-pie": () => [cil(150, 25, 0, 0, 0), cil(12, 1250, 0, 0, 25),
      forma(circulo(190), 260, [0, 0, 1240], [0, 0, 0], [circulo(178)])],
    // Un aplique va en la pared: una placa contra ella y la pantalla que sale hacia adelante.
    aplique: () => [pared(-190, 120, 540, 640), forma(rect(160, 260), 18, [0, 120, 250], [90, 0, 0]),
      forma(circulo(75), 150, [80, 27, 300], [0, 0, 0], [circulo(65)])],
    reloj: () => [forma(circulo(150), 20, [0, 0, 150], [90, 0, 0]),
      forma(rect(10, 75, -5, 0), 4, [0, -20, 150], [90, 0, 0]), forma(rect(8, 115, -4, 0), 4, [0, -20, 150], [90, 62, 0])],
    espejo: () => [forma(rect(420, 620), 22, [0, 0, 0], [90, 0, 0], [rect(350, 550, 35, 35)]),
      forma(rect(350, 550, 35, 35), 5, [0, -6, 0], [90, 0, 0])],
    letrero: () => [forma(rect(620, 240), 20, [0, 30, 360], [90, 0, 0]), caja(30, 30, 360, 110, 5, 0), caja(30, 30, 360, 480, 5, 0)],
    trofeo: () => [caja(170, 170, 40, 0, 0, 0), caja(40, 40, 150, 65, 65, 40), forma(estrella(95, 5), 20, [85, 95, 285], [-90, 0, 0])],
    juguete: () => [forma([["M", 0, 0], ["L", 300, 0], ["L", 300, 55], ["L", 235, 60], ["L", 195, 110], ["L", 95, 110],
      ["L", 60, 60], ["L", 0, 50], ["Z"]], 120, [0, 125, 35], [90, 0, 0]),
      ...[[70, 0], [230, 0], [70, 150], [230, 150]].map(([x, y]) => forma(circulo(38), 24, [x, y, 38], [90, 0, 0]))],
    utensilio: () => [forma([["M", 20, 0], ["L", 280, 0], ["A", 20, 20, 0, 0, 1, 300, 20], ["L", 300, 200],
      ["A", 20, 20, 0, 0, 1, 280, 220], ["L", 190, 220], ["L", 180, 320], ["A", 30, 30, 0, 0, 1, 120, 320], ["L", 110, 220],
      ["L", 20, 220], ["A", 20, 20, 0, 0, 1, 0, 200], ["L", 0, 20], ["A", 20, 20, 0, 0, 1, 20, 0], ["Z"]], 20, [0, 0, 0],
      [0, 0, 0], [circulo(12, 150, 310)])],
    decoracion: () => [0, 1, 2].map((i) => forma(rect(170, 170, -85, -85), 60, [0, 0, i * 60], [0, 0, i * 22])),
    pieza: () => [forma([["M", 0, 0], ["L", 200, 0], ["L", 200, 80], ["L", 80, 80], ["L", 80, 200], ["L", 0, 200], ["Z"]],
      15, [0, 0, 0], [0, 0, 0], [circulo(12, 40, 40), circulo(12, 160, 40), circulo(12, 40, 160)])],
    // Un repuesto: plano y en capas. Una placa con sus agujeros de fijación y, encima, un anillo.
    repuesto: () => [forma(rect(220, 130), 12, [0, 0, 0], [0, 0, 0], [circulo(8, 36, 36), circulo(8, 184, 36), circulo(8, 36, 94),
      circulo(8, 184, 94), circulo(30, 110, 65)]), forma(circulo(42, 110, 65), 12, [0, 0, 12], [0, 0, 0], [circulo(30, 110, 65)])],
  };

  //: Los tipos de objeto ordenados por familia. «Mesa» sola no dice si es de comedor, de centro o de terraza, y cada una
  //: mide distinto. La familia es para encontrar el tipo en la pantalla: en la receta va el tipo.
  //: Lo mismo que bin/receta_formato.py → SECCIONES (pruebas/test_app.py revisa que no se separen).
  M.SECCIONES = {
    asientos: ["silla", "sitial", "piso", "piso-bar", "banco", "banca", "sofa"],
    mesas: ["mesa", "mesa-centro", "mesa-lateral", "mesa-terraza", "escritorio"],
    dormitorio: ["cama", "velador"],
    guardar: ["repisa", "estante", "mueble", "caja", "organizador"],
    "tele-y-musica": ["mueble-tv", "mueble-vinilos", "rack-audio", "pedestal-parlante"],
    luz: ["lampara", "lampara-pie", "lampara-techo", "aplique"],
    adorno: ["espejo", "reloj", "letrero", "decoracion", "trofeo"],
    juegos: ["bartop", "arcade", "control-arcade", "base-de-baile", "taca-taca", "taca-taca-grande", "tablero-de-juego"],
    repuestos: ["repuesto"],
    otros: ["maceta", "juguete", "utensilio", "soporte", "pieza"]
  };
  M.TIPOS = Object.values(M.SECCIONES).flat();
  /** En qué familia está un tipo de objeto. */
  M.seccion = (tipo) => Object.keys(M.SECCIONES).find((s) => M.SECCIONES[s].includes(tipo)) || "";

  //: La ficha de cada tipo: lo que mide normalmente (mm, desde y hasta; «asiento» y «cubierta» son alturas desde el suelo),
  //: en qué materiales se hace bien (del mejor al que también sirve), entre cuánto y cuánto conviene la plancha, si cuelga
  //: ("pared", "techo") y si vive a la intemperie. Son medidas de manual y criterio de taller, no una norma ni una medición:
  //: no rechazan nada. Lo mismo que bin/receta_formato.py → TIPOS.
  const P = (medidas, materiales, grueso, cuelga, intemperie) => ({ medidas, materiales, grueso, cuelga: cuelga || "", intemperie: !!intemperie });
  M.PERFILES = {
    silla: P({ asiento: [430, 470], ancho: [400, 480], fondo: [400, 450], alto: [780, 900] }, ["terciado", "pino", "nativa"], [15, 20]),
    sitial: P({ asiento: [380, 430], ancho: [600, 800], fondo: [500, 650], alto: [700, 850] }, ["terciado", "pino", "nativa"], [18, 20]),
    piso: P({ asiento: [430, 480], ancho: [300, 380] }, ["terciado", "pino", "nativa"], [18, 20]),
    "piso-bar": P({ asiento: [630, 780], ancho: [320, 400] }, ["terciado", "pino", "nativa"], [18, 20]),
    banco: P({ asiento: [430, 470], ancho: [800, 1400], fondo: [300, 400] }, ["terciado", "pino", "nativa", "mdf"], [15, 20]),
    banca: P({ asiento: [430, 460], ancho: [1000, 1500], fondo: [400, 500], alto: [800, 900] }, ["pino", "nativa", "terciado"], [18, 30]),
    sofa: P({ asiento: [400, 450], ancho: [1400, 2000], fondo: [750, 900], alto: [750, 900] }, ["terciado", "pino"], [18, 20]),
    mesa: P({ cubierta: [730, 760], ancho: [1200, 1800], fondo: [750, 900] }, ["terciado", "pino", "nativa", "mdf"], [18, 30]),
    "mesa-centro": P({ cubierta: [350, 450], ancho: [800, 1200], fondo: [450, 650] }, ["terciado", "pino", "nativa", "mdf"], [15, 18]),
    "mesa-lateral": P({ cubierta: [500, 600], ancho: [350, 500], fondo: [350, 500] }, ["terciado", "pino", "mdf", "nativa"], [12, 18]),
    "mesa-terraza": P({ cubierta: [720, 750], ancho: [700, 1500], fondo: [700, 900] }, ["pino", "nativa", "terciado"], [18, 30], "", true),
    escritorio: P({ cubierta: [720, 750], ancho: [1000, 1500], fondo: [550, 700] }, ["terciado", "mdf", "pino"], [18, 20]),
    cama: P({ cubierta: [250, 400], ancho: [900, 2000], largo: [1900, 2000] }, ["pino", "terciado", "nativa"], [18, 30]),
    velador: P({ cubierta: [450, 600], ancho: [350, 500], fondo: [300, 400] }, ["mdf", "terciado", "pino"], [12, 18]),
    repisa: P({ ancho: [400, 1200], fondo: [150, 300] }, ["pino", "terciado", "mdf", "nativa"], [15, 20], "pared"),
    estante: P({ alto: [800, 1900], ancho: [600, 900], fondo: [250, 350] }, ["terciado", "mdf", "pino"], [15, 18]),
    mueble: P({ alto: [700, 900], ancho: [600, 1200], fondo: [350, 500] }, ["mdf", "terciado", "pino"], [15, 18]),
    caja: P({ ancho: [150, 500] }, ["terciado", "mdf", "pino", "acrilico"], [6, 18]),
    organizador: P({ ancho: [150, 400] }, ["mdf", "terciado", "acrilico"], [3, 9]),
    "mueble-tv": P({ cubierta: [400, 600], ancho: [1200, 2000], fondo: [350, 500] }, ["terciado", "mdf", "pino", "nativa"], [15, 18]),
    "mueble-vinilos": P({ cubierta: [700, 900], ancho: [700, 1400], fondo: [400, 500] }, ["terciado", "pino", "nativa", "mdf"], [15, 18]),
    "rack-audio": P({ alto: [450, 1000], ancho: [500, 650], fondo: [400, 500] }, ["terciado", "mdf", "pino", "nativa"], [15, 18]),
    "pedestal-parlante": P({ alto: [500, 700], ancho: [250, 350] }, ["mdf", "terciado"], [15, 18]),
    lampara: P({ alto: [300, 500], diametro: [150, 350] }, ["terciado", "acrilico", "mdf"], [3, 9]),
    "lampara-pie": P({ alto: [1300, 1700], diametro: [300, 450] }, ["terciado", "pino", "mdf"], [9, 18]),
    "lampara-techo": P({ alto: [150, 350], diametro: [250, 500] }, ["terciado", "acrilico", "policarbonato"], [3, 6], "techo"),
    aplique: P({ alto: [150, 350], ancho: [120, 250], fondo: [80, 150] }, ["terciado", "acrilico", "mdf"], [3, 9], "pared"),
    espejo: P({ alto: [400, 1500], ancho: [300, 800] }, ["mdf", "terciado", "pino"], [9, 18], "pared"),
    reloj: P({ diametro: [200, 400] }, ["mdf", "terciado", "acrilico"], [3, 9], "pared"),
    letrero: P({ alto: [150, 600], ancho: [300, 1200] }, ["mdf", "pvc", "acrilico", "aluminio-compuesto", "terciado"], [3, 15]),
    decoracion: P({}, ["mdf", "terciado", "acrilico"], [3, 15]),
    trofeo: P({ alto: [150, 350] }, ["acrilico", "mdf", "terciado"], [3, 15]),
    bartop: P({ alto: [550, 700], ancho: [450, 560], fondo: [400, 550] }, ["mdf", "terciado"], [12, 18]),
    arcade: P({ alto: [1500, 1750], ancho: [500, 650], fondo: [450, 580] }, ["mdf", "terciado"], [15, 18]),
    "control-arcade": P({ ancho: [300, 450], fondo: [200, 280], alto: [60, 120] }, ["mdf", "terciado", "acrilico"], [6, 12]),
    "base-de-baile": P({ ancho: [800, 900], fondo: [800, 900], alto: [25, 60] }, ["terciado", "pino"], [15, 18]),
    "taca-taca": P({ ancho: [600, 850], fondo: [350, 450], alto: [100, 180] }, ["mdf", "terciado", "pino"], [9, 18]),
    "taca-taca-grande": P({ ancho: [1200, 1450], fondo: [650, 780], alto: [850, 900] }, ["mdf", "terciado", "pino"], [15, 18]),
    "tablero-de-juego": P({ ancho: [250, 500] }, ["mdf", "terciado", "acrilico"], [3, 12]),
    repuesto: P({ ancho: [20, 400] }, ["acrilico", "pvc", "policarbonato", "terciado", "mdf"], [3, 18]),
    maceta: P({ alto: [200, 500], ancho: [200, 500] }, ["pino", "terciado", "nativa", "pvc"], [10, 18], "", true),
    juguete: P({}, ["terciado", "pino", "nativa"], [6, 18]),
    utensilio: P({}, ["nativa", "pino"], [18, 25]),
    soporte: P({}, ["terciado", "mdf", "acrilico"], [6, 15]),
    pieza: P({}, ["mdf", "terciado", "acrilico"], [3, 18]),
  };

  /** La idea de un tipo de objeto: una lista de cuerpos de clase «idea». */
  M.tipo = function (id) {
    const f = IDEAS[id];
    if (!f) return null;
    return { material: { tipo: "idea", grueso: 15 },
      cuerpos: f().map((c, i) => ({ id: "c" + i, explota: [0, 0, 0], material: "idea", clase: "idea", ...c })) };
  };

  /* ---------- Estilos ---------- */

  //: Las propiedades de cada estilo. Las mismas de bin/receta_formato.py → ESTILOS (pruebas/test_app.py revisa que no se
  //: separen). Aquí están porque la muestra de un estilo se DIBUJA con ellas: no es una foto, es el estilo aplicado.
  M.ESTILOS = {
    "mid-century": { radio: [12, 40], patas: "inclinadas y finas", canto: "redondeado", materiales: ["pino", "terciado", "nativa"], junta: false },
    japandi: { radio: [2, 10], patas: "rectas, al ras", canto: "chaflán", materiales: ["pino", "terciado", "nativa", "mdf"], junta: true },
    escandinavo: { radio: [8, 25], patas: "rectas y separadas", canto: "redondeado", materiales: ["pino", "terciado", "mdf"], junta: false },
    industrial: { radio: [0, 6], patas: "marco a la vista", canto: "vivo", materiales: ["terciado", "mdf", "aluminio-compuesto"], junta: true },
    brutalista: { radio: [0, 2], patas: "zócalo macizo", canto: "vivo", materiales: ["mdf", "terciado"], junta: true },
    shaker: { radio: [3, 12], patas: "rectas, cuadradas", canto: "chaflán", materiales: ["pino", "nativa", "mdf"], junta: false },
    "art-deco": { radio: [6, 20], patas: "zócalo escalonado", canto: "chaflán", materiales: ["mdf", "terciado", "acrilico"], junta: false },
    rustico: { radio: [10, 30], patas: "gruesas", canto: "redondeado", materiales: ["pino", "nativa"], junta: true },
    bauhaus: { radio: [0, 3], patas: "en arco de medio círculo", canto: "vivo", materiales: ["terciado", "mdf", "acrilico"], junta: false },
    minimalista: { radio: [1, 4], patas: "tableros enteros, al ras", canto: "recto", materiales: ["mdf", "terciado", "acrilico"], junta: false },
    organico: { radio: [20, 60], patas: "en curva continua", canto: "redondeado", materiales: ["terciado", "nativa", "mdf"], junta: false },
    parametrico: { radio: [3, 15], patas: "las mismas costillas, sin piezas aparte", canto: "vivo", materiales: ["terciado", "mdf", "acrilico"], junta: true },
    infantil: { radio: [15, 40], patas: "anchas y redondeadas", canto: "redondeado", materiales: ["terciado", "pino", "nativa"], junta: false },
    retro: { radio: [0, 4], patas: "en cuña", canto: "chaflán", materiales: ["mdf", "terciado", "acrilico"], junta: false },
  };

  //: La esquina que hace cada estilo en una placa: redonda con su radio (lo normal), con chaflán o en escalones. Y cuatro
  //: que no son un radio: «medio» (bauhaus: un extremo en medio círculo y lo demás vivo), «libre» (orgánico: una curva
  //: distinta en cada esquina), «blanda» (infantil: tan redonda como dé el lado) y «bisel» (retro: un corte grande en
  //: diagonal, una esquina sí y otra no).
  const ESQUINA = { industrial: "chaflan", "art-deco": "escalon", bauhaus: "medio", organico: "libre", infantil: "blanda", retro: "bisel" };
  //: La forma que dice M.rasgos cuando no sale del radio de la esquina. Las claves son las de FORMAS_ESTILO
  //: (bin/receta_formato.py): lo que se le pide a la IA es lo que se ve en la muestra.
  const FORMA = { bauhaus: "circulos", organico: "libre", parametrico: "costillas", infantil: "sin-puntas", retro: "angulos" };
  //: Lo paramétrico no tiene patas ni costados: se reconoce por estas, y con ellas se arma de otra manera.
  const COSTILLAS = "las mismas costillas, sin piezas aparte";
  //: Cuánto entra y cuánto sale la curva de cada esquina de una placa orgánica: distinto en cada una, para que no sea un radio.
  const LIBRE_ENTRA = [1, 0.6, 0.9, 0.6], LIBRE_SALE = [0.8, 1, 0.6, 0.9];
  const radioDe = (e) => (e.radio[0] + e.radio[1]) / 2;

  /**
   * Una placa de a × b con las esquinas del estilo. `esquinas` dice cuáles las llevan, contra el reloj desde abajo a la
   * izquierda: una repisa las lleva solo adelante y un respaldo solo arriba. `k` agranda el radio.
   */
  function placa(id, a, b, opc) {
    const o = opc || {}, e = M.ESTILOS[id];
    const tipo = ESQUINA[id] || "redonda", r0 = radioDe(e) * (o.k || 1), lim = Math.min(a, b);
    // Cuáles esquinas: las que pide quien llama, salvo en dos estilos. El medio círculo de bauhaus va en un solo extremo
    // (sin `esquinas`, el del lado más corto; en una cubierta que tapa sus costados, en ninguno), y el bisel retro va
    // esquina por medio.
    const pedidas = o.esquinas || [1, 1, 1, 1];
    const cuales = tipo === "medio" ? (o.cubre != null ? [0, 0, 0, 0] : o.esquinas || (a >= b ? [0, 1, 1, 0] : [0, 0, 1, 1]))
      : tipo === "bisel" ? pedidas.map((x, n) => (x && n % 2 === 0 ? 1 : 0)) : pedidas;
    let t = tipo === "chaflan" ? Math.min(Math.max(r0 * 2.5, 12), lim / 3)
      : tipo === "escalon" ? Math.min(Math.max(r0 * 0.7, 8), lim / 5)       // cada escalón; son dos por esquina
        : tipo === "medio" ? lim / 2
          : tipo === "bisel" ? Math.min(Math.max(lim * 0.3, 10), lim / 2 - 1)
            : tipo === "blanda" ? Math.min(Math.max(r0, lim * 0.3), lim / 2 - 1)
              : tipo === "libre" ? Math.min(lim * 0.5, r0 * 1.6)
                : Math.min(r0, lim / 2 - 1);
    // `cubre` es cuánto vuela una cubierta sobre sus costados: la esquina no puede comerse lo que la sostiene.
    if (o.cubre != null && (tipo === "bisel" || tipo === "blanda" || tipo === "libre")) {
      t = Math.min(t, Math.max(o.cubre * (tipo === "bisel" ? 1 : 1.5), 8));
    }
    const V = [[0, 0], [a, 0], [a, b], [0, b]];
    const U = [[0, -1], [1, 0], [0, 1], [-1, 0]];       // con qué dirección se llega a cada esquina
    const c = [];
    const pon = (x, y) => {
      const u = c[c.length - 1];                        // dos esquinas que se juntan no repiten el punto
      if (u && Math.abs(u[u.length - 2] - x) < 1e-6 && Math.abs(u[u.length - 1] - y) < 1e-6) return;
      c.push([c.length ? "L" : "M", x, y]);
    };
    V.forEach(([x, y], n) => {
      const u = U[n], v = U[(n + 1) % 4];               // y se sale con la dirección de la que sigue
      if (!cuales[n] || t < 0.5) return pon(x, y);
      if (tipo === "redonda" || tipo === "medio" || tipo === "blanda") {
        pon(x - u[0] * t, y - u[1] * t);
        c.push(["A", t, t, 0, 0, 1, x + v[0] * t, y + v[1] * t]);
      } else if (tipo === "chaflan" || tipo === "bisel") {
        pon(x - u[0] * t, y - u[1] * t);
        pon(x + v[0] * t, y + v[1] * t);
      } else if (tipo === "libre") {
        const entra = t * LIBRE_ENTRA[n], sale = t * LIBRE_SALE[n];
        pon(x - u[0] * entra, y - u[1] * entra);
        c.push(["Q", x, y, x + v[0] * sale, y + v[1] * sale]);
      } else {
        pon(x - u[0] * 2 * t, y - u[1] * 2 * t);
        pon(x - u[0] * 2 * t + v[0] * t, y - u[1] * 2 * t + v[1] * t);
        pon(x - u[0] * t + v[0] * t, y - u[1] * t + v[1] * t);
        pon(x - u[0] * t + v[0] * 2 * t, y - u[1] * t + v[1] * 2 * t);
        pon(x + v[0] * 2 * t, y + v[1] * 2 * t);
      }
    });
    c.push(["Z"]);
    return c;
  }
  /** Un contorno corrido a otro lugar: para el hueco de un marco o la cara de un reloj centrada en el origen. */
  const mover = (c, dx, dy) => c.map((t) => {
    if (t[0] === "Z") return t;
    if (t[0] === "A") return ["A", t[1], t[2], t[3], t[4], t[5], t[6] + dx, t[7] + dy];
    const o = [t[0]];
    for (let i = 1; i < t.length; i += 2) o.push(t[i] + dx, t[i + 1] + dy);
    return o;
  });
  /** Los estilos de esquina bien redonda hacen redondo lo que puede serlo: la cara de un reloj, la pantalla de una lámpara. */
  const esRedondo = (id) => ESQUINA[id] === "medio" || (!ESQUINA[id] && radioDe(M.ESTILOS[id]) >= 15);
  /** Lo que es un palo (el tallo de una lámpara) va redondo en los estilos de curvas, también en los que no hacen círculos. */
  const esBlando = (id) => esRedondo(id) || ESQUINA[id] === "libre" || ESQUINA[id] === "blanda";

  /**
   * Junta las piezas de una muestra: cada `pon` es una copia en su lugar. La misma pieza puesta dos veces son dos copias.
   * Devuelve la muestra con forma de receta, que es lo que dibujan el visor y el dibujo en líneas.
   */
  function armador(material, g) {
    const piezas = [], ensamble = [], cuerpos = [];
    return {
      pon(id, contorno, pos, rot, explota, opc) {
        let p = piezas.find((x) => x.id === id);
        if (!p) {
          p = { id, cantidad: 0, contorno, huecos: (opc && opc.huecos) || [] };
          if (opc && opc.grueso) p.grueso = opc.grueso;
          if (opc && opc.material) p.material = opc.material;
          piezas.push(p);
        }
        ensamble.push({ pieza: id, copia: p.cantidad++, pos, rot: rot || [0, 0, 0], explota: explota || [0, 0, 0] });
      },
      /** Un cuerpo que no es una pieza: la pared de donde cuelga la muestra. */
      suelto(c) { cuerpos.push(c); },
      listo: () => ({ material: { tipo: material, grueso: g, plancha: [1220, 2440] }, piezas, ensamble,
        ...(cuerpos.length ? { cuerpos } : {}) }),
    };
  }
  const DE_PIE = [90, 0, 0], DE_LADO = [90, 0, 90];       // parada mirando al frente; parada de costado

  /**
   * El costado de un mueble según las patas del estilo. D es el fondo, H el alto y `pie` cuánto sube el vacío entre las
   * patas. `es` son las espigas de arriba (tramos a lo largo del fondo), de largo g: con ellas el encaje queda a la vista.
   */
  function costado(patas, D, H, pie, es, g) {
    const p = Math.max(6, Math.min(pie, H - 14)), k = Math.min(1, p / 80);     // en algo bajo, las patas son más chicas
    const L = (x, y) => ["L", x, y];
    let abajo, baja = [], sube = null, i = 0, d = D;     // i y d: dónde empieza y dónde termina el borde de arriba
    switch (patas) {
      case "en arco de medio círculo": {     // bauhaus: dos patas rectas y, entre ellas, un medio círculo
        const w = Math.min(12 + 8 * k, D * 0.2), r = (D - 2 * w) / 2, q = Math.min(r, p);
        abajo = [L(0, 0), L(w, 0), L(w, p - q), ["A", r, q, 0, 0, 0, D - w, p - q], L(D - w, 0), L(D, 0)];
        break;
      }
      case "en curva continua": {            // orgánico: los pies se abren y el costado se angosta hacia arriba, sin una recta
        const w = Math.min(20 + 12 * k, D * 0.28), m = 4 + 10 * k;
        abajo = [L(0, 0), L(w, 0), ["Q", w + m * 0.4, p, D / 2, p], ["Q", D - w - m * 0.4, p, D - w, 0], L(D, 0)];
        i = m; d = D - m;
        sube = [["Q", D, H * 0.5, d, H]];
        baja = [["Q", 0, H * 0.5, 0, 0]];
        break;
      }
      case "anchas y redondeadas": {         // infantil: patas anchas, con el pie y el vano redondos
        const w = Math.min(30 + 16 * k, D * 0.34), f = Math.min(w / 2 - 1, p * 0.45, 16);
        const q = Math.min((D - 2 * w) / 2, p - f - 1);
        abajo = [L(f, 0), L(w - f, 0), ["A", f, f, 0, 0, 1, w, f], L(w, p - q), ["A", q, q, 0, 0, 0, w + q, p], L(D - w - q, p),
          ["A", q, q, 0, 0, 0, D - w, p - q], L(D - w, f), ["A", f, f, 0, 0, 1, D - w + f, 0], L(D - f, 0), ["A", f, f, 0, 0, 1, D, f]];
        baja = [L(0, f), ["A", f, f, 0, 0, 1, f, 0]];
        break;
      }
      case "en cuña": {                      // retro: dos cuñas que se abren hacia el suelo y un vano en punta
        const s = 14 * k, w = 16 + 10 * k;
        abajo = [L(-s, 0), L(-s + w, 0), L(D / 2, p), L(D + s - w, 0), L(D + s, 0)];
        break;
      }
      case "inclinadas y finas": {
        const s = 20 * k, w = 8 + 6 * k, c = 6 + 20 * k;
        abajo = [L(-s, 0), L(-s + w, 0), L(c, p), L(D - c, p), L(D + s - w, 0), L(D + s, 0)];
        i = 8 * k; d = D - 8 * k;
        break;
      }
      case "rectas, al ras":
        abajo = [L(0, 0), L(16, 0), L(16, 8), L(D - 16, 8), L(D - 16, 0), L(D, 0)];
        break;
      case "rectas y separadas": case "rectas, cuadradas": {
        const w = patas === "rectas y separadas" ? 14 + 6 * k : 18 + 12 * k;
        abajo = [L(0, 0), L(w, 0), L(w, p), L(D - w, p), L(D - w, 0), L(D, 0)];
        break;
      }
      case "zócalo escalonado": {
        const s = 9 * (0.5 + 0.5 * k), h = Math.min(28, H / 5);
        abajo = [L(-2 * s, 0), L(D + 2 * s, 0), L(D + 2 * s, h), L(D + s, h), L(D + s, 2 * h), L(D, 2 * h)];
        baja = [L(0, 2 * h), L(-s, 2 * h), L(-s, h), L(-2 * s, h)];
        break;
      }
      case "gruesas": {
        const w = Math.min(26 + 18 * k, D * 0.3), q = Math.max(0, Math.min((D - 2 * w) / 2, p - 2, 40));
        abajo = [L(0, 0), L(w, 0), L(w, p - q), ["A", q, q, 0, 0, 0, w + q, p], L(D - w - q, p),
          ["A", q, q, 0, 0, 0, D - w, p - q], L(D - w, 0), L(D, 0)];
        break;
      }
      default:
        abajo = [L(0, 0), L(D, 0)];      // «marco a la vista» y «zócalo macizo» parten del rectángulo entero
    }
    const c = [["M", abajo[0][1], abajo[0][2]], ...abajo.slice(1), ...(sube || [L(d, H)])];
    for (const [a, b] of (es || []).slice().reverse()) c.push(L(b, H), L(b, H + g), L(a, H + g), L(a, H));
    c.push(L(i, H), ...baja, ["Z"]);
    return c;
  }
  /** Dos espigas repartidas en un largo: los tramos [desde, hasta]. */
  const dosEspigas = (largo) => { const w = Math.min(30, largo * 0.22); return [0.27, 0.73].map((f) => [largo * f - w / 2, largo * f + w / 2]); };

  //: Los muebles que se arman sobre dos costados, con lo que mide cada uno en la muestra y lo que lleva además de la
  //: cubierta. No son medidas de verdad: son para reconocer el mueble en un dibujo chico. `pie` es cuánto se levanta del
  //: suelo (sin él, las patas llegan hasta el travesaño); `entre` son los tableros entre los costados, de 0 (abajo) a 1.
  //: `tablillas` parte la cubierta en tablas separadas (lo que vive afuera deja correr el agua) y `barra` pone un apoyapiés
  //: a esa parte del alto.
  const SOBRE_COSTADOS = {
    banco: { A: 360, D: 120, H: 150 },
    mesa: { A: 330, D: 200, H: 220 },
    escritorio: { A: 340, D: 160, H: 215, faldon: 90 },
    velador: { A: 150, D: 130, H: 190, pie: 36, entre: [0, 0.5] },
    silla: { A: 140, D: 140, H: 140, respaldo: 150 },
    piso: { A: 130, D: 130, H: 200 },
    sitial: { A: 230, D: 170, H: 105, respaldo: 120 },
    "piso-bar": { A: 120, D: 120, H: 300, barra: 0.3 },
    banca: { A: 360, D: 130, H: 140, respaldo: 120 },
    "mesa-centro": { A: 340, D: 190, H: 120, pie: 30, entre: [0] },
    "mesa-lateral": { A: 170, D: 170, H: 230, entre: [0] },
    "mesa-terraza": { A: 300, D: 260, H: 215, tablillas: 5 },
    sofa: { A: 360, D: 150, H: 96, respaldo: 96 },
    cama: { A: 380, D: 250, H: 70, cabecera: 110 },
    estante: { A: 190, D: 100, H: 330, pie: 36, entre: [0, 0.26, 0.52, 0.78] },
    mueble: { A: 300, D: 130, H: 220, pie: 36, entre: [0, 0.5], medio: true },
    // La tele y la música: `columnas` son las divisiones de cada fila (entre un tablero y el que sigue), `trasera` cierra
    // atrás con un hoyo para los cables, y `abierto` deja la espalda sin cerrar aunque el estilo sea un bloque (un rack
    // de equipos respira por atrás).
    "mueble-tv": { A: 440, D: 120, H: 110, pie: 26, entre: [0], columnas: 2, trasera: true },
    "mueble-vinilos": { A: 260, D: 130, H: 230, pie: 22, entre: [0, 0.5], columnas: 1 },
    "rack-audio": { A: 170, D: 140, H: 260, pie: 20, entre: [0, 0.34, 0.67], abierto: true },
    caja: { A: 220, D: 150, H: 110, pie: 12, cajon: true, asa: 12 },
    organizador: { A: 280, D: 170, H: 64, pie: 10, cajon: true, divisiones: 2 },
    maceta: { A: 170, D: 170, H: 190, pie: 14, cajon: true, asa: 16 },
  };
  const TRAVESANO = { "inclinadas y finas": 30, "rectas y separadas": 36, "rectas, cuadradas": 48, gruesas: 60,
    "en arco de medio círculo": 40, "en curva continua": 44, "anchas y redondeadas": 56, "en cuña": 44 };

  /**
   * Un mueble paramétrico: no tiene cubierta ni costados. Son costillas paradas, una al lado de la otra, cruzadas a media
   * madera con dos largueros. El perfil cambia de una costilla a la siguiente, y entre todas dibujan la forma. Una caja es
   * lo mismo con costillas en U y los largueros abajo.
   */
  function deCostillas(id, t, material) {
    const g = 12, { A, D, H } = t, m = armador(material, g);
    const L = (x, y) => ["L", x, y];
    const N = Math.max(4, Math.min(8, Math.round(A / 46))), orilla = 8, paso = (A - 2 * orilla - g) / (N - 1);
    const xs = Array.from({ length: N }, (_, n) => orilla + n * paso);
    const onda = (n) => Math.sin((Math.PI * n) / (N - 1));        // 0 en las puntas y 1 al medio
    const media = 10, alto = 2 * media;                            // el alto del larguero, y la mitad que entra en la costilla
    const ys = [D * 0.24 + g / 2, D * 0.76 + g / 2];               // hasta dónde llega cada larguero, a lo largo del fondo
    const w = 14;                                                  // el ancho de una pata, o de la pared de una caja

    if (t.cajon) {
      const suelo = 22;
      xs.forEach((x, n) => {
        const h = H * (0.7 + 0.3 * onda(n));
        const c = [["M", 0, 0], ...ys.flatMap((b) => [L(b - g, 0), L(b - g, media), L(b, media), L(b, 0)]),
          L(D, 0), L(D, h), L(D - w, h), L(D - w, suelo), L(w, suelo), L(w, h), L(0, h), ["Z"]];
        m.pon("costilla" + n, c, [x, 0, 0], DE_LADO, [(n - (N - 1) / 2) * 16, 0, 0]);
      });
      const larguero = [["M", 0, 0], L(A, 0), L(A, alto),
        ...xs.slice().reverse().flatMap((x) => [L(x + g, alto), L(x + g, media), L(x, media), L(x, alto)]), L(0, alto), ["Z"]];
      ys.forEach((y, j) => m.pon("larguero", j ? null : larguero, [0, y, 0], DE_PIE, [0, j ? 40 : -40, -30]));
      return m.listo();
    }

    xs.forEach((x, n) => {
      const viga = 22 + 16 * onda(n);                              // la viga de arriba engorda hacia el medio
      const c = [["M", 0, 0], L(w, 0), L(w, H - viga), L(D - w, H - viga), L(D - w, 0), L(D, 0)];
      if (t.respaldo) {                                            // la costilla sube por atrás y hace el respaldo
        const r = t.respaldo * (0.7 + 0.3 * onda(n));
        c.push(L(D, H + r), L(D - w, H + r), L(D - w, H));
      } else c.push(L(D, H));
      c.push(...ys.slice().reverse().flatMap((b) => [L(b, H), L(b, H - media), L(b - g, H - media), L(b - g, H)]), L(0, H), ["Z"]);
      m.pon("costilla" + n, c, [x, 0, 0], DE_LADO, [(n - (N - 1) / 2) * 16, 0, 0]);
    });
    const larguero = [["M", 0, 0], ...xs.flatMap((x) => [L(x, 0), L(x, media), L(x + g, media), L(x + g, 0)]),
      L(A, 0), L(A, alto), L(0, alto), ["Z"]];
    ys.forEach((y, j) => m.pon("larguero", j ? null : larguero, [0, y, H - alto], DE_PIE, [0, j ? 40 : -40, 40]));
    for (const f of t.entre || []) {                               // los tableros de guardar pasan entre las patas
      const pie = t.pie || 30;
      m.pon("repisa", rect(A, D - 2 * w - 2), [0, w + 1, pie + (H - pie - g) * f], null, [0, -60, 0]);
    }
    if (t.cabecera) {
      m.pon("cabecera", placa(id, D, H + g + t.cabecera, { esquinas: [0, 0, 1, 1] }), [A, 0, 0], DE_LADO, [70, 0, 0]);
    }
    return m.listo();
  }

  /** Un mueble sobre dos costados, o una caja: las patas, las esquinas y el encaje a la vista salen del estilo. */
  function sobreCostados(id, t, material) {
    const e = M.ESTILOS[id], g = 12, { A, D, H } = t;
    if (e.patas === COSTILLAS) return deCostillas(id, t, material);
    const m = armador(material, g);
    const alRas = !!t.cajon || !!t.cabecera || /al ras|zócalo/.test(e.patas);
    // Con el encaje a la vista, el costado se mete un poco: la caja tiene que quedar dentro de la cubierta, no en su borde.
    const x0 = t.cajon ? 0 : alRas ? (e.junta ? 10 : 0) : Math.min(32, A * 0.12);
    const pie = t.pie || H - (TRAVESANO[e.patas] || 36);
    const entre = A - 2 * x0 - 2 * g;                   // el ancho libre entre los dos costados
    const hueco = e.patas === "marco a la vista" && !t.cajon ? [rect(D - 44, H - 48, 22, 22)] : [];

    if (t.cajon) {
      // Una caja: dos costados enteros, frente y trasera entre ellos y el fondo. Con el encaje a la vista, las espigas del
      // frente y de la trasera cruzan los costados y se ven por fuera.
      const alto = H - pie, [a, b] = [alto * 0.3, alto * 0.7], y1 = 8, y2 = D - 8 - g;
      const cajas = e.junta ? [rect(g, b - a, y1, pie + a), rect(g, b - a, y2, pie + a)] : [];
      // El asa: un calado en cada costado, con las esquinas del estilo. En una caja es donde más se nota.
      if (t.asa) cajas.push(mover(placa(id, 60, 20, { k: 1.4 }), D / 2 - 30, H - 20 - t.asa));
      const frente = e.junta
        ? [["M", 0, 0], ["L", entre, 0], ["L", entre, a], ["L", entre + g, a], ["L", entre + g, b], ["L", entre, b],
          ["L", entre, alto], ["L", 0, alto], ["L", 0, b], ["L", -g, b], ["L", -g, a], ["L", 0, a], ["Z"]]
        : rect(entre, alto);
      m.pon("costado", costado(e.patas, D, H, pie), [0, 0, 0], DE_LADO, [-45, 0, 0], { huecos: cajas });
      m.pon("costado", null, [A - g, 0, 0], DE_LADO, [45, 0, 0]);
      m.pon("frente", frente, [g, y1 + g, pie], DE_PIE, [0, -45, 0]);
      m.pon("frente", null, [g, y2 + g, pie], DE_PIE, [0, 45, 0]);
      m.pon("fondo", rect(entre, y2 - y1 - g), [g, y1 + g, pie], null, [0, 0, -40]);
      for (let n = 1; n <= (t.divisiones || 0); n++) {
        m.pon("division", rect(y2 - y1 - g, alto - g - 8), [g + (entre * n) / (t.divisiones + 1) - g / 2, y1 + g, pie + g], DE_LADO, [0, 0, 60]);
      }
      return m.listo();
    }

    // Con tablillas no hay espigas a la vista: caerían en el aire que queda entre una tabla y la otra.
    const es = e.junta && !t.tablillas ? dosEspigas(D) : [];
    if (t.tablillas) {
      const aire = 7, w = (D - aire * (t.tablillas - 1)) / t.tablillas;
      for (let k = 0; k < t.tablillas; k++) {
        m.pon("tablilla", k ? null : placa(id, A, w, { k: 0.5 }), [0, k * (w + aire), H], null, [0, 0, 60]);
      }
    } else {
      m.pon("cubierta", placa(id, A, D, { cubre: x0 }), [0, 0, H], null, [0, 0, 60], {
        huecos: es.flatMap(([a, b]) => [rect(g, b - a, x0, a), rect(g, b - a, A - x0 - g, a)]) });
    }
    m.pon("costado", costado(e.patas, D, H, pie, es, g), [x0, 0, 0], DE_LADO, [-40, 0, 0], { huecos: hueco });
    m.pon("costado", null, [A - x0 - g, 0, 0], DE_LADO, [40, 0, 0]);
    // El hoyo de los cables, en la trasera de un mueble de tele: al medio y un poco arriba, donde llegan los enchufes.
    const pasa = (alto) => (t.trasera ? [circulo(Math.min(16, alto * 0.18), entre / 2, alto * 0.6)] : []);
    if (e.patas === "zócalo macizo" && !t.abierto) {   // un bloque: se cierra por atrás, y por delante si no guarda nada
      m.pon("frente", rect(entre, H), [x0 + g, D, 0], DE_PIE, [0, 40, 0], { huecos: pasa(H) });
      if (!t.entre) m.pon("frente", null, [x0 + g, g, 0], DE_PIE, [0, -40, 0]);
    } else if (t.trasera) {                   // la trasera entre el primer tablero y la cubierta, con su hoyo
      const z = pie + g;
      m.pon("trasera", rect(entre, H - z), [x0 + g, D, z], DE_PIE, [0, 40, 0], { huecos: pasa(H - z) });
    } else {                                  // un travesaño atrás, para que no sean dos tablas sueltas
      const alto = t.faldon || Math.min(36, H * 0.3);
      m.pon("travesano", rect(entre, alto), [x0 + g, D - 12, H - alto], DE_PIE, [0, 40, 0]);
    }
    for (const f of t.entre || []) {
      m.pon("repisa", rect(entre, D - 32), [x0 + g, 6, pie + (H - pie - g) * f], null, [0, -60, 0]);
    }
    if (t.barra && e.patas !== "zócalo macizo") {      // el apoyapiés de un piso alto; en un bloque cerrado no hay dónde
      m.pon("apoyapies", rect(entre, 14), [x0 + g, 22, H * t.barra], DE_PIE, [0, -40, 0]);
    }
    if (t.medio) {
      const z = pie + (H - pie - g) * 0.5 + g;
      m.pon("medio", rect(D - 32, H - z), [A / 2 - g / 2, 6, z], DE_LADO, [0, -60, 0]);
    }
    // Las divisiones de cada fila, de un tablero al que sigue (o a la cubierta): en un mueble de discos hacen los cubos.
    const niveles = (t.entre || []).map((f) => pie + (H - pie - g) * f);
    niveles.forEach((z, i) => {
      const arriba = i + 1 < niveles.length ? niveles[i + 1] : H;
      for (let n = 1; n <= (t.columnas || 0); n++) {
        m.pon("division", rect(D - 32, arriba - z - g), [x0 + g + (entre * n) / (t.columnas + 1) - g / 2, 6, z + g], DE_LADO, [0, -60, 0]);
      }
    });
    if (t.respaldo) {
      m.pon("respaldo", placa(id, A - 2 * x0, t.respaldo, { esquinas: [0, 0, 1, 1] }), [x0, D, H + g], DE_PIE, [0, 40, 40]);
    }
    if (t.cabecera) {
      m.pon("cabecera", placa(id, D, H + g + t.cabecera, { esquinas: [0, 0, 1, 1] }), [A, 0, 0], DE_LADO, [70, 0, 0]);
    }
    return m.listo();
  }

  /**
   * La escuadra de una repisa según las patas del estilo: lo que en un mueble es una pata, en la pared es la escuadra.
   * P es cuánto sale de la pared y H cuánto baja. La pared queda en x = P y la repisa se apoya arriba, en y = H.
   */
  function escuadra(patas, P, H) {
    const L = (x, y) => ["L", x, y];
    let resto, hueco = [];
    switch (patas) {
      case "inclinadas y finas":       // una curva fina que nace en la pared y muere en la punta
        resto = [L(0, H - 9), ["Q", P - 20, H - 20, P - 13, 0]];
        break;
      case "rectas y separadas":       // un triángulo simple
        resto = [L(0, H - 14), L(P - 14, 0)];
        break;
      case "marco a la vista":         // el triángulo vaciado: se ve cómo trabaja
        resto = [L(0, H - 16), L(P - 16, 0)];
        hueco = [[["M", P - 14, H - 14], L(P * 0.44, H - 14), L(P - 14, H * 0.44), ["Z"]]];
        break;
      case "rectas, cuadradas":        // una escuadra en L, de sección pareja
        resto = [L(0, H - 20), L(P - 20, H - 20), L(P - 20, 0)];
        break;
      case "zócalo escalonado": {      // escalones, de la punta a la pared
        const s = (H - 14) * 0.4;
        resto = [L(0, H - 14), L(P * 0.36, H - 14), L(P * 0.36, H - 14 - s), L(P * 0.68, H - 14 - s), L(P * 0.68, 0)];
        break;
      }
      case "gruesas":                  // maciza, con un cuarto de círculo vaciado
        resto = [L(0, H - 30), ["A", P - 30, H - 30, 0, 0, 0, P - 30, 0]];
        break;
      case "en arco de medio círculo": // bauhaus: un cuarto de disco, con un ojo redondo
        resto = [L(0, H - 12), ["A", P, H - 12, 0, 0, 1, P, 0]];
        hueco = [circulo(Math.min(P, H) * 0.19, P * 0.64, H * 0.58)];
        break;
      case "en curva continua":        // orgánico: una S que baja de la punta a la pared
        resto = [L(0, H - 10), ["C", P * 0.12, H * 0.25, P * 0.62, H * 0.6, P - 9, 0]];
        break;
      case COSTILLAS:                  // paramétrico: una costilla fina; van varias, una al lado de la otra
        resto = [L(0, H - 9), ["Q", P * 0.5, H * 0.62, P - 9, 0]];
        break;
      case "anchas y redondeadas":     // infantil: un bloque con la esquina de abajo bien redonda
        resto = [L(0, H * 0.55), ["Q", 0, 0, P * 0.55, 0]];
        break;
      case "en cuña":                  // retro: una cuña con un quiebre, como un rayo
        resto = [L(0, H - 14), L(P * 0.42, H - 14), L(P * 0.3, H * 0.46), L(P - 14, 0)];
        break;
      default:                         // «rectas, al ras» y «zócalo macizo»: un costado entero
        resto = [L(0, 0)];
    }
    return { contorno: [["M", P, 0], L(P, H), L(0, H), ...resto, ["Z"]], hueco };
  }

  /**
   * Una repisa de pared: tablero, dos escuadras y un listón contra la pared. La pared queda atrás, en y = D, y la repisa
   * cuelga a Z del piso: si se apoya en el piso, se lee como un banco.
   */
  function dePared(id, material) {
    const e = M.ESTILOS[id], g = 12, A = 340, D = 130, H = 110, Z = 64;
    const m = armador(material, g);
    const entero = /al ras|zócalo macizo/.test(e.patas);
    const x0 = entero ? (e.junta ? 10 : 0) : 42, P = entero ? D : D - 14;
    const q = escuadra(e.patas, P, H);
    // Con el encaje a la vista, cada escuadra sube con dos espigas que cruzan el tablero y se ven desde arriba.
    const es = e.junta ? dosEspigas(P) : [];
    const lado = [...q.contorno.slice(0, 2),
      ...es.slice().reverse().flatMap(([a, b]) => [["L", b, H], ["L", b, H + g], ["L", a, H + g], ["L", a, H]]),
      ...q.contorno.slice(2)];
    const y0 = D - P;                           // dónde parte la escuadra, medido desde el frente
    // Dos escuadras, una en cada punta. Lo paramétrico lleva una fila de costillas, y el listón va en tramos entre ellas.
    const cuantas = e.patas === COSTILLAS ? 5 : 2;
    const xs = Array.from({ length: cuantas }, (_, n) => x0 + (n * (A - 2 * x0 - g)) / (cuantas - 1));
    m.suelto(pared(-26, D, A + 52, Z + H + g + 54));
    m.pon("tablero", placa(id, A, D, { esquinas: [1, 1, 0, 0], k: 1.6 }), [0, 0, Z + H], null, [0, 0, 60], {
      huecos: es.flatMap(([a, b]) => xs.map((x) => rect(g, b - a, x, y0 + a))) });
    xs.forEach((x, n) => m.pon("escuadra", n ? null : lado, [x, y0, Z], DE_LADO, [-40 + (80 * n) / (cuantas - 1), 0, 0],
      n ? undefined : { huecos: q.hueco }));
    const ancho = A - 2 * x0 - 2 * g;
    if (e.patas === "zócalo macizo") {       // un bloque: se cierra también por delante
      m.pon("frente", rect(ancho, H), [x0 + g, g, Z], DE_PIE, [0, -40, 0]);
    }
    for (let n = 0; n + 1 < cuantas; n++) {
      m.pon("liston", rect(xs[1] - xs[0] - g, 34), [xs[n] + g, D, Z + H - 34], DE_PIE, [0, 40, 0]);
    }
    if (e.patas === "rectas, cuadradas") {   // la percha de clavijas es lo más reconocible del estilo
      for (const f of [0.25, 0.5, 0.75]) {
        m.pon("clavija", circulo(6), [x0 + g + ancho * f, D - g, Z + H - 17], DE_PIE, [0, -40, 0], { grueso: 30, material: "madera" });
      }
    }
    return m.listo();
  }

  /** La forma de una placa en este estilo: redonda si el estilo es de curvas y `puedeRedonda`, o con sus esquinas. */
  const cara = (id, a, b, puedeRedonda, k) => (puedeRedonda && esRedondo(id)
    ? circulo(Math.min(a, b) / 2, a / 2, b / 2) : placa(id, a, b, { k: k || 1.6 }));
  //: Cuánto pesa a la vista cada estilo: de ahí salen el ancho de un marco y el grueso de una base.
  const PESO = { brutalista: 1.7, rustico: 1.6, "art-deco": 1.2, industrial: 1, shaker: 1, escandinavo: 0.85, japandi: 0.8, "mid-century": 0.8,
    infantil: 1.5, retro: 1.1, bauhaus: 1, organico: 1, parametrico: 0.75, minimalista: 0.7 };
  //: Cómo marca las horas un reloj, cuando no son los cuatro bloques de siempre: [cuántos puntos, de qué radio]. Bauhaus
  //: pone doce puntos, lo infantil cuatro bien grandes y lo minimalista ninguno.
  const HORAS = { bauhaus: [12, 4], infantil: [4, 11], minimalista: [0, 0] };
  /** La luna de un espejo sigue la forma del marco en los estilos cuya esquina no es un radio chico: si no, asoma por atrás. */
  const conForma = (id) => ["medio", "libre", "blanda", "bisel"].includes(ESQUINA[id]);

  /**
   * Lo paramétrico en una placa: una fila de ranuras caladas, cada una de un largo distinto. Entre todas dibujan una onda.
   * Van en la pieza más grande de la muestra, donde no tocan un hueco que ya está ni se salen de la forma.
   */
  function ranurar(r) {
    const G = globalThis.TallaGeo;
    let mayor = null, area = 0;
    for (const p of r.piezas) {
      const k = G.caja(G.leerContorno(p.contorno));
      if (k.ancho * k.alto > area) { area = k.ancho * k.alto; mayor = { p, k }; }
    }
    if (!mayor) return;
    const { p, k } = mayor, forma = G.leerContorno(p.contorno);
    const ocupado = p.huecos.map((h) => G.caja(G.leerContorno(h)));
    const ancho = 7, paso = 17, orilla = 14, aire = 5;
    const n = Math.floor((k.ancho - 2 * orilla + paso - ancho) / paso);
    const x0 = k.x + (k.ancho - (n * paso - (paso - ancho))) / 2;
    for (let i = 0; i < n; i++) {
      const largo = (k.alto - 2 * orilla) * (0.3 + 0.7 * Math.sin((Math.PI * (i + 0.5)) / n));
      const x = x0 + i * paso, y = k.y + (k.alto - largo) / 2;
      const choca = ocupado.some((o) => x - aire < o.x + o.ancho && x + ancho + aire > o.x && y - aire < o.y + o.alto && y + largo + aire > o.y);
      const cabe = [[x - aire, y - aire], [x + ancho + aire, y - aire], [x + ancho + aire, y + largo + aire], [x - aire, y + largo + aire]]
        .every((q) => G.dentro(q, forma));
      if (largo >= 12 && !choca && cabe) p.huecos.push(rect(ancho, largo, x, y));
    }
  }

  /** Las cosas planas o chicas: cada una con la forma de placa del estilo. */
  const PLANOS = {
    reloj(id, m) {
      const L = 220;
      m.pon("cara", cara(id, L, L, true), [0, 12, 0], DE_PIE, [0, 30, 0]);
      const puntos = HORAS[id];
      for (let n = 0; puntos && n < puntos[0]; n++) {      // las horas en puntos, repartidos en la vuelta
        const a = (n * 2 * Math.PI) / puntos[0];
        m.pon("hora", circulo(puntos[1]), [L / 2 + Math.cos(a) * 84, 0, L / 2 + Math.sin(a) * 84], DE_PIE, [0, -30, 0], { grueso: 4 });
      }
      for (let n = 0; !puntos && n < 4; n++) {   // las cuatro horas: dos acostadas y dos paradas
        const a = (n * Math.PI) / 2, de = n % 2;
        m.pon("hora" + de, de ? rect(8, 20, -4, -10) : rect(20, 8, -10, -4), [L / 2 + Math.cos(a) * 84, 0, L / 2 + Math.sin(a) * 84],
          DE_PIE, [0, -30, 0], { grueso: 4 });
      }
      m.pon("horario", rect(9, 56, -4.5, 0), [L / 2, -4, L / 2], [90, 55, 0], [0, -55, 0], { grueso: 4 });
      m.pon("minutero", rect(7, 82, -3.5, 0), [L / 2, -8, L / 2], [90, -20, 0], [0, -75, 0], { grueso: 4 });
      m.pon("eje", circulo(7), [L / 2, -12, L / 2], DE_PIE, [0, -95, 0], { grueso: 6, material: "bronce" });
    },
    espejo(id, m) {
      const w = 20 * PESO[id];
      if (M.ESTILOS[id].patas === COSTILLAS) {   // lo paramétrico: lamas de largo distinto, cruzadas con dos travesaños, y la luna redonda
        const n = 9, ancho = 16, paso = 26, alto = 280, total = (n - 1) * paso + ancho;
        for (let i = 0; i < n; i++) {
          const largo = alto * (0.45 + 0.55 * Math.sin((Math.PI * (i + 0.5)) / n));
          m.pon("lama" + i, rect(ancho, largo), [i * paso, 16, (alto - largo) / 2], DE_PIE, [0, 0, 0]);
        }
        for (const f of [0.4, 0.6]) m.pon("travesano", rect(total, 14), [0, 28, alto * f - 7], DE_PIE, [0, 40, 0]);
        m.pon("luna", circulo(76, total / 2, alto / 2), [0, 4, 0], DE_PIE, [0, -40, 0], { grueso: 4, material: "acrilico" });
        return;
      }
      if (esRedondo(id) && ESQUINA[id] !== "medio") {       // un estilo de curvas hace el espejo redondo; bauhaus, en arco
        const R = 130;
        m.pon("marco", circulo(R, R, R), [0, 12, 0], DE_PIE, [0, -40, 0], { huecos: [circulo(R - w, R, R)] });
        m.pon("luna", circulo(R - w / 2, R, R), [0, 16, 0], DE_PIE, [0, 40, 0], { grueso: 4, material: "acrilico" });
        return;
      }
      const a = 210, b = 290;
      m.pon("marco", placa(id, a, b, { k: 1.8 }), [0, 12, 0], DE_PIE, [0, -40, 0], {
        huecos: [mover(placa(id, a - 2 * w, b - 2 * w, { k: 1.2 }), w, w)] });
      m.pon("luna", conForma(id) ? mover(placa(id, a - w, b - w, { k: 1.5 }), w / 2, w / 2) : rect(a - w, b - w, w / 2, w / 2),
        [0, 16, 0], DE_PIE, [0, 40, 0], { grueso: 4, material: "acrilico" });
    },
    letrero(id, m) {
      const a = 320, b = 130;
      m.pon("placa", placa(id, a, b, { k: 1.8 }), [0, 12, 150], DE_PIE, [0, 0, 40]);
      [[40, 86, 180], [40, 58, 240], [40, 30, 130]].forEach(([x, y, largo], n) =>      // tres renglones en relieve
        m.pon("renglon" + n, rect(largo, 12), [x, 0, 150 + y], DE_PIE, [0, -40, 40], { grueso: 4 }));
      for (const x of [60, a - 60 - 18]) m.pon("poste", rect(18, 190), [x, 24, 0], DE_PIE, [0, 40, 0]);
    },
    decoracion(id, m) {
      const L = 150, alto = 26 * PESO[id];
      for (let n = 0; n < 3; n++) {
        const l = L - n * 34;
        // Bauhaus apila las tres formas básicas: el círculo, el cuadrado y el triángulo.
        const basicas = [circulo(l / 2), rect(l * 0.85, l * 0.85, -l * 0.425, -l * 0.425),
          [["M", -l * 0.4, -l * 0.3], ["L", l * 0.4, -l * 0.3], ["L", 0, l * 0.4], ["Z"]]];
        m.pon("capa" + n, ESQUINA[id] === "medio" ? basicas[n] : mover(cara(id, l, l, true), -l / 2, -l / 2),
          [0, 0, n * alto], [0, 0, n * 22], [0, 0, n * 40], { grueso: alto });
      }
    },
    utensilio(id, m) {
      const a = 300, b = 190;
      m.pon("tabla", placa(id, a, b, { k: 2.2 }), [0, 0, 0], null, [0, 0, 0], { huecos: [circulo(11, a - 30, b / 2)], grueso: 16 * PESO[id] });
    },
    pieza(id, m) {
      const a = 220, b = 150;
      m.pon("placa", placa(id, a, b, { k: 1.8 }), [0, 0, 0], null, [0, 0, 0], {
        huecos: [circulo(11, 38, 38), circulo(11, a - 38, 38), circulo(11, 38, b - 38), circulo(11, a - 38, b - 38), circulo(26, a / 2, b / 2)] });
    },
    trofeo(id, m) {
      const L = 150, alto = 22 * PESO[id];
      m.pon("base", mover(cara(id, L, L, true), -L / 2, -L / 2), [0, 0, 0], null, [0, 0, -30], { grueso: alto });
      m.pon("grada", mover(cara(id, L - 44, L - 44, true), -(L - 44) / 2, -(L - 44) / 2), [0, 0, alto], null, [0, 0, 0], { grueso: alto * 0.7 });
      m.pon("columna", rect(34, 34, -17, -17), [0, 0, alto * 1.7], null, [0, 0, 30], { grueso: 110 });
      // Arriba va una estrella. Bauhaus no lleva adorno: un disco. Lo infantil no lleva puntas: un aro.
      const sinPuntas = ESQUINA[id] === "medio" || ESQUINA[id] === "blanda";
      m.pon("estrella", sinPuntas ? circulo(50) : estrella(80, 5), [0, -9, alto * 1.7 + 110 + 66], [-90, 0, 0], [0, 0, 70],
        { grueso: 18, ...(ESQUINA[id] === "blanda" ? { huecos: [circulo(24)] } : {}) });
    },
    juguete(id, m) {
      const a = 250, b = 96, f = 110;
      // Lo infantil le abre una ventana redonda: sin ella, su cuerpo es el mismo de cualquier estilo de curvas.
      m.pon("cuerpo", placa(id, a, b, { k: 2.4 }), [0, f, 34], DE_PIE, [0, 0, 40],
        { grueso: f, ...(ESQUINA[id] === "blanda" ? { huecos: [circulo(20, a * 0.6, b * 0.52)] } : {}) });
      for (const [x, y] of [[58, 0], [a - 58, 0], [58, f + 20], [a - 58, f + 20]]) {
        m.pon("rueda", circulo(36), [x, y, 36], DE_PIE, [0, y ? 40 : -40, 0], { grueso: 20 });
      }
    },
    soporte(id, m) {
      const a = 230, f = 170;
      m.pon("base", placa(id, a, f, { k: 1.8 }), [0, 0, 0], null, [0, 0, -30]);
      m.pon("apoyo", placa(id, a, 200, { k: 1.8 }), [0, 150, 12], [72, 0, 0], [0, 40, 40]);
      m.pon("tope", rect(a - 40, 26), [20, 40, 12], DE_PIE, [0, -40, 0]);
    },
    // Un pedestal de parlante: la base acostada en el suelo, una columna de dos tablas y la placa de arriba. La base es más
    // ancha que la placa: el parlante pesa y va arriba.
    "pedestal-parlante"(id, m) {
      const B = 150, P = 104, alto = 300, gb = Math.round(12 * PESO[id]), c = 44, aire = 18;
      m.pon("base", placa(id, B, B, { k: 1.6 }), [0, 0, 0], null, [0, 0, -30], { grueso: gb });
      const z = gb, hc = alto - z - 12, x = (B - aire) / 2 - 12;
      for (const [n, xi] of [x, x + 12 + aire].entries()) {
        m.pon("columna", n ? null : placa(id, c, hc, { esquinas: [0, 0, 0, 0] }), [xi, (B - c) / 2, z], DE_LADO, [n ? 30 : -30, 0, 0]);
      }
      m.pon("placa", placa(id, P, P, { k: 1.4 }), [(B - P) / 2, (B - P) / 2, alto - 12], null, [0, 0, 40]);
    },
    // Un repuesto: lo que sale de una tabla. Abajo, una placa con sus cuatro agujeros de fijación y el paso del centro;
    // encima, un anillo que hace de espaciador. Plano y en capas: ninguna pieza va de pie ni tiene forma libre en 3D.
    repuesto(id, m) {
      const a = 220, b = 130, cx = a / 2, cy = b / 2, f = 36;
      m.pon("placa", placa(id, a, b, { k: 1.8 }), [0, 0, 0], null, [0, 0, -20], {
        huecos: [circulo(8, f, f), circulo(8, a - f, f), circulo(8, f, b - f), circulo(8, a - f, b - f), circulo(30, cx, cy)] });
      m.pon("anillo", circulo(42, cx, cy), [0, 0, 12], null, [0, 0, 40], { huecos: [circulo(30, cx, cy)] });
    },
  };

  /* ---------- Juegos ---------- */

  //: El costado de un arcade de sobremesa, en partes de su fondo (D) y de su alto (H): hasta dónde sube el panel de control,
  //: dónde empieza y dónde termina la pantalla (va echada atrás), desde dónde baja la marquesina y cuánto sale.
  const BARTOP = { panel: 0.3, abajo: [0.38, 0.38], arriba: [0.5, 0.8], marquesina: 0.84, frente: 0.35 };
  //: El costado de un arcade de pie, en partes de su fondo y de su alto: dónde va la junta de sus dos partes y cuánto tapa
  //: la cubrejunta a cada lado, hasta dónde sube el frente recto (el panel), la pantalla y la marquesina.
  const ARCADE = { junta: 0.5, tapa: 0.06, panel: 0.6, abajo: [0.3, 0.65], arriba: [0.42, 0.86], marquesina: 0.89, frente: 0.06 };
  /** Una placa con la esquina del estilo, o lisa cuando no hay estilo: la idea de un tipo de objeto. */
  const lisa = (id, a, b, opc) => (id ? placa(id, a, b, opc) : rect(a, b));
  const peso = (id) => (id && PESO[id]) || 1;
  const grados = (r) => (r * 180) / Math.PI;
  const parte = (id, contorno, pos, rot, explota, opc) => ({ id, contorno, pos, rot: rot || [0, 0, 0], explota: explota || [0, 0, 0], ...(opc || {}) });
  /** El perfil del costado: atrás recto, con la esquina del estilo arriba, y adelante el panel, la pantalla y la marquesina. */
  function costadoBartop(id, D, H) {
    const B = BARTOP, c = lisa(id, D, H, { k: 1.8, esquinas: [0, 0, 1, 0] });
    const frente = [[D * B.frente, H], [D * B.frente, H * B.marquesina], [D * B.arriba[0], H * B.arriba[1]],
      [D * B.abajo[0], H * B.abajo[1]], [0, H * B.panel]];
    // La placa termina en su esquina de arriba adelante, (0, H). En su lugar va el frente del mueble.
    return [...c.slice(0, -2), ...frente.map(([x, y]) => ["L", x, y]), ["Z"]];
  }
  /**
   * Cuánto hay que meterse desde cada orilla de una placa de a × b para que un rectángulo quede entero dentro de ella, con
   * la esquina que le puso el estilo: `q` adelante y atrás, `l` a la izquierda y `r` a la derecha. Así las paredes de una
   * caja no asoman por una esquina redonda o cortada, y la caja pierde lugar solo del lado donde el estilo se lo quita.
   */
  function adentro(c, a, b) {
    const G = globalThis.TallaGeo, pts = G.leerContorno(c), q = 16, tope = a / 2 - 40;
    const cabe = (x) => [q - 4, b - q + 4].every((y) => G.dentro([x, y], pts));
    let l = q, r = q;
    while (l < tope && !cabe(l - 4)) l += 2;
    while (r < tope && !cabe(a - r + 4)) r += 2;
    return { l, r, q, todo: Math.max(l, r, q) };
  }

  /**
   * Los juegos, en partes. Lo mismo sirve para la idea del tipo (sin estilo) y para la muestra de un estilo. Lo que se
   * compra hecho (la palanca, los botones, las barras) se dibuja para que se reconozca el objeto: no son piezas del diseño.
   * Lo paramétrico no usa `ranurar` en ninguno: la pieza más grande de un juego es su base, y ahí una ranura no se ve o no
   * sirve (una cancha con ranuras pierde la pelota). Cada juego lo muestra a su manera.
   */
  const JUEGOS = {
    // Un arcade de sobremesa: dos costados con el perfil del mueble, y entre ellos lo demás. El costado pesa lo que el estilo.
    bartop(id) {
      const G = globalThis.TallaGeo, B = BARTOP;
      const W = 210, D = 200, H = 270, g = 12, gc = Math.round(g * peso(id)), a = W - 2 * gc;
      const c = costadoBartop(id, D, H), pts = G.leerContorno(c);
      // Hasta dónde llegan el fondo y el techo sin asomar por la esquina que el estilo le puso al costado.
      const hasta = (f) => { let v = 0; for (let s = 0; s <= 1.0001; s += 0.01) if (G.dentro(f(s), pts)) v = s; return v; };
      const alto = H * hasta((s) => [D - g / 2, H * s]), largo = D * hasta((s) => [D * s, H - g / 2]);
      const y0 = D * B.abajo[0], z0 = H * B.abajo[1], y1 = D * B.arriba[0], z1 = H * B.arriba[1], zp = H * B.panel;
      const tp = Math.atan2(z1 - z0, y1 - y0), lp = Math.hypot(y1 - y0, z1 - z0);      // la pantalla: su ángulo y su largo
      const tc = Math.atan2(z0 - zp, y0), lc = Math.hypot(y0, z0 - zp);                // el panel de control
      // Un punto de la cara de arriba del panel de control, en el espacio del mueble; `sube` lo separa del panel.
      const enPanel = (u, v, sube) => [gc + u, v * Math.cos(tc) - (sube || 0) * Math.sin(tc), zp + v * Math.sin(tc) + (sube || 0) * Math.cos(tc)];
      const botones = [0, 1, 2].map((i) => [a * 0.52 + i * 26, lc * (i === 1 ? 0.6 : 0.46)]);
      // Lo paramétrico le abre al costado una fila de ranuras atrás, donde va la electrónica: por ahí sale el calor.
      const ranuras = id && M.ESTILOS[id].patas === COSTILLAS
        ? [0, 1, 2, 3, 4].map((n) => rect(7, H * (0.16 + 0.3 * Math.sin((Math.PI * (n + 0.5)) / 5)), D * 0.58 + n * 15, H * 0.14)) : [];
      return [
        parte("costado", c, [0, 0, 0], DE_LADO, [-50, 0, 0], { grueso: gc, huecos: ranuras }),
        parte("costado", c, [W - gc, 0, 0], DE_LADO, [50, 0, 0], { grueso: gc, huecos: ranuras }),
        parte("base", rect(a, D), [gc, 0, 0], null, [0, 0, -30]),
        parte("fondo", rect(a, alto - 2 * g), [gc, D, g], DE_PIE, [0, 50, 0]),
        parte("techo", rect(a, largo - D * B.frente), [gc, D * B.frente, H - g], null, [0, 0, 40]),
        parte("marquesina", rect(a, H * (1 - B.marquesina) - g), [gc, D * B.frente + g, H * B.marquesina], DE_PIE, [0, -40, 20]),
        parte("zocalo", rect(a, zp - 2 * g), [gc, g, g], DE_PIE, [0, -40, 0]),
        parte("marco", rect(a, lp), [gc, y0 + Math.sin(tp) * g, z0 - Math.cos(tp) * g], [grados(tp), 0, 0], [0, -50, 10],
          { huecos: [rect(a - 36, lp - 30, 18, 15)] }),
        parte("panel", rect(a, lc), [gc, Math.sin(tc) * g, zp - Math.cos(tc) * g], [grados(tc), 0, 0], [0, -40, 30],
          { huecos: [circulo(6, a * 0.24, lc / 2), ...botones.map(([u, v]) => circulo(8, u, v))] }),
        parte("palanca", circulo(3), enPanel(a * 0.24, lc / 2), [grados(tc), 0, 0], [0, -40, 60], { grueso: 26 }),
        parte("bola", circulo(9), enPanel(a * 0.24, lc / 2, 22), [grados(tc), 0, 0], [0, -40, 60], { grueso: 14 }),
        ...botones.map(([u, v]) => parte("boton", circulo(7), enPanel(u, v), [grados(tc), 0, 0], [0, -40, 60], { grueso: 4 })),
      ];
    },
    // Un arcade de pie. Cada costado es más largo que la superficie de corte de una máquina chica: va en dos partes, con su
    // cubrejunta por dentro, y así se ve antes de elegirlo. Lo demás es lo de un arcade: el panel, la pantalla echada atrás
    // y la marquesina.
    arcade(id) {
      const G = globalThis.TallaGeo, K = ARCADE;
      const W = 170, D = 170, H = 440, g = 12, gc = Math.round(g * peso(id)), a = W - 2 * gc, hj = H * K.junta, Hs = H - hj;
      // La parte de arriba: atrás recto, con la esquina del estilo, y adelante la marquesina, la pantalla y el panel.
      const c = lisa(id, D, Hs, { k: 1.8, esquinas: [0, 0, 1, 0] });
      const frente = [[D * K.frente, H], [D * K.frente, H * K.marquesina], [D * K.arriba[0], H * K.arriba[1]],
        [D * K.abajo[0], H * K.abajo[1]], [0, H * K.panel]];
      const arriba = [...c.slice(0, -2), ...frente.map(([x, y]) => ["L", x, y - hj]), ["Z"]], pts = G.leerContorno(arriba);
      const hasta = (f) => { let v = 0; for (let s = 0; s <= 1.0001; s += 0.01) if (G.dentro(f(s), pts)) v = s; return v; };
      const alto = hj + Hs * hasta((s) => [D - g / 2, Hs * s]), largo = D * hasta((s) => [D * s, Hs - g / 2]);
      const y0 = D * K.abajo[0], z0 = H * K.abajo[1], y1 = D * K.arriba[0], z1 = H * K.arriba[1], zp = H * K.panel;
      const tp = Math.atan2(z1 - z0, y1 - y0), lp = Math.hypot(y1 - y0, z1 - z0);      // la pantalla: su ángulo y su largo
      const tc = Math.atan2(z0 - zp, y0), lc = Math.hypot(y0, z0 - zp);                // el panel de control
      const enPanel = (u, v, sube) => [gc + u, v * Math.cos(tc) - (sube || 0) * Math.sin(tc), zp + v * Math.sin(tc) + (sube || 0) * Math.cos(tc)];
      const botones = [0, 1, 2].map((i) => [a * 0.5 + i * 22, lc * (i === 1 ? 0.62 : 0.42)]);
      // Lo paramétrico le abre al costado una fila de ranuras detrás de la pantalla: por ahí sale el calor.
      const ranuras = id && M.ESTILOS[id].patas === COSTILLAS
        ? [0, 1, 2, 3, 4].map((n) => rect(6, H * (0.08 + 0.1 * Math.sin((Math.PI * (n + 0.5)) / 5)), D * 0.5 + n * 13, H * 0.14)) : [];
      const m = g + 6, t = H * K.tapa;          // la cubrejunta: cuánto se mete desde cada canto y cuánto tapa a cada lado
      return [
        parte("costado-abajo", rect(D, hj), [0, 0, 0], DE_LADO, [-50, 0, -30], { grueso: gc }),
        parte("costado-abajo", rect(D, hj), [W - gc, 0, 0], DE_LADO, [50, 0, -30], { grueso: gc }),
        parte("costado-arriba", arriba, [0, 0, hj], DE_LADO, [-50, 0, 30], { grueso: gc, huecos: ranuras }),
        parte("costado-arriba", arriba, [W - gc, 0, hj], DE_LADO, [50, 0, 30], { grueso: gc, huecos: ranuras }),
        parte("cubrejunta", rect(D - 2 * m, 2 * t), [gc, m, hj - t], DE_LADO, [-20, 0, 0], { grueso: gc }),
        parte("cubrejunta", rect(D - 2 * m, 2 * t), [W - 2 * gc, m, hj - t], DE_LADO, [20, 0, 0], { grueso: gc }),
        parte("base", rect(a, D), [gc, 0, 0], null, [0, 0, -40]),
        parte("fondo", rect(a, alto - 2 * g), [gc, D, g], DE_PIE, [0, 50, 0]),
        parte("techo", rect(a, largo - D * K.frente), [gc, D * K.frente, H - g], null, [0, 0, 40]),
        parte("marquesina", rect(a, H * (1 - K.marquesina) - g), [gc, D * K.frente + g, H * K.marquesina], DE_PIE, [0, -40, 20]),
        parte("frente", rect(a, zp - 2 * g), [gc, g, g], DE_PIE, [0, -40, 0]),
        parte("marco", rect(a, lp), [gc, y0 + Math.sin(tp) * g, z0 - Math.cos(tp) * g], [grados(tp), 0, 0], [0, -50, 10],
          { huecos: [rect(a - 30, lp - 26, 15, 13)] }),
        parte("panel", rect(a, lc), [gc, Math.sin(tc) * g, zp - Math.cos(tc) * g], [grados(tc), 0, 0], [0, -40, 30],
          { huecos: [circulo(5, a * 0.22, lc / 2), ...botones.map(([u, v]) => circulo(7, u, v))] }),
        parte("palanca", circulo(3), enPanel(a * 0.22, lc / 2), [grados(tc), 0, 0], [0, -40, 60], { grueso: 24 }),
        parte("bola", circulo(8), enPanel(a * 0.22, lc / 2, 20), [grados(tc), 0, 0], [0, -40, 60], { grueso: 12 }),
        ...botones.map(([u, v]) => parte("boton", circulo(6), enPanel(u, v), [grados(tc), 0, 0], [0, -40, 60], { grueso: 4 })),
      ];
    },
    // Una caja baja con el panel arriba: la palanca a la izquierda y seis botones en dos filas.
    "control-arcade"(id) {
      const a = 300, b = 180, g = 12, h = Math.round(46 * peso(id));
      const c = lisa(id, a, b, { k: 1.8 }), { l, r, q } = adentro(c, a, b), largo = a - l - r;
      const z = g + h, x0 = l + g + 34;                                    // la cara de abajo del panel, y dónde va la palanca
      const botones = [0, 1, 2].flatMap((i) => [22, -22].map((dy) => [x0 + 58 + i * 36, b / 2 + dy - (i ? 0 : 10)]));
      // Lo paramétrico le abre al frente una fila de ranuras: por ahí se ve y respira lo de adentro.
      const n = Math.floor((largo - 30) / 16);
      const ranuras = id && M.ESTILOS[id].patas === COSTILLAS
        ? Array.from({ length: n }, (_, i) => {
          const alto = (h - 12) * (0.35 + 0.65 * Math.sin((Math.PI * (i + 0.5)) / n));
          return rect(6, alto, (largo - n * 16 + 10) / 2 + i * 16, (h - alto) / 2);
        }) : [];
      return [
        parte("base", c, [0, 0, 0], null, [0, 0, -30]),
        parte("frente", rect(largo, h), [l, q + g, g], DE_PIE, [0, -40, 0], { huecos: ranuras }),
        parte("frente", rect(largo, h), [l, b - q, g], DE_PIE, [0, 40, 0], { huecos: ranuras }),
        parte("lado", rect(b - 2 * q - 2 * g, h), [l, q + g, g], DE_LADO, [-40, 0, 0]),
        parte("lado", rect(b - 2 * q - 2 * g, h), [a - r - g, q + g, g], DE_LADO, [40, 0, 0]),
        parte("panel", c, [0, 0, z], null, [0, 0, 30], { huecos: [circulo(8, x0, b / 2), ...botones.map(([x, y]) => circulo(13, x, y))] }),
        parte("palanca", circulo(4), [x0, b / 2, z + g], null, [0, 0, 60], { grueso: 32 }),
        parte("bola", circulo(13), [x0, b / 2, z + g + 28], null, [0, 0, 60], { grueso: 20 }),
        ...botones.map(([x, y]) => parte("boton", circulo(11), [x, y, z + g], null, [0, 0, 60], { grueso: 5 })),
      ];
    },
    // Una plataforma baja con su cubierta marcada en nueve paneles: cuatro llevan su flecha. Se pisa y se salta: el peso
    // del estilo va al alto. Los paneles van marcados con ranuras en una sola cubierta, y no como nueve piezas sueltas:
    // el dibujo en líneas ordena los cuerpos por el centro de su caja, y una pieza chica sobre una grande se pierde atrás.
    "base-de-baile"(id) {
      const L = 270, alto = Math.round(14 * peso(id)), ancho = 4, junta = 7;
      // La forma la manda la rejilla de paneles: la esquina del estilo va chica (`cubre`), y la rejilla llena la base.
      const c = lisa(id, L, L, { k: 1.8, cubre: 30 }), q = adentro(c, L, L).todo, p = (L - 2 * q) / 3;
      const redonda = ESQUINA[id] === "medio" || ESQUINA[id] === "blanda";       // sin puntas: la flecha es un círculo
      const flecha = (i, j, gira) => (redonda ? circulo(p * 0.26, q + (i + 0.5) * p, q + (j + 0.5) * p)
        : [[0.5, 0.84], [0.18, 0.5], [0.4, 0.5], [0.4, 0.16], [0.6, 0.16], [0.6, 0.5], [0.82, 0.5]].map(([x, y], n) => {
          let u = x - 0.5, v = y - 0.5;
          for (let k = 0; k < gira; k++) [u, v] = [-v, u];
          return [n ? "L" : "M", q + (i + 0.5 + u) * p, q + (j + 0.5 + v) * p];
        }).concat([["Z"]]));
      const FLECHAS = { "1,2": 0, "0,1": 1, "1,0": 2, "2,1": 3 };                 // arriba, izquierda, abajo y derecha
      const costillas = id && M.ESTILOS[id].patas === COSTILLAS;
      const huecos = [];
      // Las líneas entre paneles: cada una en tres tramos, sin llegar a los cruces, para que la cubierta siga entera.
      for (const k of [1, 2]) for (let t = 0; t < 3; t++) {
        huecos.push(rect(ancho, p - 2 * junta, q + k * p - ancho / 2, q + t * p + junta));
        huecos.push(rect(p - 2 * junta, ancho, q + t * p + junta, q + k * p - ancho / 2));
      }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const gira = FLECHAS[i + "," + j];
        if (gira != null) huecos.push(flecha(i, j, gira));
        // Lo paramétrico ranura los paneles que no son flecha: tres ranuras, la del medio más larga.
        else if (costillas) [0.45, 0.7, 0.45].forEach((k, n) => huecos.push(rect(5, p * k, q + (i + 0.3 + 0.2 * n) * p - 2.5, q + (j + (1 - k) / 2) * p)));
      }
      return [
        parte("base", c, [0, 0, 0], null, [0, 0, -30], { grueso: alto }),
        parte("cubierta", c, [0, 0, alto], null, [0, 0, 30], { grueso: 6, huecos }),
      ];
    },
    // Una cancha entre cuatro paredes, con las barras que la cruzan, cada una con su mango y sus dos jugadores. El estilo
    // va en las esquinas de arriba de las paredes largas, y su peso en el alto. La cancha va en cuatro tramos, uno bajo
    // cada barra: el dibujo en líneas ordena los cuerpos por el centro de su caja, y una cancha entera tapa las barras
    // de atrás.
    "taca-taca"(id) {
      const G = globalThis.TallaGeo;
      const a = 330, b = 190, g = 12, h = Math.round(50 * peso(id)), fondo = b - 2 * g, tramo = (a - 2 * g) / 4;
      const pared = lisa(id, a, h, { k: 1.2, esquinas: [0, 0, 1, 1] }), pts = G.leerContorno(pared);
      // El arco llega hasta donde llega la pared larga en su punta, con la esquina que le puso el estilo.
      let ha = h;
      while (ha > g + 24 && !G.dentro([g / 2, ha - 1], pts)) ha -= 1;
      const zb = Math.round(h * 0.66), xs = [0, 1, 2, 3].map((i) => g + tramo * (i + 0.5));
      const costillas = id && M.ESTILOS[id].patas === COSTILLAS, sube = costillas ? 14 : 0;   // lo paramétrico la levanta sobre costillas
      const agujeros = xs.map((x) => circulo(4.5, x, zb)), meta = [rect(36, Math.min(18, ha - g - 8), (fondo - 36) / 2, g + 2)];
      const cuelga = Math.min(24, zb - g - 2);                                              // cuánto baja un jugador desde su barra
      const partes = [
        parte("pared", pared, [0, g, sube], DE_PIE, [0, -40, 0], { huecos: agujeros }),
        parte("pared", pared, [0, b, sube], DE_PIE, [0, 40, 0], { huecos: agujeros }),
        parte("arco", rect(fondo, ha), [0, g, sube], DE_LADO, [-40, 0, 0], { huecos: meta }),
        parte("arco", rect(fondo, ha), [a - g, g, sube], DE_LADO, [40, 0, 0], { huecos: meta }),
        ...xs.map((x) => parte("cancha", rect(tramo, fondo), [x - tramo / 2, g, sube], null, [0, 0, -30])),
      ];
      xs.forEach((x, i) => {
        const z = sube + zb, atras = i % 2;
        partes.push(parte("barra", circulo(3.5), [x, b + 24, z], DE_PIE, [0, 0, 50], { grueso: b + 48 }));
        partes.push(parte("mango", circulo(8), [x, atras ? b + 46 : -24, z], DE_PIE, [0, atras ? 30 : -30, 50], { grueso: 22 }));
        for (const k of [1, 2]) {
          partes.push(parte("jugador", rect(12, cuelga + 6, -6, -cuelga), [x - 3, g + (fondo * (k + (atras ? 0.25 : -0.25))) / 3, z], DE_LADO,
            [0, 0, 50], { grueso: 6 }));
        }
      });
      for (let n = 0; costillas && n < 5; n++) {
        partes.push(parte("costilla", rect(b, sube), [((a - g) * n) / 4, 0, 0], DE_LADO, [0, 0, -50]));
      }
      return partes;
    },
    // Un taca taca de pie. Cada pared larga va en dos partes, con su cubrejunta por fuera (adentro está la cancha), y la
    // cancha es un solo tablero comprado: una junta ahí desvía la pelota. La cubrejunta lleva copiados los agujeros de las
    // barras que cruzan por ella.
    "taca-taca-grande"(id) {
      const G = globalThis.TallaGeo;
      const a = 320, b = 170, g = 12, h = Math.round(44 * peso(id)), alto = 150, fondo = b - 2 * g, n = 6, tramo = (a - 2 * g) / n;
      const mitad = a / 2, tapa = 34, m = 6;
      // La esquina del estilo va solo en la punta de afuera de cada mitad: el canto de la junta queda recto.
      const izq = lisa(id, mitad, h, { k: 1.2, esquinas: [0, 0, 0, 1] }), der = lisa(id, mitad, h, { k: 1.2, esquinas: [0, 0, 1, 0] });
      const pts = G.leerContorno(izq);
      let ha = h;
      while (ha > g + 20 && !G.dentro([g / 2, ha - 1], pts)) ha -= 1;
      const zb = Math.round(h * 0.66), xs = Array.from({ length: n }, (_, i) => g + tramo * (i + 0.5));
      const costillas = id && M.ESTILOS[id].patas === COSTILLAS;
      const hoyos = (desde, hasta) => xs.filter((x) => x > desde && x < hasta).map((x) => circulo(4.5, x - desde, zb));
      const enTapa = xs.filter((x) => x > mitad - tapa + 8 && x < mitad + tapa - 8).map((x) => circulo(4.5, x - (mitad - tapa), zb - m));
      const meta = [rect(34, Math.min(16, ha - g - 8), (fondo - 34) / 2, g + 2)];
      const cuelga = Math.min(22, zb - g - 2);                                              // cuánto baja un jugador desde su barra
      const partes = [];
      for (const [y, fuera, sale] of [[g, 0, -40], [b, b + g, 40]]) {
        partes.push(parte("pared-izquierda", izq, [0, y, alto], DE_PIE, [-30, sale, 0], { huecos: hoyos(0, mitad) }));
        partes.push(parte("pared-derecha", der, [mitad, y, alto], DE_PIE, [30, sale, 0], { huecos: hoyos(mitad, a) }));
        partes.push(parte("cubrejunta", rect(2 * tapa, h - 2 * m), [mitad - tapa, fuera, alto + m], DE_PIE, [0, sale * 2, 0], { huecos: enTapa }));
      }
      partes.push(parte("arco", rect(fondo, ha), [0, g, alto], DE_LADO, [-40, 0, 0], { huecos: meta }));
      partes.push(parte("arco", rect(fondo, ha), [a - g, g, alto], DE_LADO, [40, 0, 0], { huecos: meta }));
      partes.push(parte("cancha", rect(a - 2 * g, fondo), [g, g, alto], null, [0, 0, -30], { grueso: 5 }));
      xs.forEach((x, i) => {
        const z = alto + zb, atras = i % 2;
        partes.push(parte("barra", circulo(3.5), [x, b + 26, z], DE_PIE, [0, 0, 50], { grueso: b + 52 }));
        partes.push(parte("mango", circulo(8), [x, atras ? b + 48 : -26, z], DE_PIE, [0, atras ? 30 : -30, 50], { grueso: 22 }));
        for (const k of [1, 2]) {
          partes.push(parte("jugador", rect(12, cuelga + 6, -6, -cuelga), [x - 3, g + (fondo * (k + (atras ? 0.25 : -0.25))) / 3, z], DE_LADO,
            [0, 0, 50], { grueso: 6 }));
        }
      });
      for (const x of [0, a - g]) {
        for (const y of [0, b - 26]) partes.push(parte("pata", rect(26, alto), [x, y, 0], DE_LADO, [0, 0, -40]));
        partes.push(parte("faja", rect(b - 52, 20), [x, 26, alto - 20], DE_LADO, [0, 0, -40]));
      }
      // Lo paramétrico sostiene la cancha con tres costillas a la vista.
      for (let k = 0; costillas && k < 3; k++) {
        partes.push(parte("costilla", rect(fondo, 12), [g + ((a - 3 * g) * k) / 2, g, alto - 12], DE_LADO, [0, 0, -50]));
      }
      return partes;
    },
    // Un tablero de dos capas: la de arriba lleva las casillas caladas, una por medio, y deja ver la de abajo. Encima, tres
    // fichas. En lo paramétrico las casillas cambian de tamaño, y en los estilos sin puntas son redondas.
    "tablero-de-juego"(id) {
      const L = 240, g = 12, capa = 4, n = 6;
      // Como en la base de baile, la forma la mandan las casillas: la esquina del estilo va chica.
      const c = lisa(id, L, L, { k: 1.8, cubre: 30 }), q = adentro(c, L, L).todo, lado = (L - 2 * q) / n;
      const costillas = id && M.ESTILOS[id].patas === COSTILLAS;
      const redonda = ESQUINA[id] === "medio" || ESQUINA[id] === "blanda";       // sin puntas: la casilla es un círculo
      const centro = (i) => q + lado * (i + 0.5);
      const casillas = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        if ((i + j) % 2) continue;
        const d = lado * (costillas ? 0.4 + 0.5 * Math.sin((Math.PI * (i + j + 1)) / (2 * n)) : 0.84);
        casillas.push(redonda ? circulo(d / 2, centro(i), centro(j)) : rect(d, d, centro(i) - d / 2, centro(j) - d / 2));
      }
      return [
        parte("tablero", c, [0, 0, 0], null, [0, 0, -30]),
        parte("casillas", c, [0, 0, g], null, [0, 0, 30], { grueso: capa, huecos: casillas }),
        ...[[1, 0], [2, 3], [4, 5]].map(([i, j]) => parte("ficha", circulo(lado * 0.32), [centro(i), centro(j), g + capa], null,
          [0, 0, 60], { grueso: 7 })),
      ];
    },
  };
  for (const t of Object.keys(JUEGOS)) {
    PLANOS[t] = (id, m) => JUEGOS[t](id).forEach((p) => m.pon(p.id, p.contorno, p.pos, p.rot, p.explota, { grueso: p.grueso, huecos: p.huecos }));
    IDEAS[t] = () => JUEGOS[t](null).map((p) => forma(p.contorno, p.grueso || 12, p.pos, p.rot, p.huecos));
  }

  /**
   * La pantalla de una lámpara según el estilo: un anillo redondo, un cajón con sus esquinas o gradas. `d` es el ancho, `h`
   * el alto y `sube` dice si las gradas se achican hacia arriba (de mesa) o hacia abajo (colgante).
   */
  function pantalla(id, m, d, h, z, sube) {
    if (M.ESTILOS[id].patas === COSTILLAS) return deAros(m, d, h, z);
    // Bauhaus hace la pantalla en media esfera: tres aros que se achican como un círculo, no en escalones parejos.
    const esfera = ESQUINA[id] === "medio";
    const pared = 7 * PESO[id], gradas = ESQUINA[id] === "escalon" || esfera ? 3 : 1, alto = h / gradas;
    const anillo = (l) => (esRedondo(id) ? circulo(l / 2) : mover(placa(id, l, l, { k: 1.4 }), -l / 2, -l / 2));
    for (let n = 0; n < gradas; n++) {
      const l = esfera ? d * Math.sqrt(1 - (n / gradas) ** 2) : d - n * d * 0.24;
      m.pon("pantalla" + n, anillo(l), [0, 0, z + (sube ? n : gradas - 1 - n) * alto], null, [0, 0, (sube ? 1 : -1) * (30 + n * 20)],
        { huecos: [anillo(l - 2 * pared)], grueso: alto });
    }
    return anillo;
  }
  /**
   * La pantalla paramétrica: aros separados, cada uno de un diámetro, calzados en cuatro aletas. Por dentro la aleta es
   * recta; por fuera sigue los aros y tiene una muesca donde entra cada uno. El perfil lo dibujan los aros.
   */
  function deAros(m, d, h, z) {
    const aros = 4, ga = 6, gf = 6, nucleo = 16, banda = 12;
    const radio = (j) => (d / 2) * (0.66 + 0.34 * Math.sin((Math.PI * (j + 0.5)) / aros));
    const sube = (j) => (j * (h - ga)) / (aros - 1);
    const aleta = [["M", nucleo, 0]];
    for (let j = 0; j < aros; j++) {
      const R = radio(j), r = R - banda;
      if (j) aleta.push(["L", R, sube(j)]);
      aleta.push(["L", r, sube(j)], ["L", r, sube(j) + ga]);
      if (j < aros - 1) aleta.push(["L", R, sube(j) + ga]);
      m.pon("aro" + j, circulo(R), [0, 0, z + sube(j)], null, [0, 0, (j - (aros - 1) / 2) * 30], { huecos: [circulo(r)], grueso: ga });
    }
    aleta.push(["L", nucleo, h], ["Z"]);
    // Cuatro aletas en cruz: la misma pieza, girada de a un cuarto de vuelta.
    [[0, gf / 2, 0], [-gf / 2, 0, 90], [0, -gf / 2, 180], [gf / 2, 0, 270]].forEach(([x, y, giro], n) =>
      m.pon("aleta", n ? null : aleta, [x, y, z], [90, 0, giro], [0, 0, 0], { grueso: gf }));
    return (l) => circulo(l / 2);
  }
  const LUCES = {
    lampara(id, m) {
      const base = 22 * PESO[id];
      m.pon("base", mover(cara(id, 170, 170, true), -85, -85), [0, 0, 0], null, [0, 0, -30], { grueso: base });
      m.pon("tallo", esBlando(id) ? circulo(11) : rect(22, 22, -11, -11), [0, 0, base], null, [0, 0, 0], { grueso: 250 });
      pantalla(id, m, 230, 150, base + 170, true);
    },
    "lampara-pie"(id, m) {
      const base = 20 * PESO[id];
      m.pon("base", mover(cara(id, 190, 190, true), -95, -95), [0, 0, 0], null, [0, 0, -30], { grueso: base });
      m.pon("tallo", esBlando(id) ? circulo(8) : rect(16, 16, -8, -8), [0, 0, base], null, [0, 0, 0], { grueso: 350 });
      pantalla(id, m, 170, 110, base + 290, true);
    },
    // Un aplique va en la pared: la placa contra ella y la pantalla que sale hacia adelante. La pared queda en y = 77.
    aplique(id, m) {
      m.suelto(pared(-150, 77, 300, 400));
      m.pon("placa", mover(placa(id, 130, 210, { k: 1.4 }), -65, 0), [0, 77, 90], DE_PIE, [0, 40, 0]);
      pantalla(id, m, 130, 110, 140, true);
    },
    "lampara-techo"(id, m) {
      const anillo = pantalla(id, m, 300, 130, 60, false);
      m.pon("tapa", anillo(300), [0, 0, 190], null, [0, 0, 30], { grueso: 6 });
      m.pon("cable", circulo(3.5), [0, 0, 196], null, [0, 0, 50], { grueso: 230, material: "acero" });
      m.pon("floron", mover(cara(id, 110, 110, true), -55, -55), [0, 0, 426], null, [0, 0, 70], { grueso: 16 });
    },
  };

  /** De qué familia es un tipo de objeto: de ahí sale cómo se le aplica un estilo. */
  M.familia = (tipo) => (SOBRE_COSTADOS[tipo] ? (SOBRE_COSTADOS[tipo].cajon ? "caja" : "mueble")
    : tipo === "repisa" ? "pared" : LUCES[tipo] ? "luz" : PLANOS[tipo] ? "plano" : "");

  /**
   * Lo que un estilo le hace a CUALQUIER objeto, en dos claves que la interfaz dice en frases: la forma de sus esquinas
   * («curvas», «rectas», «vivas», «chaflan», «escalon») y cuánto pesa a la vista («liviano», «medio», «macizo»). Sale de
   * lo mismo con que se dibuja la muestra: lo que se lee es lo que se ve.
   */
  M.rasgos = function (id) {
    const e = M.ESTILOS[id];
    if (!e) return null;
    return { forma: FORMA[id] || ESQUINA[id] || (esRedondo(id) ? "curvas" : radioDe(e) < 2 ? "vivas" : "rectas"),
      peso: PESO[id] <= 0.85 ? "liviano" : PESO[id] >= 1.5 ? "macizo" : "medio" };
  };

  /** Los tipos cuya muestra trae la pared de donde cuelgan: sin ella, una repisa se lee como un banco. */
  M.conPared = (tipo) => tipo === "repisa" || tipo === "aplique";

  /**
   * El grueso que conviene para un tipo de objeto, en un material y con un estilo: uno de los gruesos en que viene ese
   * material, dentro de lo que pide la ficha del tipo. Lo que recibe peso no parte del más delgado; lo que cuelga, sí.
   * Un estilo liviano tira hacia lo delgado y uno macizo hacia lo grueso. Si ningún grueso del material cae en el rango, va
   * el más cercano. Es criterio de taller, no un cálculo: si aguanta lo revisa ui/motor/resiste.js con el diseño hecho.
   */
  M.gruesoPara = function (tipo, estilo, material) {
    const p = M.PERFILES[tipo], gs = M.GRUESOS[material] || [];
    if (!p || !gs.length) return null;
    const [a, b] = p.grueso;
    let caben = gs.filter((g) => g >= a && g <= b);
    if (!caben.length) {
      const lejos = (g) => (g < a ? a - g : g - b);
      caben = [gs.reduce((m, g) => (lejos(g) < lejos(m) ? g : m), gs[0])];
    }
    const n = caben.length - 1, peso = PESO[estilo] || 1;
    const carga = !!(globalThis.TallaResiste && globalThis.TallaResiste.CARGAS[tipo]);
    const liviano = peso <= 0.85, macizo = peso >= 1.5;
    const i = carga ? (macizo ? n : liviano ? Math.floor(n / 2) : Math.ceil(n / 2))
      : p.cuelga ? (macizo ? Math.min(1, n) : 0)
        : macizo ? n : liviano ? 0 : Math.floor(n / 2);
    return caben[i];
  };

  /**
   * El material y el grueso que Talla sugiere para un tipo de objeto con un estilo. Primero manda para qué es (la ficha del
   * tipo) y después cómo se ve (el estilo): una lámpara de techo va en algo liviano aunque el estilo sea de madera gruesa.
   * `materiales` son los que sirven al tipo Y van con el estilo, en el orden del tipo; si no hay ninguno en común, son los del
   * tipo y `calza` es false. `otros` son los demás del tipo: también sirven, pero no son los del estilo.
   * @returns {{material: string, grueso: number, materiales: string[], otros: string[], calza: boolean|null, rango: number[]}|null}
   */
  M.sugiere = function (tipo, estilo) {
    const p = M.PERFILES[tipo], e = M.ESTILOS[estilo];
    if (!p) return null;
    const comunes = e ? p.materiales.filter((m) => e.materiales.includes(m)) : [];
    const materiales = comunes.length ? comunes : p.materiales.slice();
    return { material: materiales[0], grueso: M.gruesoPara(tipo, estilo, materiales[0]), materiales,
      otros: p.materiales.filter((m) => !materiales.includes(m)), calza: e ? comunes.length > 0 : null, rango: p.grueso.slice() };
  };

  /**
   * Lo que hay que saber de un material y un grueso para ESTE tipo de objeto. Son avisos, no bloqueos: el gusto es de la
   * persona. Cada uno es una clave que la interfaz dice en palabras.
   *   intemperie  MDF en algo que vive afuera        material  no es de los usuales para el tipo
   *   delgado     menos grueso que lo usual           pesa      más grueso que lo usual en algo que cuelga
   *   grueso      más grueso que lo usual
   */
  M.avisos = function (tipo, material, grueso) {
    const p = M.PERFILES[tipo];
    if (!p) return [];
    const e = [];
    if (p.intemperie && material === "mdf") e.push("intemperie");
    else if (!p.materiales.includes(material)) e.push("material");
    if (grueso < p.grueso[0]) e.push("delgado");
    else if (grueso > p.grueso[1]) e.push(p.cuelga ? "pesa" : "grueso");
    return e;
  };

  /**
   * La muestra de un estilo, hecha sobre el tipo de objeto que se eligió: una repisa de estilo industrial es una repisa, no
   * la mesa de siempre. Sin tipo (o con uno que no se conoce) es una mesa chica.
   * @param {string} id      el estilo
   * @param {string} [tipo]  el tipo de objeto elegido
   * @param {{material?: string}} [opc]  el material elegido; si falta, el primero en que va bien el estilo
   */
  M.estilo = function (id, tipo, opc) {
    const e = M.ESTILOS[id];
    if (!e) return null;
    const material = (opc && opc.material) || e.materiales[0];
    if (tipo === "repisa") return dePared(id, material);
    const hace = PLANOS[tipo] || LUCES[tipo];
    if (hace) {
      const m = armador(material, 12);
      hace(id, m);
      const r = m.listo();
      if (e.patas === COSTILLAS && PLANOS[tipo] && tipo !== "espejo" && !JUEGOS[tipo]) ranurar(r);
      return r;
    }
    return sobreCostados(id, SOBRE_COSTADOS[tipo] || SOBRE_COSTADOS.mesa, material);
  };

  globalThis.TallaMuestras = M;
  if (typeof module !== "undefined" && module.exports) module.exports = M;
})();
