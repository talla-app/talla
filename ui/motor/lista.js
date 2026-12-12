// Qué comprar, con qué fresa y cuánto se demora: lo que hay que saber ANTES de prender la máquina.
//
// Todo sale de la receta y del mismo motor que dibuja (geometria.js). Nada se inventa: lo que no se puede calcular todavía se
// dice, no se rellena con un número bonito.
//
// Lo que es un cálculo y no una medición, y por eso se avisa en pantalla:
//   · Las planchas se cuentan por área más una pérdida fija, porque el acomodo en la plancha (nesting) es de la fase 4. Con el
//     acomodo de verdad, este número va a bajar.
//   · El tiempo sale del largo del recorrido y de una velocidad conservadora por material y diámetro. No está medido en la
//     máquina de nadie: cuando haya perfil de máquina (fase 4) y un corte real, se calibra.
//
// Las frases salen en español, que es su clave de traducción: {frase, valores}, igual que armable.js. El motor no traduce.
//
// Expone globalThis.TallaLista. En Node: require("ui/motor/geometria.js") y fresas.js primero.
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const Fr = globalThis.TallaFresas;
  const L = {};

  //: Cuánta plancha se pierde entre pieza y pieza sin acomodo: un 35% es lo que da un acomodo a ojo, a mano.
  L.PERDIDA = 0.35;

  //: Los materiales que se pegan con cola fría. La cola fría no pega el plástico ni el aluminio: un proyecto que junta
  //: madera con uno de esos se pega con epoxi o cianoacrilato.
  L.MADERAS = ["mdf", "terciado", "pino", "nativa"];

  //: Cuando una fresa hace varias cosas, se explica la más de fondo: cortar la pieza entera manda sobre vaciar un hueco.
  const ORDEN = ["contorno", "cajera", "ranura", "v-carve", "grabado", "taladro", "avellanado"];
  //: Por qué esa fresa en esa operación. Es lo que le falta a quien nunca cortó nada.
  const PORQUE = {
    contorno: "Corta la pieza de lado a lado. Mientras más gruesa la fresa, menos se dobla y más parejo queda el canto.",
    cajera: "Vacía por dentro sin salir del borde. La fresa tiene que caber en la esquina más apretada del hueco.",
    ranura: "Hace el canal donde entra la otra pieza. El ancho del canal es el diámetro de la fresa.",
    taladro: "Hace el agujero de un tiro, sin mover la máquina de lugar.",
    avellanado: "Hunde la cabeza del tornillo para que quede al ras.",
    grabado: "Marca la superficie sin atravesarla.",
    "v-carve": "Deja el fondo en punta, así las letras y los filos quedan limpios.",
  };

  /** Lee el id de una fresa. Es el mismo lector de ui/motor/fresas.js: el saber de fresas vive en UN lugar. */
  L.leerFresa = (id) => Fr.leer(id);

  const frase = (f, v) => ({ frase: f, valores: v || {} });

  //: Cómo va a la lista de compra cada componente comprado (los mismos de COMPONENTES en ui/motor/adornos.js), con lo que la
  //: persona tiene que saber de él. Cada número salió de la hoja de datos del fabricante (AGENTS.md, «Componentes
  //: comprados»). Los agujeros de los tornillos no los corta Talla: son más chicos que la fresa.
  L.COMPONENTES = {
    "boton-30": "botón arcade de 30 mm (se sujeta en un tablero de hasta 5 mm con su tuerca, o de hasta 3 mm si es a presión)",
    "boton-24": "botón arcade de 24 mm (se sujeta en un tablero de hasta 5 mm con su tuerca, o de hasta 3 mm si es a presión)",
    "ventilador-80": "ventilador de 80 mm (sus 4 agujeros, de 4,5 mm y a 71,5 mm entre centros, se hacen con taladro)",
    "ventilador-120": "ventilador de 120 mm (sus 4 agujeros, de 4,5 mm y a 105 mm entre centros, se hacen con taladro)",
    "parlante-visaton-fr10": "parlante Visaton FR 10, de 10 cm (sus 4 tornillos van a 81 mm entre centros: márcalos con el parlante puesto)",
    "parlante-visaton-frs8": "parlante Visaton FRS 8, de 8 cm (sus 4 tornillos se marcan con el parlante puesto)",
  };
  /** La frase en español ya armada: para las pruebas y para quien no traduce. */
  L.texto = (p) => String(p.frase).replace(/\{(\w+)\}/g, (_, k) => (k in p.valores ? p.valores[k] : `{${k}}`));

  const vueltas = (o, grueso) => Math.max(1, Math.ceil((o.profundidad || grueso || 1) / (o.pasada || o.profundidad || grueso || 1)));

  /** Cuánto recorre la fresa en una operación, en mm, contando las vueltas por profundidad. */
  function largo(o, pieza, grueso) {
    const v = vueltas(o, grueso);
    if (Array.isArray(o.ruta) && o.ruta.length > 1) {
      let d = 0;
      for (let i = 1; i < o.ruta.length; i++) d += Math.hypot(o.ruta[i][0] - o.ruta[i - 1][0], o.ruta[i][1] - o.ruta[i - 1][1]);
      return d * v;
    }
    if (Array.isArray(o.puntos)) return o.puntos.length * (o.profundidad || grueso || 1) * 2;   // baja y sube
    if (o.tipo === "contorno") {
      // Un contorno por dentro recorre los huecos; el de fuera, la pieza (y los huecos, si nadie más los corta).
      const dentro = o.lado === "dentro", hayDentro = (pieza.operaciones || []).some((x) => x && x.tipo === "contorno" && x.lado === "dentro");
      let d = dentro ? 0 : G.perimetro(G.leerContorno(pieza.contorno));
      if (dentro || !hayDentro) for (const h of pieza.huecos || []) d += G.perimetro(G.leerContorno(h));
      return d * v;
    }
    return G.perimetro(G.leerContorno(pieza.contorno)) * v;
  }

  /**
   * Todo lo que hay que saber antes de cortar. Nunca lanza: una receta rara devuelve lo que se pueda y `problemas`.
   * {planchas, corte, compra, fresas, tiempo, problemas}
   * Con varios materiales, cada pieza se cuenta con el suyo: sus planchas (`planchas.materiales`, una por material y
   * grueso), su fresa con los números de ese material y sus tornillos. `planchas.cuantas` es el total.
   */
  L.de = function (receta) {
    const vacio = { planchas: null, corte: { largo: 0, piezas: 0 }, compra: [], fresas: [], tiempo: null, problemas: [frase("esta receta no trae piezas")] };
    try {
      const material = (receta && receta.material) || {};
      const piezas = Array.isArray(receta && receta.piezas) ? receta.piezas : [];
      if (!piezas.length || !material.grueso) return vacio;
      const ms = G.materiales(receta), varios = ms.length > 1;
      const de = new Map(ms.map((m) => [m.clave, { m, area: 0, mayor: { ancho: 0, alto: 0 }, puntos: 0 }]));

      let largoTotal = 0, cortes = 0, puntos = 0;
      const porFresa = new Map();
      for (const p of piezas) {
        const md = G.materialDe(receta, p), suyo = de.get(md.clave), grueso = md.grueso;
        const n = Math.max(1, p.cantidad || 1);
        const pts = G.leerContorno(p.contorno);
        const caja = G.caja(pts);
        if (caja.ancho * caja.alto > suyo.mayor.ancho * suyo.mayor.alto) suyo.mayor = { ancho: caja.ancho, alto: caja.alto };
        let suya = Math.abs(G.area(pts));
        for (const h of p.huecos || []) suya -= Math.abs(G.area(G.leerContorno(h)));
        suyo.area += Math.max(0, suya) * n;
        cortes += n;
        // Los adornos de la capa creativa también se cortan: suman recorrido, tiempo y, si hay grabados, otra fresa.
        const Ad = globalThis.TallaAdornos;
        for (const o of [...(p.operaciones || []), ...(Ad ? Ad.operaciones(p, receta) : [])]) {
          const d = largo(o, p, grueso) * n;
          largoTotal += d;
          puntos += (o.puntos || []).length * n;
          suyo.puntos += (o.puntos || []).length * n;
          // La misma fresa en dos materiales va con otros números: se cuenta aparte.
          const llave = varios ? `${o.fresa}|${md.clave}` : o.fresa;
          const f = porFresa.get(llave) || { id: o.fresa, md, largo: 0, operaciones: [] };
          f.largo += d;
          if (!f.operaciones.includes(o.tipo)) f.operaciones.push(o.tipo);
          porFresa.set(llave, f);
        }
      }

      // Las planchas. Se cuenta por área con la pérdida de arriba, y se avisa si una pieza sola no entra.
      const problemas = [];
      const porMaterial = [...de.values()].filter((x) => x.area > 0 || !varios).map(({ m, area, mayor }) => {
        const [pw, ph] = m.plancha || [0, 0];
        const areaPlancha = pw * ph;
        const cabe = (mayor.ancho <= pw && mayor.alto <= ph) || (mayor.alto <= pw && mayor.ancho <= ph);
        if (!cabe && !varios) problemas.push(frase("la pieza más grande ({a} × {b} mm) no entra en la plancha",
          { a: Math.round(mayor.ancho), b: Math.round(mayor.alto) }));
        if (!cabe && varios) problemas.push(frase("la pieza más grande de {material} de {grueso} mm ({a} × {b} mm) no entra en su plancha",
          { material: m.tipo, grueso: m.grueso, a: Math.round(mayor.ancho), b: Math.round(mayor.alto) }));
        const cuantas = areaPlancha > 0 ? Math.max(1, Math.ceil((area * (1 + L.PERDIDA)) / areaPlancha)) : 0;
        return { tipo: m.tipo, grueso: m.grueso, plancha: [pw, ph], cuantas, area: Math.round(area / 100) / 100,
          areaPlancha: Math.round(areaPlancha / 100) / 100 };
      });
      const area = porMaterial.reduce((s, x) => s + x.area, 0);
      const planchas = { cuantas: porMaterial.reduce((s, x) => s + x.cuantas, 0), area: Math.round(area * 100) / 100,
        areaPlancha: porMaterial[0].areaPlancha, perdida: L.PERDIDA, materiales: porMaterial };

      // Qué comprar. Las planchas siempre; los herrajes, según la unión.
      const compra = [];
      for (const x of porMaterial) {
        if (x.cuantas) compra.push({ que: frase("plancha de {material} de {grueso} mm, de {a} × {b} mm",
          { material: x.tipo, grueso: x.grueso, a: Math.round(x.plancha[0]), b: Math.round(x.plancha[1]) }), cuanto: x.cuantas, unidad: "plancha" });
      }
      const union = receta.union;
      // Un tornillo o un clavo se mide por la pieza que atraviesa: dos veces y media su grueso.
      for (const { m, puntos: n } of de.values()) {
        if (union === "tornillo" && n) compra.push({ que: frase("tornillo para {material}, de {largo} mm", { material: m.tipo, largo: Math.round(m.grueso * 2.5) }), cuanto: n, unidad: "tornillo" });
        if (union === "clavo" && n) compra.push({ que: frase("clavo de {largo} mm", { largo: Math.round(m.grueso * 2.5) }), cuanto: n, unidad: "clavo" });
      }
      if (union === "tarugo" && puntos) compra.push({ que: frase("tarugo de madera de {d} mm", { d: 8 }), cuanto: puntos, unidad: "tarugo" });
      if (union === "pegado" || union === "tarugo" || union === "caja-y-espiga" || union === "ranura-y-lengueta" || union === "cola-de-milano") {
        const tipos = [...new Set(porMaterial.map((x) => x.tipo))];
        const otros = tipos.filter((x) => !L.MADERAS.includes(x));
        compra.push({ que: tipos.length > 1 && otros.length
          ? frase("epoxi o cianoacrilato para pegar {materiales}: la cola fría no pega {otros}", { materiales: tipos.join(" + "), otros: otros.join(" + ") })
          : frase("cola fría o pegamento para {material}", { material: tipos.join(" + ") }), cuanto: 1, unidad: "envase" });
      }
      if (union === "cuna") compra.push({ que: frase("nada: las cuñas salen de la misma plancha"), cuanto: 0, unidad: "" });
      // Lo que el proyecto lleva y la CNC no corta (una barra, un tubo, un listón): va a la lista tal cual, con su largo.
      for (const x of Array.isArray(receta.extras) ? receta.extras : []) {
        if (!x || !(x.cantidad > 0)) continue;
        compra.push({ que: frase(x.corte === "entero"
          ? "{forma} de {materialExtra}, de {medidas} mm y {largo} mm de largo, entero"
          : "{forma} de {materialExtra}, de {medidas} mm, cortado a mano a {largo} mm",
          { forma: x.forma, materialExtra: x.material, medidas: (x.medidas || []).join(" × "), largo: x.largo }),
          cuanto: x.cantidad, unidad: "extra" });
      }
      // Las piezas partidas en dos (ui/motor/empalmes.js): cada cubrejunta va encolada y atornillada. La cuenta de los
      // tornillos es la de ese motor, que es también la que dice el paso del armado.
      const Em = globalThis.TallaEmpalmes;
      const deEmpalmes = Em ? Em.herrajes(receta) : [];
      for (const t of deEmpalmes) {
        compra.push({ que: frase("tornillo para madera de {d} × {largo} mm, de cabeza avellanada, para las cubrejuntas", { d: t.diametro, largo: t.largo }),
          cuanto: t.n, unidad: "tornillo" });
      }
      if (deEmpalmes.length) {
        const otros = [...new Set(porMaterial.map((x) => x.tipo))].filter((x) => !L.MADERAS.includes(x));
        compra.push({ que: otros.length ? frase("epoxi para las cubrejuntas: la cola fría no pega {otros}", { otros: otros.join(" + ") })
          : frase("cola fría para las cubrejuntas"), cuanto: 1, unidad: "envase" });
      }
      // Los componentes comprados (un botón, un ventilador, un parlante): cuántos de cada uno, con lo que hay que saber de él.
      const lleva = new Map();
      for (const p of receta.piezas) {
        for (const c of p && Array.isArray(p.componentes) ? p.componentes : []) {
          if (c && Object.prototype.hasOwnProperty.call(L.COMPONENTES, c.componente)) lleva.set(c.componente, (lleva.get(c.componente) || 0) + Math.max(1, p.cantidad || 1));
        }
      }
      for (const [id, n] of lleva) compra.push({ que: frase(L.COMPONENTES[id]), cuanto: n, unidad: "componente" });

      // Las fresas, con para qué sirve cada una.
      const fresas = [...porFresa.values()].map((f) => {
        const leida = L.leerFresa(f.id);
        return {
          id: f.id,
          nombre: Fr.nombre(f.id),
          ...(varios ? { material: { tipo: f.md.tipo, grueso: f.md.grueso } } : {}),
          forma: leida.familia ? frase(Fr.FAMILIAS[leida.familia].dice) : null,
          corte: Fr.corte(f.md.tipo, f.id),
          porque: frase(PORQUE[ORDEN.find((x) => f.operaciones.includes(x)) || f.operaciones[0]]
            || "La receta la pide para esta operación."),
          operaciones: f.operaciones,
          largo: Math.round(f.largo),
          diametro: leida.familia === "v" ? null : leida.numero,
        };
      }).sort((a, b) => b.largo - a.largo);

      // El tiempo. Recorrido ÷ el avance que da fresas.js para esa fresa en ese material, más medio minuto por cambio de
      // fresa y 3 s por agujero. El avance no se calcula aquí: sale del mismo lugar que lo elige, o se separarían.
      let minutos = 0;
      for (const f of fresas) minutos += (f.largo / ((f.corte && f.corte.avance) || 1200)) + 0.5;
      minutos += (puntos * 3) / 60;
      const tiempo = { minutos: Math.max(1, Math.round(minutos)), calculado: true };

      return { planchas, corte: { largo: Math.round(largoTotal), piezas: cortes }, compra, fresas, tiempo, problemas };
    } catch (ex) {
      return { ...vacio, problemas: [frase("no pude armar la lista: {detalle}", { detalle: (ex && ex.message) || "error" })] };
    }
  };

  globalThis.TallaLista = L;
  if (typeof module !== "undefined" && module.exports) module.exports = L;
})();
