/**
 * lecciones — lo que Talla aprende de los diseños que no pasan sus revisiones. Sin librerías.
 *
 * Cada rechazo de un motor (¿se arma?, ¿aguanta?, ¿se puede cortar?, ¿los adornos?, ¿sale de lo que hay?, ¿pasa a código?)
 * es de una clase: «una caja que no recibe ninguna espiga», «un hueco pegado al borde». Esa clase es una LECCIÓN, con un id
 * fijo. Cuando un diseño de la IA no pasa, Talla anota qué lecciones fallaron y cuántas veces, y en el pedido siguiente le
 * recuerda a la IA las que más fallan, con su regla escrita con números (bin/receta_formato.py: LECCIONES).
 *
 * Lo que se anota es el id de la lección y un contador. Nada del diseño, nada de lo que la persona escribió. Queda en la
 * config de este computador («aprendido») y se borra desde Ajustes.
 *
 * Una frase de un motor se reconoce por un trozo de su plantilla (la frase con sus {marcadores}, antes de llenarla). El
 * primero que calza, gana: por eso van primero los trozos más precisos. pruebas/lecciones.mjs lee los motores y revisa que
 * cada frase que pueden decir tenga su lección o esté en SIN_LECCION; así una frase nueva no queda sin clasificar.
 */
(function () {
  "use strict";
  const L = {};

  /**
   * Las lecciones, en el orden en que se revisan. `dice` es el nombre para la persona (se traduce en ui/idiomas/en.json);
   * `trozos` son los pedazos de plantilla que la reconocen. La regla para la IA vive en bin/receta_formato.py, con los
   * mismos ids (pruebas/test_app.py revisa que sean los mismos).
   */
  L.LECCIONES = {
    "fresa": { dice: "Una fresa que no sirve para ese material o esa profundidad",
      trozos: ["pide la fresa «{id}»", "y una {fresa} no lo hace", "usa una {fresa}", "corta {l} mm de largo", "aprieta hasta {max} mm",
        "mm por vuelta y la", "de una vez con una fresa", "no entra en la tuerca"] },
    "caja-sin-fresa": { dice: "Una pieza delgada que entra en una caja pasante de una gruesa",
      trozos: ["ninguna fresa que entre ahí corta tan largo"] },
    "esquina": { dice: "Un rincón o una entrada donde la fresa no cabe",
      trozos: ["la esquina más cerrada de la operación", "tiene esquinas vivas", "hay un rincón donde la fresa", "no pude hacer el alivio",
        "tiene una entrada donde la fresa"] },
    "fresa-no-entra": { dice: "Un hueco o un calado más angosto que la fresa",
      trozos: ["mm no entra en {que}", "mm no entra en el hueco", "mm no entra en el adorno", "mm no entra en el contorno", "mm no entra en la operación",
        "es más ancha que el lugar que queda"] },
    "contorno-malo": { dice: "Un contorno que no cierra o se cruza",
      trozos: ["no pude leer su contorno", "el contorno no llega a tres puntos", "el contorno no encierra nada", "no encierra nada",
        "no pude armar su forma", "tiene números imposibles", "se cruza consigo mismo"] },
    "pieza-grande": { dice: "Una pieza más grande que la plancha o que la máquina",
      trozos: ["no entra en la plancha", "No cabe ni girada", "No cabe en ningún paño"] },
    "hueco-borde": { dice: "Un hueco fuera de la pieza o pegado al borde",
      trozos: ["queda fuera de la pieza", "toca el borde o queda a menos de"] },
    "huecos-se-pisan": { dice: "Dos huecos que se pisan", trozos: ["se pisan"] },
    "corte-en-macizo": { dice: "Un corte que cae fuera de su hueco o de la pieza",
      trozos: ["atraviesa la plancha fuera de un hueco", "saltando de un hueco a otro", "sale del borde de la pieza",
        "no tiene ese hueco dibujado", "el recorrido de la operación {n} se sale de la pieza", "cae fuera de la pieza"] },
    "mismo-lugar": { dice: "Dos piezas puestas en el mismo lugar", trozos: ["están puestas en el mismo lugar"] },
    "caja-sin-espiga": { dice: "Una caja que no recibe ninguna espiga", trozos: ["no recibe ninguna espiga"] },
    "extra-no-pasa": { dice: "Una barra o un tubo que no pasa por su agujero", trozos: ["mm: no pasa"] },
    "armado": { dice: "Pasos del armado mal numerados o que no nombran todas las piezas",
      trozos: ["del armado está numerado", "», que no existe", "ningún paso del armado dice dónde va"] },
    "no-aguanta": { dice: "Un tablero que no aguanta el peso",
      trozos: ["queda cortada de lado a lado por sus calados", "se hunde {flecha} mm", "» se parte: con"] },
    "se-vuelca": { dice: "Un objeto que se da vuelta o no se para solo",
      trozos: ["se va de lado con un empujón", "no se para solo", "se cae solo"] },
    "en-el-aire": { dice: "Una pieza que queda en el aire, sin nada que la sostenga",
      trozos: ["queda en el aire: no", "quedan en el aire: no", "no toca ninguna otra pieza: la tiene", "no tocan el resto del proyecto"] },
    "hondo": { dice: "Un corte que baja más o menos de lo que debe",
      trozos: ["pero su operación baja solo", "mm y el material mide {g}", "y el material mide {grueso}: lo atraviesa"] },
    "operacion-rara": { dice: "Una operación que Talla no sabe pasar a código",
      trozos: ["todavía no lo pasa a código", "no tiene una operación de contorno", "solo corta contornos por fuera",
        "es un contorno por dentro, pero", "con una punta en V"] },
    "puentes": { dice: "Una pieza que queda sin puentes que la sujeten",
      trozos: ["lleva menos de 2 puentes", "es muy chica para sujetarla", "no hay dónde dejarle 2 puentes", "quedó sin puentes"] },
    "adorno": { dice: "Un adorno que no se puede hacer",
      trozos: ["queda un marco que se quiebra", "el adorno {n} se sale de la pieza", "y necesita {pide}: ahí la pieza se quiebra", "toca un encaje", "toca un corte de la pieza",
        "queda adentro de un calado", "quedan muy juntos", "es muy fino para la fresa", "no tengo una fresa para grabar",
        "el calco tiene partes cerradas por dentro", "las partes del calco quedan a", "el calco queda muy chico", "el calco no trae su dibujo",
        "no lleva el dibujo que calcaste"] },
    "no-alcanza": { dice: "Un diseño que no sale del material que hay",
      trozos: ["no está entre tus tablas", "No logré acomodar", "no está entre lo que tienes", "va entero, de", "pide trozos que suman",
        "no queda lugar para ella", "hay que separarlas más"] },
    "no-se-parte": { dice: "Una pieza larga sin un lugar donde partirla en dos",
      trozos: ["no encontró dónde partirla en dos", "la app no la parte en dos", "piezas largas: la app parte hasta"] },
    "empalme": { dice: "Una pieza partida en dos que no calza con su cubrejunta",
      trozos: ["falta partirla en dos", "va empalmada", "empalme de «", "las dos partes de «", "la cubrejunta de «"] },
  };
  /**
   * Las frases que no son una lección: lo que no depende del diseño (falta medir la máquina, una falla del propio motor) y
   * lo que solo informa. Se reconocen igual, por un trozo, para que la prueba sepa que alguien las miró.
   */
  L.SIN_LECCION = ["la receta no es un objeto", "la receta no trae piezas o material", "no pude revisar", "no pude calcular si aguanta",
    "no pude armar el corte", "no pude calcular el recorrido", "no sé cortar ese material", "Falta la superficie de corte",
    "caben en tus tablas y ocupan", "hay que trozarla en {n} paños", "entra justa en la superficie de corte", "queda mejor con una",
    "las cajas llevan alivio", "que se sujeta en un tablero de hasta", "fresa «{id}»", "hace falta una de corte largo", "la esquina es viva y la fresa es redonda",
    "y la fresa deja {f} mm", "El paño {hoja} mide", "Paño {hoja}, fresa {fresa}"];

  //: Lo más que cuenta una lección, y cuántas se le recuerdan a la IA en un pedido.
  L.TOPE = 9999;
  L.CUANTAS = 5;

  /** La lección de una frase de un motor (su plantilla, sin llenar), o "" si no es de ninguna. */
  L.deFrase = function (plantilla) {
    const t = String(plantilla || "");
    for (const [id, l] of Object.entries(L.LECCIONES)) if (l.trozos.some((s) => t.includes(s))) return id;
    return "";
  };
  /** ¿Alguien clasificó esta frase? Para la prueba: una frase nueva de un motor tiene que caer en una lección o en SIN_LECCION. */
  L.conocida = (plantilla) => !!L.deFrase(plantilla) || L.SIN_LECCION.some((s) => String(plantilla || "").includes(s));
  /** La lección de un problema {frase, valores, gravedad}. Lo que solo avisa no enseña nada: "" */
  L.de = function (p) {
    if (!p || (p.gravedad && p.gravedad !== "bloquea")) return "";
    return L.deFrase(p.frase);
  };
  /** Las lecciones distintas que hay en una lista de problemas, en el orden de L.LECCIONES. */
  L.deTodos = function (problemas) {
    const hay = new Set((problemas || []).map(L.de).filter(Boolean));
    return Object.keys(L.LECCIONES).filter((id) => hay.has(id));
  };

  /** Lo anotado, de texto («caja-sin-espiga:3,hueco-borde:1») a {id: veces}. Lo que no es una lección conocida se bota. */
  L.leer = function (texto) {
    const c = {};
    for (const par of String(texto || "").split(",")) {
      const m = /^([a-z-]{1,24}):(\d{1,4})$/.exec(par.trim());
      if (m && L.LECCIONES[m[1]] && Number(m[2]) >= 1) c[m[1]] = Math.min(L.TOPE, Number(m[2]));
    }
    return c;
  };
  /** Al revés: de {id: veces} al texto que va a la config y al pedido, en el orden de L.LECCIONES. */
  L.escribir = function (cuentas) {
    return Object.keys(L.LECCIONES).filter((id) => cuentas && cuentas[id] >= 1)
      .map((id) => `${id}:${Math.min(L.TOPE, Math.floor(cuentas[id]))}`).join(",");
  };
  /** Las cuentas con un diseño rechazado más: cada lección que falló en él suma una vez, por muchas piezas que la repitan. */
  L.sumar = function (cuentas, problemas) {
    const c = { ...(cuentas || {}) };
    for (const id of L.deTodos(problemas)) c[id] = Math.min(L.TOPE, (c[id] || 0) + 1);
    return c;
  };
  /** Las lecciones anotadas, de la que más falló a la que menos: [{id, veces}]. */
  L.lista = function (cuentas) {
    const orden = Object.keys(L.LECCIONES);
    return orden.filter((id) => cuentas && cuentas[id] >= 1).map((id) => ({ id, veces: cuentas[id] }))
      .sort((a, b) => (b.veces - a.veces) || (orden.indexOf(a.id) - orden.indexOf(b.id)));
  };

  //: ── Por tipo de objeto, y lo que aprendieron los demás ──────────────────────────────────────────────────────────────
  //: Lo anotado por tipo de objeto («lampara-techo.fresa-no-entra:3»). Es lo que la persona puede compartir con la comunidad,
  //: si quiere: el tipo de objeto, la regla y cuántas veces. La misma forma y los mismos topes de bin/aprendizaje_formato.py
  //: (pruebas/test_app.py los compara).
  L.MAX_PARES = 80;
  const NOMBRE = /^[a-z](?:[a-z-]{0,22}[a-z])?$/;
  //: Del aprendizaje de todos: cuántas reglas se suman a las propias en un pedido, y desde cuántas veces cuenta una. Cada
  //: aporte suma a lo más 3 por regla y tipo, así que con 4 hacen falta al menos dos aportes: lo de una sola vez no es de todos.
  L.DE_TODOS = 3;
  L.MINIMO = 4;
  //: Lo más que cabe en lo que se baja: reglas y tipos distintos, y lo más que cuenta un número.
  L.MAX_REGLAS = 60;
  L.MAX_TIPOS = 80;
  L.MAX_VECES = 1e9;

  const partir = (clave) => { const i = clave.indexOf("."); return [clave.slice(0, i), clave.slice(i + 1)]; };
  const porNombre = (a, b) => { const [ta, ra] = partir(a), [tb, rb] = partir(b); return ta < tb ? -1 : ta > tb ? 1 : ra < rb ? -1 : ra > rb ? 1 : 0; };

  /** Lo anotado por tipo, de texto a {"tipo.regla": veces}. Lo que no tiene esa forma o no es una lección conocida se bota. */
  L.leerPorTipo = function (texto) {
    const c = {};
    for (const par of String(texto || "").split(",")) {
      const m = /^([a-z-]{1,24})\.([a-z-]{1,24}):(\d{1,4})$/.exec(par.trim());
      if (!m || !NOMBRE.test(m[1]) || !L.LECCIONES[m[2]] || Number(m[3]) < 1) continue;
      const k = `${m[1]}.${m[2]}`;
      if (!(k in c) && Object.keys(c).length >= L.MAX_PARES) continue;
      c[k] = Math.min(L.TOPE, Number(m[3]));
    }
    return c;
  };
  /** Al revés. Si hay más pares de los que caben, quedan los que más fallan. Siempre en el mismo orden: por tipo y regla. */
  L.escribirPorTipo = function (cuentas) {
    const pares = Object.keys(cuentas || {}).filter((k) => cuentas[k] >= 1)
      .sort((a, b) => (cuentas[b] - cuentas[a]) || porNombre(a, b)).slice(0, L.MAX_PARES).sort(porNombre);
    return pares.map((k) => `${k}:${Math.min(L.TOPE, Math.floor(cuentas[k]))}`).join(",");
  };
  /** Las cuentas por tipo con un diseño rechazado más. Sin un tipo de objeto con forma de nombre, no anota nada. */
  L.sumarPorTipo = function (cuentas, tipo, problemas) {
    const c = { ...(cuentas || {}) };
    if (!NOMBRE.test(String(tipo || ""))) return c;
    for (const id of L.deTodos(problemas)) c[`${tipo}.${id}`] = Math.min(L.TOPE, (c[`${tipo}.${id}`] || 0) + 1);
    return L.leerPorTipo(L.escribirPorTipo(c));
  };
  /** Las cuentas por tipo sin una regla: la persona la olvidó, así que tampoco se comparte. */
  L.sinRegla = function (cuentas, regla) {
    return Object.fromEntries(Object.entries(cuentas || {}).filter(([k]) => partir(k)[1] !== regla));
  };
  /** Lo que falta compartir: lo anotado menos lo que ya se mandó. Solo lo que creció. */
  L.porCompartir = function (cuentas, compartido) {
    const c = {};
    for (const [k, n] of Object.entries(cuentas || {})) {
      const falta = n - ((compartido && compartido[k]) || 0);
      if (falta >= 1) c[k] = falta;
    }
    return c;
  };

  const entero = (v) => Number.isInteger(v) && v >= 0 && v <= L.MAX_VECES;
  const cuentasBien = (d) => !!d && typeof d === "object" && !Array.isArray(d) && Object.keys(d).length <= L.MAX_REGLAS
    && Object.entries(d).every(([k, v]) => NOMBRE.test(k) && entero(v));
  /**
   * Lo que se bajó de la comunidad, revisado: {id, aportes, reglas: {regla: veces}, tipos: {tipo: {regla: veces}}}, o null si
   * no tiene esa forma. Son nombres y números: ningún texto de afuera llega a la pantalla ni al pedido. Ya lo validó
   * bin/aprendizaje_formato.py antes de guardarlo; esto es la misma revisión, del lado de la interfaz.
   */
  L.comunidad = function (d) {
    if (!d || typeof d !== "object" || Array.isArray(d) || d.id !== "reglas" || !entero(d.aportes) || !cuentasBien(d.reglas)) return null;
    const t = d.tipos;
    if (!t || typeof t !== "object" || Array.isArray(t) || Object.keys(t).length > L.MAX_TIPOS) return null;
    if (!Object.entries(t).every(([k, v]) => NOMBRE.test(k) && cuentasBien(v))) return null;
    //: Con su id: lo revisado se puede volver a revisar (L.masFallan lo hace) y da lo mismo.
    return { id: "reglas", aportes: d.aportes, reglas: { ...d.reglas }, tipos: Object.fromEntries(Object.entries(t).map(([k, v]) => [k, { ...v }])) };
  };
  /**
   * Las reglas que más fallan en los diseños de todos, para un pedido: primero las de ese tipo de objeto y después las de
   * cualquiera. Solo lecciones que esta app conoce, nunca una que ya va (`ya`), y solo desde L.MINIMO veces. La misma cuenta
   * de bin/aprendizaje_formato.py → mas_fallan, que es la que arma el pedido de verdad.
   * @returns {{id: string, veces: number, delTipo: boolean}[]}
   */
  L.masFallan = function (datos, tipo, ya, cuantas) {
    const d = L.comunidad(datos);
    if (!d) return [];
    const orden = Object.keys(L.LECCIONES), fuera = new Set(ya || []), r = [];
    const de = (c, delTipo) => orden.filter((id) => (c[id] || 0) >= L.MINIMO)
      .sort((a, b) => (c[b] - c[a]) || (orden.indexOf(a) - orden.indexOf(b))).map((id) => ({ id, veces: c[id], delTipo }));
    for (const x of [...de(d.tipos[tipo] || {}, true), ...de(d.reglas, false)]) {
      if (!fuera.has(x.id) && !r.some((y) => y.id === x.id)) r.push(x);
    }
    return r.slice(0, Math.max(0, cuantas === undefined ? L.DE_TODOS : cuantas));
  };
  /** Las propias que van en un pedido: las L.CUANTAS que más fallan. Lo mismo que lecciones_que_van en Python. */
  L.queVan = (cuentas) => L.lista(cuentas).slice(0, L.CUANTAS).map((x) => x.id);

  globalThis.TallaLecciones = L;
  if (typeof module !== "undefined" && module.exports) module.exports = L;
})();
