// Las hojas del proyecto: lo que lleva el PDF del proyecto para el taller, en números.
//
// El PDF lo escribe la app (bin/hojas.py), que no sabe leer una receta ni dibujar: recibe todo ya hecho y lo revisa. Este
// archivo arma lo que se dibuja, con el mismo motor que la pantalla:
//   · El plano de cada pieza: su contorno, sus huecos, sus adornos y sus recorridos, en milímetros de la pieza, con las mismas
//     cotas y la misma escala del plano de la pestaña «Planos» (ui/motor/plano.js). bin/hojas.py vuelve a medir el dibujo
//     contra la receta y no escribe nada si una cota no cuadra.
//   · El dibujo de cada paso del armado: las piezas que ya están puestas, en su lugar, y las de ese paso saliendo al aire y
//     marcadas (TallaDibujo.figura con `resalta`). Las que vienen después no salen. Es lo mismo que muestra el visor 3D.
//
// Nada de esto traduce: las frases las pone la interfaz. Expone globalThis.TallaHojas. En Node: require geometria.js,
// plano.js, cuerpos.js y dibujo.js primero (y adornos.js, si la receta trae adornos).
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const P = globalThis.TallaPlano;
  const H = {};

  //: El dibujo de un paso se hace con menos puntos: a lo más se aparta esto de la curva, en mm (D.aligerar). En una hoja
  //: impresa a ese tamaño no se nota, y el PDF de una lámpara de aros pesa diez veces menos.
  H.FINO = 0.3;
  //: Cuánto sale al aire una pieza en el paso que la pone, de lo que sale al abrir el proyecto entero.
  H.SALE = 0.55;

  const r2 = (x) => Math.round(x * 100) / 100;
  /** Una línea de puntos [[x, y]…] como la lista plana [x, y, x, y…] que lee bin/hojas.py, a la centésima de mm. */
  const plana = (ps) => ps.flatMap((q) => [r2(q[0]), r2(q[1])]);

  /**
   * El plano de una pieza, en números: lo que bin/hojas.py dibuja en una A4 apaisada.
   * {id, cantidad, grueso, escala, ancho, alto, cotasX, cotasY, formas, contorno, huecos, calados, grabados, rutas, centros}
   * `contorno` y cada hueco son la línea de puntos que dibuja el plano de la pantalla (G.leerContorno), en las medidas de la
   * receta. `escala` es la de P.escala: 1 a tamaño real, 0,5 a la mitad.
   */
  H.plano = function (receta, pieza) {
    const m = P.medidas(receta, pieza);
    const Ad = globalThis.TallaAdornos;
    const rutas = [], centros = [];
    for (const o of pieza.operaciones || []) {
      if (Array.isArray(o.ruta) && o.ruta.length > 1) rutas.push(plana(o.ruta));
      for (const q of o.puntos || []) centros.push(r2(q[0]), r2(q[1]));
    }
    return {
      id: pieza.id,
      cantidad: pieza.cantidad,
      grueso: G.materialDe(receta, pieza).grueso,
      escala: P.escala(m),
      ancho: m.ancho,
      alto: m.alto,
      cotasX: m.cotasX,
      cotasY: m.cotasY,
      formas: m.formas.map((f) => ({ ancho: f.ancho, alto: f.alto, cuantos: f.cuantos })),
      contorno: plana(G.leerContorno(pieza.contorno)),
      huecos: (pieza.huecos || []).map((h) => plana(G.leerContorno(h))),
      calados: Ad ? Ad.calados(pieza).map((c) => plana(G.leerContorno(c))) : [],
      grabados: Ad ? Ad.grabados(pieza).map((g) => plana(G.leerContorno(g.contorno))) : [],
      rutas,
      centros,
    };
  };

  /**
   * Los pasos del armado, cada uno con su dibujo: [{paso, piezas, figura}]. `figura` es null en un paso que no nombra
   * ninguna pieza (lijar, pegar a la pared): ahí no hay nada nuevo que mostrar.
   */
  H.pasos = function (receta) {
    const D = globalThis.TallaDibujo, C = globalThis.TallaCuerpos;
    const cuerpos = C.de(receta);
    const puestas = new Set();
    return (Array.isArray(receta.armado) ? receta.armado : []).map((a) => {
      const suyas = new Set((Array.isArray(a.piezas) ? a.piezas : []).filter((id) => typeof id === "string"));
      let figura = null;
      if (suyas.size) {
        // Las de antes quedan en su lugar; las de este paso salen un poco por donde se separan al abrir el proyecto.
        const van = cuerpos.filter((c) => puestas.has(c.id) || suyas.has(c.id))
          .map((c) => (suyas.has(c.id) ? c : { ...c, explota: [0, 0, 0] }));
        try {
          figura = D.figura(van, { abre: H.SALE, fino: H.FINO, resalta: (c) => suyas.has(c.id) });
        } catch { figura = null; }
      }
      for (const id of suyas) puestas.add(id);
      return { paso: a.paso, piezas: [...suyas], figura };
    });
  };

  //: Dos cuerpos se tocan si sus cajas envolventes quedan a menos de esto, en mm.
  H.TOCA = 0.5;
  /**
   * ¿Sirve el dibujo del proyecto abierto? Solo si hay piezas que se juntan: abierto se ve cómo entra una en otra. Los dos
   * dígitos de un número de casa no se tocan, y abiertos son el mismo dibujo, más desordenado.
   */
  H.abrirSirve = function (cuerpos) {
    const C = globalThis.TallaCuerpos;
    const cs = cuerpos.filter((c) => c.cnc || c.clase === "extra").map((c) => C.caja(c));     // ni una pared ni un grabado
    for (let i = 0; i < cs.length; i++)
      for (let j = i + 1; j < cs.length; j++)
        if ([0, 1, 2].every((k) => cs[i].min[k] <= cs[j].max[k] + H.TOCA && cs[j].min[k] <= cs[i].max[k] + H.TOCA)) return true;
    return false;
  };

  globalThis.TallaHojas = H;
  if (typeof module !== "undefined" && module.exports) module.exports = H;
})();
