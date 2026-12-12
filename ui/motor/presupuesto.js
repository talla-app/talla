// El presupuesto: cuánto cobrar por un proyecto, a partir del material y del tiempo.
//
// Para cobrar hay que saber dos cosas que Talla ya calcula: cuánto material se va y cuánto rato trabaja la máquina. Lo
// demás es del taller: cuánto vale su hora, cuánto vale la plancha, cuánto rato se arma y se lija. Este archivo junta las
// dos mitades y saca la cuenta. No decide precios: multiplica y suma lo que la persona anota.
//
//   · El tiempo de máquina sale del plan de corte (ui/motor/corte.js): la suma de sus programas, más unos minutos por
//     programa para sujetar el paño, poner la fresa y el cero. Es un cálculo, no una medición: nadie lo ha cronometrado.
//   · Las planchas son las tablas que el plan de corte ocupa de verdad, con las piezas ya acomodadas.
//   · Cada monto se redondea a un entero, y el total es la SUMA de los montos ya redondeados. Así el papel cuadra: quien
//     sume las líneas con una calculadora llega al mismo total. bin/presupuesto.py lo vuelve a sumar antes de escribir.
//   · Las tarifas del taller (el valor de la hora, su nombre, la nota del pie) se guardan en la config, en este
//     computador. El nombre del cliente no se guarda: va solo al PDF.
//
// Expone globalThis.TallaPresupuesto. No necesita ningún otro motor.
(function () {
  "use strict";
  const P = {};

  //: Minutos que se suman por cada programa: sujetar el paño, poner la fresa y el cero. Es una sugerencia para partir;
  //: los minutos de máquina que valen son los que la persona deja en el casillero.
  P.PREPARA = 10;
  //: Los minutos sugeridos se redondean hacia arriba a este paso.
  P.PASO = 5;
  //: Días que vale un presupuesto si la persona no dice otra cosa. 0 es «sin fecha».
  P.VALIDEZ = 15;
  //: Los topes de cada casillero. Los mismos de bin/presupuesto.py.
  P.TOPE = 1e9;            // un valor o un monto
  P.MINUTOS = 60000;       // minutos de máquina o de trabajo a mano
  P.PLANCHAS = 999;
  P.DIAS = 365;
  P.LARGOS = { cliente: 80, taller: 80, nota: 300, otros: 80, moneda: 4 };
  //: Cuántas líneas de material puede tener una cuenta: los materiales de un proyecto (bin/receta_formato.py,
  //: MAX_MATERIALES más el de arriba). Con las de máquina, mano y otros quedan 7 líneas: bin/presupuesto.py acepta 8.
  P.MATERIALES = 4;
  //: Cuántos valores de plancha se recuerdan (uno por material y grueso).
  P.RECUERDA = 12;
  P.MONEDA = "$";

  /**
   * Lo que la persona quiso decir con lo que tecleó. En Chile «24.990» son veinticuatro mil; en otros lados, «24,990».
   * Se lee así, sin preguntar el idioma:
   *   · Con punto y coma a la vez, el último es el decimal y el otro separa miles: «1.234,5» y «1,234.5» son lo mismo.
   *   · Con un solo signo que se repite, separa miles: «1.234.567».
   *   · Con un solo signo y justo tres cifras después, separa miles: «24.990» y «24,990» son 24990. Salvo «0,125».
   *   · Lo demás es un decimal: «1,5» y «1.5» son uno y medio.
   * La cuenta se ve al lado mientras se escribe, así que un malentendido salta a la vista.
   */
  P.entender = function (v) {
    if (typeof v === "number") return v;
    let s = String(v == null ? "" : v).replace(/[^0-9.,-]/g, "");
    if (!s || s.includes("-")) return NaN;
    const punto = s.split(".").length - 1, coma = s.split(",").length - 1;
    if (punto && coma) {
      const decimal = s.lastIndexOf(".") > s.lastIndexOf(",") ? "." : ",";
      s = s.split(decimal === "." ? "," : ".").join("");
      if (s.split(decimal).length > 2) return NaN;
      s = s.replace(decimal, ".");
    } else if (punto + coma > 1) {
      s = s.replace(/[.,]/g, "");
    } else if (punto + coma === 1) {
      const [antes, despues] = s.split(/[.,]/);
      s = despues.length === 3 && antes !== "" && antes !== "0" ? antes + despues : `${antes || "0"}.${despues}`;
    }
    return Number(s);
  };
  /** Un número de un casillero: nunca negativo ni infinito, y con tope. Lo que no se entiende es 0. */
  P.numero = (v, tope) => {
    const n = P.entender(v);
    return Number.isFinite(n) && n > 0 ? Math.min(n, tope == null ? P.TOPE : tope) : 0;
  };
  /** El redondeo de un monto: al entero más cercano, y el medio hacia arriba. */
  P.entero = (x) => Math.floor(x + 0.5);
  /** Un texto de un casillero: en una sola línea, sin espacios dobles, y cortado a su largo. */
  P.texto = (v, max) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max);

  /**
   * El tiempo de máquina de un plan de corte, en minutos: {programas, corte, prepara, sugerido}.
   * `sugerido` es lo que se propone cobrar: el corte más la preparación, redondeado hacia arriba. 0 si no hay programas.
   */
  P.tiempo = function (plan) {
    const ps = ((plan && plan.programas) || []).filter((p) => p && Number.isFinite(p.tiempo) && p.tiempo >= 0);
    const corte = ps.reduce((s, p) => s + p.tiempo, 0);
    const prepara = ps.length * P.PREPARA;
    const sugerido = ps.length ? Math.min(P.MINUTOS, Math.ceil((corte + prepara - 1e-6) / P.PASO) * P.PASO) : 0;
    return { programas: ps.length, corte, prepara, sugerido };
  };

  /**
   * Cuántas tablas ocupa un plan de corte: las distintas de donde salen sus paños. Con varios materiales, cada material
   * cuenta sus propias tablas: la plancha 1 de terciado no es la plancha 1 de acrílico.
   */
  P.planchas = function (plan) {
    const hs = ((plan && plan.hojas) || []).filter((h) => h && h.puestas && h.puestas.length);
    const distintas = new Set(hs.map((h, i) => (h.plancha == null ? "h" + i : `${h.clave || ""}|p${h.plancha}`)));
    return distintas.size;
  };

  /**
   * Las tablas de un plan, por material y grueso: [{tipo, grueso, planchas}], en el orden del plan. Con un solo material
   * es una sola, con el material del plan. De aquí sale una línea de material por cada uno en la cuenta.
   */
  P.porMaterial = function (plan) {
    const hs = ((plan && plan.hojas) || []).filter((h) => h && h.puestas && h.puestas.length);
    const grupos = new Map();
    hs.forEach((h, i) => {
      const tipo = h.material || (plan && plan.material) || "", grueso = h.grueso || (plan && plan.grueso) || 0;
      const llave = P.clavePlancha(tipo, grueso);
      if (!grupos.has(llave)) grupos.set(llave, { tipo, grueso, tablas: new Set() });
      grupos.get(llave).tablas.add(h.plancha == null ? "h" + i : "p" + h.plancha);
    });
    return [...grupos.values()].map((g) => ({ tipo: g.tipo, grueso: g.grueso, planchas: g.tablas.size }));
  };

  /**
   * La cuenta. `d`: {planchas, valorPlancha, minMaquina, horaMaquina, minMano, horaMano, otros}, como salen de los
   * casilleros (texto o número). Devuelve {lineas: [{clave, cantidad, valor, monto}], total}: solo las líneas con monto,
   * siempre en este orden: material, maquina, mano, otros. El total es la suma de los montos, que son enteros.
   * Con varios materiales, `d.materiales` es [{tipo, grueso, planchas, valorPlancha}] y sale una línea de material por
   * cada uno, con su `tipo` y su `grueso` (hasta P.MATERIALES).
   */
  P.calcular = function (d) {
    const x = d || {};
    const minMaquina = Math.round(P.numero(x.minMaquina, P.MINUTOS)), minMano = Math.round(P.numero(x.minMano, P.MINUTOS));
    const horaMaquina = P.numero(x.horaMaquina), horaMano = P.numero(x.horaMano);
    const tope = (m) => Math.min(P.TOPE, P.entero(m));
    const material = (m) => {
      const planchas = Math.round(P.numero(m.planchas, P.PLANCHAS) * 10) / 10, valor = P.numero(m.valorPlancha);
      return { clave: "material", cantidad: planchas, valor, monto: tope(planchas * valor),
        ...(m.tipo ? { tipo: String(m.tipo), grueso: Number(m.grueso) || 0 } : {}) };
    };
    const materiales = Array.isArray(x.materiales) && x.materiales.length ? x.materiales.slice(0, P.MATERIALES).map(material) : [material(x)];
    const lineas = [
      ...materiales,
      { clave: "maquina", cantidad: minMaquina, valor: horaMaquina, monto: tope(minMaquina * horaMaquina / 60) },
      { clave: "mano", cantidad: minMano, valor: horaMano, monto: tope(minMano * horaMano / 60) },
      { clave: "otros", cantidad: 1, valor: P.numero(x.otros), monto: tope(P.numero(x.otros)) },
    ].filter((l) => l.monto > 0);
    return { lineas, total: lineas.reduce((s, l) => s + l.monto, 0) };
  };

  /** Minutos como horas y minutos: {horas, minutos}. */
  P.duracion = (min) => { const m = Math.max(0, Math.round(min)); return { horas: Math.floor(m / 60), minutos: m % 60 }; };

  /** Un monto con su moneda y los miles separados: «$12.500» en español, «$12,500» en inglés. */
  P.plata = function (monto, moneda, idioma) {
    const n = String(Math.max(0, P.entero(Number(monto) || 0)));
    return (moneda == null ? P.MONEDA : moneda) + n.replace(/\B(?=(\d{3})+(?!\d))/g, idioma === "en" ? "," : ".");
  };

  /** La llave con que se recuerda el valor de una plancha: su material y su grueso. */
  P.clavePlancha = (material, grueso) => `${String(material || "").replace(/[^a-z-]/g, "").slice(0, 24)}-${Number(grueso) || 0}`;

  /** Las tarifas del taller, limpias. Lo que no se entiende vuelve a su valor de partida. Nunca lanza. */
  P.leer = function (texto) {
    let c = null;
    try { c = JSON.parse(texto || "{}"); } catch { c = null; }
    if (!c || typeof c !== "object" || Array.isArray(c)) c = {};
    const planchas = {};
    if (c.planchas && typeof c.planchas === "object" && !Array.isArray(c.planchas)) {
      for (const k of Object.keys(c.planchas).slice(-P.RECUERDA)) {
        const v = P.numero(c.planchas[k]);
        if (/^[a-z-]{1,24}-[0-9.]{1,6}$/.test(k) && v) planchas[k] = v;
      }
    }
    const dias = Number(c.validez);
    const moneda = P.texto(c.moneda, P.LARGOS.moneda);
    return {
      horaMaquina: P.numero(c.horaMaquina), horaMano: P.numero(c.horaMano),
      taller: P.texto(c.taller, P.LARGOS.taller), nota: P.texto(c.nota, P.LARGOS.nota),
      moneda: moneda || P.MONEDA,
      validez: Number.isFinite(dias) && dias >= 0 ? Math.min(P.DIAS, Math.round(dias)) : P.VALIDEZ,
      detalle: c.detalle === true, planchas,
    };
  };

  /** Las tarifas como el texto que se guarda en la config. Recuerda solo los últimos valores de plancha. */
  P.escribir = function (t) {
    const l = P.leer(JSON.stringify(t || {}));
    const llaves = Object.keys(l.planchas).slice(-P.RECUERDA);
    l.planchas = Object.fromEntries(llaves.map((k) => [k, l.planchas[k]]));
    return JSON.stringify(l);
  };

  globalThis.TallaPresupuesto = P;
  if (typeof module !== "undefined" && module.exports) module.exports = P;
})();
