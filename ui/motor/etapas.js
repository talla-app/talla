/**
 * etapas — un diseño nuevo, pedido a la IA por etapas chicas. Sin librerías.
 *
 * Pedir la receta entera de una vez obligaba a la IA a pensarlo todo junto, y demoraba de 5 a 14 minutos (medido el
 * 8-dic-2026). Si algo fallaba, no se sabía dónde. Ahora va en cuatro etapas, cada una un pedido aparte (bin/receta_etapas.py):
 *
 *   1. idea     qué piezas, el rectángulo de cada una y dónde va. Llega como un boceto: una receta de rectángulos.
 *   2. formas   la silueta de cada pieza dentro de su rectángulo, sus aberturas y sus adornos. Sin encajes.
 *   3. encajes  espigas, cajas y ranuras. Los pone la app (ui/motor/encajes.js) y, si no puede, la IA.
 *   4. armado   los pasos en palabras.
 *
 * Después de cada etapa, la interfaz revisa la receta con los motores de siempre (¿se arma?, ¿aguanta?, ¿se puede cortar?).
 * Aquí se decide de qué etapa es cada problema, por su lección (ui/motor/lecciones.js): una pieza que no cabe es de la idea,
 * un hueco pegado al borde es de las formas, una caja sin espiga es de los encajes. Un problema de la etapa de ahora la
 * repite; uno de una etapa anterior vuelve a esa etapa, y lo de después se hace de nuevo. Lo que todavía no se hizo (los
 * encajes, mientras se dibujan las formas) no se cobra.
 *
 * Expone globalThis.TallaEtapas. En Node: geometria.js y lecciones.js primero.
 */
(function () {
  "use strict";
  const G = () => globalThis.TallaGeo;
  const L = () => globalThis.TallaLecciones;
  const Et = {};

  //: Las etapas, en orden. `nombre` y `hace` se traducen en ui/idiomas/en.json. Los ids son los de bin/receta_etapas.py
  //: (ETAPAS): pruebas/test_app.py revisa que sean los mismos.
  Et.ETAPAS = [
    { id: "idea", nombre: "La idea", hace: "Qué piezas lleva, cuánto mide cada una y dónde va." },
    { id: "formas", nombre: "Las formas", hace: "La silueta de cada pieza, sus aberturas y sus adornos." },
    { id: "encajes", nombre: "Los encajes", hace: "Espigas, cajas y ranuras, para que se arme." },
    { id: "armado", nombre: "El armado", hace: "Los pasos para armarlo." },
  ];
  Et.IDS = Et.ETAPAS.map((e) => e.id);
  //: Las lecciones de cada etapa: de qué etapa es un problema. Las mismas de bin/receta_etapas.py (LECCIONES_DE), que con
  //: ellas elige qué reglas le recuerda a la IA en cada pedido. Una lección puede ser de dos etapas («esquina»: un rincón
  //: de la silueta o de un encaje); entonces es de la etapa de ahora, si es una de las suyas.
  Et.LECCIONES_DE = {
    idea: ["pieza-grande", "mismo-lugar", "no-aguanta", "se-vuelca", "en-el-aire", "no-alcanza"],
    formas: ["contorno-malo", "hueco-borde", "huecos-se-pisan", "esquina", "fresa-no-entra", "adorno", "puentes", "no-se-parte"],
    encajes: ["caja-sin-espiga", "corte-en-macizo", "extra-no-pasa", "esquina", "fresa", "hondo", "operacion-rara", "empalme"],
    armado: ["armado"],
  };
  //: Cuánto se puede salir una forma de su rectángulo, en mm. La etapa 2 dibuja dentro del rectángulo que decidió la 1: si
  //: se sale, el ensamble ya no calza con lo que se ve.
  Et.HOLGURA_FORMA = 1;
  //: Cuántas veces vuelve sola una etapa a la IA con lo que le falta, y cuántas veces se vuelve sola a una etapa anterior en
  //: un diseño. Después decide la persona: cada vuelta son minutos.
  Et.REPITE = 1;
  Et.VUELVE = 1;

  /** El número (0 a 3) de una etapa por su id, o -1. */
  Et.indice = (id) => Et.IDS.indexOf(id);

  /**
   * ¿De qué etapa es este problema? Devuelve su índice. `ahora` es el índice de la etapa que acaba de llegar.
   * Sin lección (una falla del motor, algo que solo informa) es de la etapa de ahora: es lo que se acaba de cambiar.
   */
  Et.etapaDe = function (p, ahora) {
    const l = L() ? L().de(p) : "";
    const de = Et.IDS.map((id, i) => (Et.LECCIONES_DE[id].includes(l) ? i : -1)).filter((i) => i >= 0);
    if (!l || !de.length || de.includes(ahora)) return ahora;
    return Math.min(...de);
  };

  /** Un problema como clave: su frase y sus valores. Sirve para saber si ya se conocía. */
  Et.clave = (p) => String(p && p.frase) + "|" + JSON.stringify((p && p.valores) || {});

  /**
   * Los problemas de una etapa recién llegada, repartidos: {ahora: los de esta etapa, antes: {indice, problemas} de la etapa
   * anterior más temprana que tiene alguno (o null), luego: los de etapas que todavía no se hacen (no se cobran),
   * conocidos: los que la persona ya vio y decidió seguir igual (sus claves en `conocidos`)}.
   */
  Et.repartir = function (problemas, ahora, conocidos) {
    const r = { ahora: [], antes: null, luego: [], conocidos: [] };
    const sabidos = new Set(conocidos || []);
    const previos = new Map();
    for (const p of problemas || []) {
      if (sabidos.has(Et.clave(p))) { r.conocidos.push(p); continue; }
      const i = Et.etapaDe(p, ahora);
      if (i === ahora) r.ahora.push(p);
      else if (i > ahora) r.luego.push(p);
      else previos.set(i, [...(previos.get(i) || []), p]);
    }
    if (previos.size) {
      const i = Math.min(...previos.keys());
      r.antes = { indice: i, problemas: previos.get(i) };
    }
    return r;
  };

  /** El rectángulo de cada pieza en el boceto de la etapa 1: {id: [ancho, alto]}. */
  Et.rectangulos = function (receta) {
    const out = {};
    for (const p of (receta && receta.piezas) || []) {
      try {
        const c = G().caja(G().leerContorno(p.contorno));
        out[p.id] = [c.x + c.ancho, c.y + c.alto];
      } catch { /* una pieza que no se lee la revisa armable.js */ }
    }
    return out;
  };

  /**
   * Las formas que se conservan cuando la idea se corrige y las formas se hacen de nuevo (la mirada, en ui/app/mirada.js).
   * Dibujar de nuevo una pieza que estaba bien demora, y a veces la cambia: medido el 12-dic-2026, el aro de una lámpara
   * perdió sus esquinas redondeadas porque la corrección movió otras piezas.
   *
   * `nueva`: el boceto de la idea corregida. `antes`: el diseño con las formas que ya tenía. `ideaNueva` e `ideaAntes`: lo
   * que respondió la IA en la idea, después y antes ({piezas: [{id, cantidad, ancho, alto, forma, material}]}).
   * Una pieza conserva su forma solo si en la idea sigue siendo la misma: su id, su rectángulo, la frase de su forma, su
   * cantidad, su material y el giro de cada una de sus copias. Que se mueva no cambia su forma; que gire, sí puede (qué
   * canto queda abajo). Con otro material u otro grueso en el diseño, no se conserva ninguna. El tamaño de la plancha no
   * cuenta: no cambia ninguna forma, y la IA lo puede escribir distinto en dos respuestas (medido el 13-dic-2026).
   * `tocadas`: las piezas que hay que corregir por lo que se vio en el dibujo. Si siguen siendo la misma, van con su
   * forma de antes, para corregirla sobre ella, y no cuentan como conservadas.
   *
   * Devuelve {receta, conservadas: [id], porCorregir: [id], faltan: [{id, ancho, alto}]}. `receta` es `nueva` con la
   * forma de antes en las que siguen igual; las que faltan quedan como su rectángulo. No cambia ninguna de las recetas.
   */
  Et.conservar = function (nueva, ideaNueva, antes, ideaAntes, tocadas) {
    const lista = (x) => (x && Array.isArray(x.piezas) ? x.piezas.filter((p) => p && typeof p.id === "string") : []);
    const porId = (ps) => new Map(ps.map((p) => [p.id, p]));
    const igual = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
    const frase = (t) => (typeof t === "string" ? t.replace(/\s+/g, " ").trim() : "");
    const giros = (r, id) => ((r && Array.isArray(r.ensamble) ? r.ensamble : []).filter((e) => e && e.pieza === id)
      .sort((a, b) => (a.copia || 0) - (b.copia || 0)).map((e) => e.rot || [0, 0, 0]));
    const deAntes = porId(lista(antes)), iA = porId(lista(ideaAntes)), iN = porId(lista(ideaNueva));
    const toca = new Set(Array.isArray(tocadas) ? tocadas : []);
    const rects = Et.rectangulos(nueva);
    // De qué es y de qué grueso: de ahí salen las operaciones de cada pieza. Se compara eso, sin el tamaño de la plancha
    // y sin depender del orden en que vengan escritos los campos.
    const deQue = (m) => (m && typeof m === "object" ? [m.tipo === undefined ? null : m.tipo, m.grueso === undefined ? null : m.grueso] : null);
    const todos = (ms) => (ms && typeof ms === "object" ? Object.keys(ms).sort().map((k) => [k, deQue(ms[k])]) : null);
    const mismoMaterial = !!nueva && !!antes && igual(deQue(nueva.material), deQue(antes.material))
      && igual(todos(nueva.materiales), todos(antes.materiales));
    const out = { receta: nueva, conservadas: [], porCorregir: [], faltan: [] };
    if (!nueva || !Array.isArray(nueva.piezas)) return out;
    const piezas = nueva.piezas.map((p) => {
      const q = p && deAntes.get(p.id), a = p && iA.get(p.id), b = p && iN.get(p.id);
      const g = p ? giros(nueva, p.id) : [];
      const misma = mismoMaterial && q && a && b && a.ancho === b.ancho && a.alto === b.alto && frase(a.forma) !== ""
        && frase(a.forma) === frase(b.forma) && a.cantidad === b.cantidad && igual(a.material, b.material)
        && igual(q.material, p.material) && igual(q.grueso, p.grueso) && g.length > 0 && igual(giros(antes, p.id), g);
      if (!misma) {
        const r = (p && rects[p.id]) || [0, 0];
        if (p && typeof p.id === "string") out.faltan.push({ id: p.id, ancho: Math.round(r[0]), alto: Math.round(r[1]) });
        return p;
      }
      (toca.has(p.id) ? out.porCorregir : out.conservadas).push(p.id);
      return { ...JSON.parse(JSON.stringify(q)), cantidad: p.cantidad };
    });
    out.receta = { ...nueva, piezas };
    return out;
  };

  /**
   * Las formas que se salen de su rectángulo (etapa 2). {frase, valores} como los motores: la frase en español es su clave
   * de traducción. Mide la forma ya dibujada (con sus curvas), no los números de los comandos.
   */
  Et.fueraDelRectangulo = function (receta, rects) {
    const e = [], h = Et.HOLGURA_FORMA;
    for (const p of (receta && receta.piezas) || []) {
      const r = rects && rects[p.id];
      if (!r) continue;
      let c;
      try { c = G().caja(G().leerContorno(p.contorno)); } catch { continue; }
      if (c.x < -h || c.y < -h || c.x + c.ancho > r[0] + h || c.y + c.alto > r[1] + h) {
        e.push({ frase: "{pieza}: su forma se sale de su rectángulo de {ancho} × {alto} mm", gravedad: "bloquea",
          valores: { pieza: p.id, ancho: Math.round(r[0]), alto: Math.round(r[1]) } });
      }
    }
    return e;
  };

  /**
   * Los apoyos que la forma de la etapa 2 dejó sin lugar para una espiga (etapa 2). En el boceto de la idea, todo
   * rectángulos, Talla podía poner las espigas de ese apoyo; con la forma nueva ya no, porque el canto que toca a la otra
   * pieza dejó de ir recto (un arco calado del lado que se apoya, por ejemplo). El pedido de las formas ya lo pide; si no
   * se cumple, los encajes van enteros a la IA, que demora minutos (medido: 304 s y 415 s en un banco). Se le cobra a las
   * formas, con el lado exacto. Solo cuando Talla habría puesto los encajes del boceto y con la forma ya no puede: si en
   * el boceto ya no podía (dos piezas que se cruzan en ángulo, o dos veces, o dos espigas que llegan a una caja sin
   * calzar), los pone la IA de todas maneras, y repetir las formas no ahorra nada. Lo mismo si la forma nueva deja dos
   * piezas cruzadas de una manera que Talla no sabe resolver (cada frase de encajes.js sobre un cruce dice «se cruzan»).
   * {frase, valores} como los motores.
   */
  Et.apoyosPerdidos = function (receta, boceto) {
    const En = globalThis.TallaEncajes;
    if (!En || !receta || !boceto || !En.CON_ESPIGA.includes(receta.union)) return [];
    let pone;
    try {
      if (En.poner(boceto).faltan.length) return [];
      pone = En.poner(receta);
    } catch { return []; }
    if (!pone.faltan.length || pone.faltan.some((f) => /se cruzan/.test(f.frase))) return [];
    const hay = new Set(En.apoyos(receta).filter((x) => x.cabe).map((x) => x.a + "|" + x.b));
    const num = (v) => String(Math.round(v * 10) / 10);
    const lado = (x) => (Math.abs(x.desde[0] - x.hasta[0]) < 0.01 ? `x = ${num(x.desde[0])}`
      : Math.abs(x.desde[1] - x.hasta[1]) < 0.01 ? `y = ${num(x.desde[1])}`
      : `(${num(x.desde[0])}, ${num(x.desde[1])}) – (${num(x.hasta[0])}, ${num(x.hasta[1])})`);
    const e = [], vistos = new Set();
    for (const x of En.apoyos(boceto)) {
      const k = x.a + "|" + x.b;
      if (!x.cabe || hay.has(k) || vistos.has(k)) continue;
      vistos.add(k);
      e.push({ frase: "{pieza}: su lado {lado}, donde se apoya en «{otra}», va recto y entero: ahí van las espigas",
        gravedad: "bloquea", valores: { pieza: x.a, lado: lado(x), otra: x.b } });
    }
    return e;
  };

  /** Una etapa como va en la pantalla: su nombre y lo que hace, para la lista de la espera. */
  Et.de = (id) => Et.ETAPAS[Et.indice(id)] || null;

  globalThis.TallaEtapas = Et;
  if (typeof module !== "undefined" && module.exports) module.exports = Et;
})();
