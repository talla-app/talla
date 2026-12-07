// ¿Esto aguanta? La tercera capa de validación de Talla, y la que separa un dibujo bonito de un mueble.
//
// Las otras dos revisan el formato (bin/receta_formato.py) y que las piezas encajen (armable.js). Las dos pueden pasar con un
// banco que se parte cuando alguien se sienta: encajar no es aguantar. Aquí se calcula.
//
// Qué se calcula, y cómo:
//   · Se busca cada tablero horizontal que recibe peso (el asiento, la cubierta, la repisa) y qué lo sostiene.
//   · La luz es el hueco libre más grande entre dos apoyos, medido entre sus caras interiores.
//   · El tablero trabaja como viga simplemente apoyada con la carga al medio, que es el peor caso de alguien sentándose:
//       flecha  f = P·L³ / (48·E·I)        tensión  σ = M·c / I,  con M = P·L/4
//     donde I = b·h³/12 del tablero, MÁS la de cada faldón o travesaño que vaya pegado debajo y a lo largo de la luz. Un
//     faldón de 15 × 100 de canto aporta quince veces más que el tablero de 300 × 15 acostado: por eso los muebles los llevan.
//   · También se revisa el vuelco: algo alto y angosto se cae de lado aunque ninguna pieza se rompa.
//
// Lo que esto NO es: un cálculo de ingeniería estructural firmado. Son fórmulas de viga y valores de manual, a propósito
// conservadores, sin medir nada en el material que vas a comprar. El MDF además fluye: una repisa cargada meses se queda
// pandeada aunque nunca se haya pasado de la tensión de un día. Por eso el límite de flecha es severo y el de tensión lleva
// factor 4. Sirve para parar una barbaridad, no para certificar nada, y la interfaz lo dice.
//
// Expone globalThis.TallaResiste. En Node: require("ui/motor/geometria.js") y armable.js primero.
(function () {
  "use strict";
  const G = globalThis.TallaGeo;
  const A = globalThis.TallaArmable;
  const R = {};

  /**
   * Valores de manual para tableros de 15–18 mm, conservadores. `E` es el módulo de elasticidad en MPa (N/mm²) y `rotura` el
   * módulo de rotura en MPa; la tensión que se deja pasar es `rotura / seguridad`.
   * No están medidos en el material de nadie: una plancha de MDF barata rinde menos que la del manual.
   */
  R.MATERIALES = {
    mdf: { E: 3000, rotura: 20, seguridad: 4, fluye: true },
    terciado: { E: 7000, rotura: 30, seguridad: 4 },
    pino: { E: 8000, rotura: 40, seguridad: 4 },
    nativa: { E: 11000, rotura: 70, seguridad: 4 },
    acrilico: { E: 3000, rotura: 70, seguridad: 6 },          // quebradizo: se raja de golpe, sin avisar
    pvc: { E: 900, rotura: 15, seguridad: 4, fluye: true },   // espumado: liviano y blando
    policarbonato: { E: 2300, rotura: 60, seguridad: 4 },
    "aluminio-compuesto": { E: 25000, rotura: 50, seguridad: 4 },
  };

  /**
   * Qué peso aguanta cada tipo de objeto, en newton (10 N ≈ 1 kg), y dónde.
   * `punto`: una persona o una cosa al medio, que es el peor caso. `metro`: carga repartida, en N por metro de luz.
   * Un tipo que no está aquí no se calcula: una lámpara o un trofeo no reciben peso, y decir que «aguanta» sería mentira.
   */
  R.CARGAS = {
    silla: { punto: 1000, que: "alguien sentado" },
    banco: { punto: 1000, que: "alguien sentado" },
    piso: { punto: 1000, que: "alguien sentado" },
    sofa: { punto: 1200, que: "alguien sentado" },
    cama: { punto: 1500, que: "alguien acostado" },
    mesa: { punto: 500, que: "lo que pongas encima" },
    escritorio: { punto: 500, que: "lo que pongas encima" },
    velador: { punto: 200, que: "lo que pongas encima" },
    repisa: { metro: 250, que: "libros" },
    estante: { metro: 250, que: "libros" },
    mueble: { punto: 400, que: "lo que pongas encima" },
    soporte: { punto: 150, que: "lo que sostiene" },
    maceta: { punto: 250, que: "la tierra mojada" },
  };

  //: Cuánto se puede hundir un tablero: la luz dividida por esto. Más que esto y se ve a simple vista, aunque no se rompa.
  R.FLECHA = { avisa: 300, bloquea: 150 };
  //: Alto dividido por el lado menor de la base: más que esto y se cae de lado.
  R.VUELCO = { avisa: 3.5, bloquea: 5 };
  const TOL = 1.5;        // mm de juego para decir que dos piezas se tocan

  const malo = (frase, valores, gravedad) => ({ frase, valores: valores || {}, gravedad: gravedad || "aviso" });
  /** La frase en español ya armada: para las pruebas y para quien no traduce. */
  R.texto = (p) => String(p.frase).replace(/\{(\w+)\}/g, (_, k) => (k in p.valores ? p.valores[k] : `{${k}}`));

  const num = (x, d) => Math.round(x * Math.pow(10, d || 0)) / Math.pow(10, d || 0);

  /** Los cuerpos del conjunto, cada uno con su caja en el espacio del mueble. */
  function cuerpos(receta) {
    const grueso = receta.material.grueso;
    const porId = new Map(receta.piezas.map((p) => [p.id, p]));
    const fuera = [];
    for (const e of receta.ensamble || []) {
      const p = porId.get(e.pieza);
      if (!p) continue;
      const caja = A.caja(p, grueso, e.pos, e.rot);
      const lado = [caja.max[0] - caja.min[0], caja.max[1] - caja.min[1], caja.max[2] - caja.min[2]];
      // Una pieza plana tiene un lado del grueso del material: el eje donde pasa eso dice cómo está puesta.
      const plano = lado.findIndex((v) => Math.abs(v - grueso) < TOL);
      fuera.push({ e, pieza: p, caja, lado, plano, horizontal: plano === 2 });
    }
    return fuera;
  }

  const pisa = (a, b, i, j) =>
    a.caja.min[i] < b.caja.max[i] - TOL && b.caja.min[i] < a.caja.max[i] - TOL &&
    a.caja.min[j] < b.caja.max[j] - TOL && b.caja.min[j] < a.caja.max[j] - TOL;

  /**
   * La luz libre más grande bajo un tablero: se proyectan los apoyos sobre el eje largo y se busca el hueco mayor entre ellos.
   * Devuelve {luz, eje, apoyos, volado} en mm. `volado` es lo que sobresale después del último apoyo, que trabaja distinto.
   */
  function luzDe(tablero, apoyos) {
    const eje = tablero.lado[0] >= tablero.lado[1] ? 0 : 1;
    const bordes = apoyos.map((s) => [Math.max(s.caja.min[eje], tablero.caja.min[eje]),
                                      Math.min(s.caja.max[eje], tablero.caja.max[eje])])
      .sort((a, b) => a[0] - b[0]);
    if (!bordes.length) return { luz: tablero.lado[eje], eje, apoyos: 0, volado: 0 };
    // Apoyos que se tocan entre sí cuentan como uno solo.
    const juntos = [bordes[0].slice()];
    for (const b of bordes.slice(1)) {
      const u = juntos[juntos.length - 1];
      if (b[0] <= u[1] + TOL) u[1] = Math.max(u[1], b[1]);
      else juntos.push(b.slice());
    }
    let luz = 0;
    for (let i = 1; i < juntos.length; i++) luz = Math.max(luz, juntos[i][0] - juntos[i - 1][1]);
    const volado = Math.max(juntos[0][0] - tablero.caja.min[eje], tablero.caja.max[eje] - juntos[juntos.length - 1][1]);
    // Con un solo apoyo no hay luz entre apoyos: lo que manda es el volado, y trabaja el doble de mal.
    if (juntos.length === 1) luz = volado * 2;
    return { luz, eje, apoyos: juntos.length, volado };
  }

  /** El momento de inercia del tablero más el de cada faldón que va debajo y a lo largo de la luz, en mm⁴. */
  function inercia(tablero, refuerzos, grueso, eje) {
    const ancho = tablero.lado[eje === 0 ? 1 : 0];           // lo ancho del tablero, perpendicular a la luz
    let I = (ancho * Math.pow(grueso, 3)) / 12;
    let canto = grueso / 2;
    for (const f of refuerzos) {
      const alto = f.lado[2];
      I += (grueso * Math.pow(alto, 3)) / 12;                 // sin contar que van pegados: queda del lado seguro
      canto = Math.max(canto, alto / 2);
    }
    return { I, canto };
  }

  /**
   * Lista de problemas (vacía si aguanta). Cada uno es {frase, valores, gravedad}: "bloquea" no se puede cortar así,
   * "aviso" se puede pero hay que saberlo. Nunca lanza.
   * `R.calculo(receta)` da los números por tablero, para mostrarlos en pantalla.
   */
  R.revisar = function (receta) {
    return R.calculo(receta).problemas;
  };

  R.calculo = function (receta) {
    const vacio = { tipo: null, carga: null, tableros: [], problemas: [] };
    try {
      if (!receta || !receta.material || !Array.isArray(receta.piezas)) return vacio;
      const mat = R.MATERIALES[receta.material.tipo];
      const grueso = receta.material.grueso;
      const tipo = receta.tipo || receta.categoria;
      const carga = R.CARGAS[tipo];
      const cs = cuerpos(receta);
      if (!cs.length || !mat || !grueso) return vacio;
      const problemas = [];

      // ── Vuelco: alto contra el lado menor de lo que lo sostiene en el suelo ──
      const suelo = Math.min(...cs.map((c) => c.caja.min[2]));
      const arriba = Math.max(...cs.map((c) => c.caja.max[2]));
      const alto = arriba - suelo;
      const pisan = cs.filter((c) => c.caja.min[2] < suelo + TOL);
      if (pisan.length && alto > 150) {
        const base = [0, 1].map((i) => Math.max(...pisan.map((c) => c.caja.max[i])) - Math.min(...pisan.map((c) => c.caja.min[i])));
        const menor = Math.min(base[0], base[1]);
        const esbeltez = alto / Math.max(menor, 1);
        if (esbeltez > R.VUELCO.avisa) {
          problemas.push(malo(
            "mide {alto} mm de alto y se para en {base} mm: se va de lado con un empujón",
            { alto: num(alto), base: num(menor) }, esbeltez > R.VUELCO.bloquea ? "bloquea" : "aviso"));
        }
      }

      if (!carga) return { tipo, carga: null, tableros: [], problemas };

      // ── Cada tablero horizontal que recibe peso ──
      const tableros = [];
      for (const t of cs.filter((c) => c.horizontal)) {
        // Lo que llega por abajo: una pieza que arranca más abajo que el tablero, sube hasta tocarle la cara de abajo y le pisa
        // la huella. No se exige que termine justo ahí: una espiga que atraviesa el tablero y asoma arriba sigue siendo lo que
        // lo sostiene, y la caja envolvente de ese lateral pasa de largo.
        const debajo = cs.filter((o) => o !== t && o.caja.min[2] < t.caja.min[2] - TOL
          && o.caja.max[2] >= t.caja.min[2] - TOL && pisa(t, o, 0, 1));
        if (!debajo.length) continue;                        // un tablero que no se apoya en nada no es la superficie de uso
        const ejeLargo = t.lado[0] >= t.lado[1] ? 0 : 1;
        // Un faldón o travesaño corre a lo largo del tablero, de canto y por debajo. No es un apoyo: es parte de la viga, y es
        // lo que de verdad aguanta. Un faldón de 15 × 100 de canto aporta quince veces más que el tablero acostado.
        const alturaBajo = (o) => Math.min(o.lado[2], t.caja.min[2] - o.caja.min[2]);
        const refuerzos = debajo.filter((o) => !o.horizontal && o.lado[ejeLargo] > t.lado[ejeLargo] * 0.6
          && alturaBajo(o) > grueso * 1.5);
        const apoyos = debajo.filter((o) => !refuerzos.includes(o));
        if (!apoyos.length) continue;                        // sin nada que llegue al suelo no hay luz que medir
        const { luz, eje, volado } = luzDe(t, apoyos);
        if (luz < 1) continue;
        const { I, canto } = inercia(t, refuerzos.map((o) => ({ ...o, lado: [o.lado[0], o.lado[1], alturaBajo(o)] })), grueso, eje);
        const P = carga.punto || (carga.metro * luz) / 1000;
        const flecha = (P * Math.pow(luz, 3)) / (48 * mat.E * I);
        const tension = ((P * luz) / 4) * canto / I;
        const admisible = mat.rotura / mat.seguridad;
        const limite = luz / (mat.fluye ? R.FLECHA.avisa : R.FLECHA.avisa * 0.7);
        const dato = {
          pieza: t.e.pieza, luz: num(luz), volado: num(volado), refuerzos: refuerzos.length,
          flecha: num(flecha, 1), tension: num(tension, 1), admisible: num(admisible, 1), carga: num(P / 10),
        };
        tableros.push(dato);
        if (tension > admisible) {
          problemas.push(malo(
            "«{pieza}» se parte: con {kg} kg al medio de {luz} mm llega a {tension} MPa y el {material} aguanta {admisible}",
            { pieza: t.e.pieza, kg: dato.carga, luz: dato.luz, tension: dato.tension, admisible: dato.admisible,
              material: receta.material.tipo }, "bloquea"));
        } else if (flecha > luz / R.FLECHA.bloquea) {
          problemas.push(malo("«{pieza}» se hunde {flecha} mm con {kg} kg: se nota a simple vista",
            { pieza: t.e.pieza, flecha: dato.flecha, kg: dato.carga }, "bloquea"));
        } else if (flecha > limite) {
          problemas.push(malo("«{pieza}» se hunde {flecha} mm con {kg} kg, y el {material} se queda pandeado con el tiempo",
            { pieza: t.e.pieza, flecha: dato.flecha, kg: dato.carga, material: receta.material.tipo }, "aviso"));
        }
      }
      return { tipo, carga, tableros, problemas };
    } catch (ex) {
      return { ...vacio, problemas: [malo("no pude calcular si aguanta: {detalle}", { detalle: (ex && ex.message) || "error" }, "aviso")] };
    }
  };

  /**
   * Qué habría que cambiar para que aguante: el grueso que haría falta, o cuánto habría que acortar la luz.
   * Es la misma fórmula al revés, y sirve para decirlo en pantalla en vez de solo rechazar.
   */
  R.arreglo = function (receta, dato) {
    const mat = R.MATERIALES[receta.material.tipo];
    if (!mat || !dato) return null;
    const tipo = receta.tipo || receta.categoria;
    const carga = R.CARGAS[tipo];
    if (!carga) return null;
    const P = carga.punto || (carga.metro * dato.luz) / 1000;
    const t = receta.piezas.find((p) => p.id === dato.pieza);
    if (!t) return null;
    const caja = G.caja(G.leerContorno(t.contorno));
    const ancho = Math.min(caja.ancho, caja.alto);
    const admisible = mat.rotura / mat.seguridad;
    // h = raíz(3·P·L / (2·b·σ)): el grueso que aguantaría la misma luz.
    const grueso = Math.sqrt((3 * P * dato.luz) / (2 * ancho * admisible));
    // L = 2·b·σ·h² / (3·P): la luz que aguanta el grueso que ya tiene.
    const luz = (2 * ancho * admisible * Math.pow(receta.material.grueso, 2)) / (3 * P);
    return { grueso: Math.ceil(grueso), luz: Math.floor(luz), faldon: Math.ceil(Math.max(60, dato.luz / 9)) };
  };

  globalThis.TallaResiste = R;
  if (typeof module !== "undefined" && module.exports) module.exports = R;
})();
