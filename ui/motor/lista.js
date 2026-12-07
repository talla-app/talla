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
      let d = G.perimetro(G.leerContorno(pieza.contorno));
      for (const h of pieza.huecos || []) d += G.perimetro(G.leerContorno(h));
      return d * v;
    }
    return G.perimetro(G.leerContorno(pieza.contorno)) * v;
  }

  /**
   * Todo lo que hay que saber antes de cortar. Nunca lanza: una receta rara devuelve lo que se pueda y `problemas`.
   * {planchas, corte, compra, fresas, tiempo, problemas}
   */
  L.de = function (receta) {
    const vacio = { planchas: null, corte: { largo: 0, piezas: 0 }, compra: [], fresas: [], tiempo: null, problemas: [frase("esta receta no trae piezas")] };
    try {
      const material = (receta && receta.material) || {};
      const piezas = Array.isArray(receta && receta.piezas) ? receta.piezas : [];
      const grueso = material.grueso;
      if (!piezas.length || !grueso) return vacio;

      let area = 0, largoTotal = 0, cortes = 0, puntos = 0, mayor = { ancho: 0, alto: 0 };
      const porFresa = new Map();
      for (const p of piezas) {
        const n = Math.max(1, p.cantidad || 1);
        const pts = G.leerContorno(p.contorno);
        const caja = G.caja(pts);
        if (caja.ancho * caja.alto > mayor.ancho * mayor.alto) mayor = { ancho: caja.ancho, alto: caja.alto };
        let suya = Math.abs(G.area(pts));
        for (const h of p.huecos || []) suya -= Math.abs(G.area(G.leerContorno(h)));
        area += Math.max(0, suya) * n;
        cortes += n;
        for (const o of p.operaciones || []) {
          const d = largo(o, p, grueso) * n;
          largoTotal += d;
          puntos += (o.puntos || []).length * n;
          const f = porFresa.get(o.fresa) || { id: o.fresa, largo: 0, operaciones: [] };
          f.largo += d;
          if (!f.operaciones.includes(o.tipo)) f.operaciones.push(o.tipo);
          porFresa.set(o.fresa, f);
        }
      }

      // Las planchas. Se cuenta por área con la pérdida de arriba, y se avisa si una pieza sola no entra.
      const [pw, ph] = material.plancha || [0, 0];
      const areaPlancha = pw * ph;
      const problemas = [];
      const cabe = (mayor.ancho <= pw && mayor.alto <= ph) || (mayor.alto <= pw && mayor.ancho <= ph);
      if (!cabe) problemas.push(frase("la pieza más grande ({a} × {b} mm) no entra en la plancha",
        { a: Math.round(mayor.ancho), b: Math.round(mayor.alto) }));
      const cuantas = areaPlancha > 0 ? Math.max(1, Math.ceil((area * (1 + L.PERDIDA)) / areaPlancha)) : 0;
      const planchas = { cuantas, area: Math.round(area / 100) / 100, areaPlancha: Math.round(areaPlancha / 100) / 100, perdida: L.PERDIDA };

      // Qué comprar. Las planchas siempre; los herrajes, según la unión.
      const compra = [];
      if (cuantas) {
        compra.push({ que: frase("plancha de {material} de {grueso} mm, de {a} × {b} mm",
          { material: material.tipo, grueso: grueso, a: Math.round(pw), b: Math.round(ph) }), cuanto: cuantas, unidad: "plancha" });
      }
      const union = receta.union;
      if (union === "tornillo" && puntos) compra.push({ que: frase("tornillo para {material}, de {largo} mm", { material: material.tipo, largo: Math.round(grueso * 2.5) }), cuanto: puntos, unidad: "tornillo" });
      if (union === "clavo" && puntos) compra.push({ que: frase("clavo de {largo} mm", { largo: Math.round(grueso * 2.5) }), cuanto: puntos, unidad: "clavo" });
      if (union === "tarugo" && puntos) compra.push({ que: frase("tarugo de madera de {d} mm", { d: 8 }), cuanto: puntos, unidad: "tarugo" });
      if (union === "pegado" || union === "tarugo" || union === "caja-y-espiga" || union === "ranura-y-lengueta" || union === "cola-de-milano") {
        compra.push({ que: frase("cola fría o pegamento para {material}", { material: material.tipo }), cuanto: 1, unidad: "envase" });
      }
      if (union === "cuna") compra.push({ que: frase("nada: las cuñas salen de la misma plancha"), cuanto: 0, unidad: "" });

      // Las fresas, con para qué sirve cada una.
      const fresas = [...porFresa.values()].map((f) => {
        const leida = L.leerFresa(f.id);
        return {
          id: f.id,
          nombre: Fr.nombre(f.id),
          forma: leida.familia ? frase(Fr.FAMILIAS[leida.familia].dice) : null,
          corte: Fr.corte(material.tipo, f.id),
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
