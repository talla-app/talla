// Proyectos de prueba a tamaño real para «Cómo se usa» (ui/motor/uso.js). Los usan pruebas/uso.mjs y pruebas/interfaz/uso.mjs.
//
// Las muestras de la mesa de diseño son miniaturas: un banco de 36 cm no sirve para probar dónde se sienta una persona ni
// si cabe un plato. Estos son muebles inventados, hechos de tablas rectas de 18 mm, con las medidas de uno de verdad.
// No son recetas para cortar: no traen encajes ni operaciones.

const G = 18;
export const rect = (a, b, x = 0, y = 0) => [["M", x, y], ["L", x + a, y], ["L", x + a, y + b], ["L", x, y + b], ["Z"]];
export const circ = (r, cx = 0, cy = 0) => [["M", cx + r, cy], ["A", r, r, 0, 1, 1, cx - r, cy], ["A", r, r, 0, 1, 1, cx + r, cy], ["Z"]];

/** Una tabla acostada: ocupa de (x, y) a (x + a, y + b), y de z a z + 18. */
const acostada = (id, a, b, x, y, z, mas = {}) => ({ id, contorno: rect(a, b), pos: [x, y, z], rot: [0, 0, 0], ...mas });
/** Una tabla parada de frente: `a` a lo largo de x y `h` hacia arriba. Ocupa de y a y + 18. */
const deFrente = (id, a, h, x, y, z, mas = {}) => ({ id, contorno: rect(a, h), pos: [x, y + G, z], rot: [90, 0, 0], ...mas });
/** Una tabla parada de lado: `f` a lo largo de y y `h` hacia arriba. Ocupa de x a x + 18. */
const deLado = (id, f, h, x, y, z, mas = {}) => ({ id, contorno: rect(f, h), pos: [x, y, z], rot: [90, 0, 90], ...mas });

/** Una receta con esas tablas. Dos tablas con el mismo id son dos copias de la misma pieza. */
function receta(categoria, tablas, mas = {}) {
  const piezas = new Map(), ensamble = [];
  for (const t of tablas) {
    if (!piezas.has(t.id)) {
      piezas.set(t.id, { id: t.id, cantidad: 0, contorno: t.contorno, huecos: t.huecos || [], operaciones: [],
        ...(t.componentes ? { componentes: t.componentes } : {}) });
    }
    const p = piezas.get(t.id);
    ensamble.push({ pieza: t.id, copia: p.cantidad, pos: t.pos, rot: t.rot, explota: [0, 0, 80] });
    p.cantidad++;
  }
  return { formato: 2, id: `caso-${mas.id || categoria}`, nombre: { es: `Caso de prueba: ${mas.id || categoria}` }, categoria,
    material: { tipo: "terciado", grueso: G, plancha: [1220, 2440] }, union: "tornillo", piezas: [...piezas.values()],
    ensamble: [...ensamble, ...(mas.ensamble || [])], armado: [], ...(mas.extras ? { extras: mas.extras } : {}) };
}

/** La pantalla de una lámpara: cuatro tablas paradas que encierran 200 × 200, desde `z` y de `h` de alto. */
const pantalla = (z, h) => [deFrente("pantalla-a", 200, h, 20, 20, z), deFrente("pantalla-a", 200, h, 20, 202, z),
  deLado("pantalla-b", 164, h, 20, 38, z), deLado("pantalla-b", 164, h, 202, 38, z)];

/**
 * Los casos: {nombre: {receta, espera}}. `espera.lleva`: los grupos que se tienen que dibujar, en cualquier orden.
 * `espera.avisos`: cuántos avisos. Lo demás lo mide pruebas/uso.mjs caso por caso.
 */
export function casos() {
  const C = {};
  const pon = (nombre, r, espera) => { C[nombre] = { receta: r, espera }; };

  // ── Asientos ──
  pon("silla", receta("silla", [acostada("asiento", 420, 400, 0, 0, 432), deLado("costado", 400, 432, 0, 0, 0),
    deLado("costado", 400, 432, 402, 0, 0), deFrente("respaldo", 420, 400, 0, 382, 450)]),
  { lugar: "suelo", lleva: ["persona"], avisos: 0 });
  pon("silla-al-reves", receta("silla", [acostada("asiento", 420, 400, 0, 0, 432), deLado("costado", 400, 432, 0, 0, 0),
    deLado("costado", 400, 432, 402, 0, 0), deFrente("respaldo", 420, 400, 0, 0, 450)], { id: "silla-al-reves" }),
  { lugar: "suelo", lleva: ["persona"], avisos: 0 });
  pon("silla-de-lado", receta("silla", [acostada("asiento", 400, 420, 0, 0, 432), deFrente("costado", 400, 432, 0, 0, 0),
    deFrente("costado", 400, 432, 0, 402, 0), deLado("respaldo", 420, 400, 382, 0, 450)], { id: "silla-de-lado" }),
  { lugar: "suelo", lleva: ["persona"], avisos: 0 });
  pon("banco", receta("banco", [acostada("asiento", 900, 300, 0, 0, 432), deLado("costado", 300, 432, 40, 0, 0),
    deLado("costado", 300, 432, 842, 0, 0)]),
  { lugar: "suelo", lleva: ["persona"], avisos: 0 });
  pon("piso-bar", receta("piso-bar", [acostada("asiento", 350, 350, 0, 0, 732), deLado("costado", 350, 732, 0, 0, 0),
    deLado("costado", 350, 732, 332, 0, 0)]),
  { lugar: "suelo", lleva: ["persona"], avisos: 0 });
  pon("sofa", receta("sofa", [acostada("asiento", 1400, 600, 0, 0, 362), deFrente("respaldo", 1400, 450, 0, 582, 380),
    deLado("brazo", 600, 600, -18, 0, 0), deLado("brazo", 600, 600, 1400, 0, 0)]),
  { lugar: "suelo", lleva: ["cojin", "persona"], avisos: 0 });

  // ── Mesas ──
  pon("mesa", receta("mesa", [acostada("cubierta", 1500, 800, 0, 0, 732), deLado("pata", 700, 732, 100, 50, 0),
    deLado("pata", 700, 732, 1382, 50, 0)]),
  { lugar: "suelo", lleva: ["persona", "loza"], avisos: 0 });
  pon("mesa-centro", receta("mesa-centro", [acostada("cubierta", 900, 500, 0, 0, 382), deLado("pata", 400, 382, 60, 50, 0),
    deLado("pata", 400, 382, 822, 50, 0)]),
  { lugar: "suelo", lleva: ["persona", "libro"], avisos: 0 });
  pon("escritorio", receta("escritorio", [acostada("cubierta", 1200, 600, 0, 0, 722), deLado("pata", 560, 722, 0, 20, 0),
    deLado("pata", 560, 722, 1182, 20, 0)]),
  { lugar: "suelo", lleva: ["persona", "computador"], avisos: 0 });

  // ── Dormitorio y guardar ──
  pon("cama", receta("cama", [acostada("plataforma", 1900, 900, 0, 0, 282), deLado("cabecera", 900, 900, -18, 0, 0),
    deFrente("larguero", 1900, 300, 0, -18, 0), deFrente("larguero", 1900, 300, 0, 900, 0)]),
  { lugar: "suelo", lleva: ["persona", "colchon"], avisos: 0 });
  pon("estante", receta("estante", [deLado("costado", 300, 1800, 0, 0, 0), deLado("costado", 300, 1800, 782, 0, 0),
    ...[100, 500, 900, 1300, 1782].map((z) => acostada("balda", 764, 300, 18, 0, z)), deFrente("fondo", 800, 1800, 0, 300, 0)]),
  { lugar: "suelo", lleva: ["persona", "libros"], avisos: 0 });
  pon("maceta", receta("maceta", [acostada("base", 300, 300, 0, 0, 0), deFrente("pared-a", 300, 250, 0, 0, 18),
    deFrente("pared-a", 300, 250, 0, 282, 18), deLado("pared-b", 264, 250, 0, 18, 18), deLado("pared-b", 264, 250, 282, 18, 18)]),
  { lugar: "suelo", lleva: ["planta"], avisos: 0 });

  // ── Pared ──
  // La pared queda del lado −x: el respaldo va de plano contra ella.
  pon("repisa-a-un-lado", receta("repisa", [acostada("balda", 200, 600, 18, 0, 160), deLado("respaldo", 600, 70, 0, 0, 90)],
    { id: "repisa-a-un-lado" }),
  { lugar: "pared", lleva: ["pared", "libros"], avisos: 0, muro: { eje: 0, lado: -1 } });
  pon("reloj", receta("reloj", [{ ...deFrente("cara", 300, 300, 0, 0, 0), contorno: circ(150, 150, 150), huecos: [circ(5, 150, 150)] }]),
    { lugar: "pared", lleva: ["pared", "agujas"], avisos: 0 });
  pon("espejo", receta("espejo", [deFrente("marco", 500, 700, 0, 0, 0, { huecos: [rect(400, 600, 50, 50)] })]),
    { lugar: "pared", lleva: ["pared", "vidrio"], avisos: 0 });
  pon("espejo-sin-marco", receta("espejo", [deFrente("tabla", 400, 600, 0, 0, 0)], { id: "espejo-sin-marco" }),
    { lugar: "pared", lleva: ["pared", "vidrio"], avisos: 0 });

  // ── Luz ──
  pon("lampara", receta("lampara", [acostada("base", 240, 240, 0, 0, 0, { huecos: [circ(6, 120, 120)] }), ...pantalla(18, 300)]),
    { lugar: "mesa", lleva: ["mesa", "luz"], avisos: 0, por: "hoyo" });
  pon("lampara-sin-hoyo", receta("lampara", [acostada("base", 240, 240, 0, 0, 0), ...pantalla(18, 300)], { id: "lampara-sin-hoyo" }),
    { lugar: "mesa", lleva: ["mesa", "luz"], avisos: 1 });
  // Una tabla sola: no hay pantalla, ni hoyo, ni nada que diga dónde va la ampolleta.
  pon("lampara-plana", receta("lampara", [acostada("base", 240, 240, 0, 0, 0)], { id: "lampara-plana" }),
    { lugar: "mesa", lleva: ["mesa"], avisos: 1 });
  pon("lampara-pie", receta("lampara-pie", [acostada("base", 360, 360, -60, -60, 0), deLado("pie", 60, 1250, 30, 90, 18),
    acostada("plato", 240, 240, 0, 0, 1268, { huecos: [circ(6, 120, 120)] }), ...pantalla(1286, 300)]),
  { lugar: "suelo", lleva: ["persona", "luz"], avisos: 0, por: "hoyo" });
  pon("lampara-techo", receta("lampara-techo", [acostada("tapa", 300, 300, 0, 0, 282, { huecos: [circ(5, 150, 150)] }),
    deFrente("faldon-a", 300, 282, 0, 0, 0), deFrente("faldon-a", 300, 282, 0, 282, 0),
    deLado("faldon-b", 264, 282, 0, 18, 0), deLado("faldon-b", 264, 282, 282, 18, 0)]),
  { lugar: "techo", lleva: ["techo", "luz"], avisos: 0, por: "hoyo" });
  pon("aplique", receta("aplique", [deFrente("placa", 160, 300, 0, 132, 0), acostada("repisa", 160, 132, 0, 0, 40),
    deFrente("pantalla", 160, 200, 0, 0, 58)]),
  { lugar: "pared", lleva: ["pared", "luz"], avisos: 1 });

  // ── Juegos ──
  pon("bartop", receta("bartop", [acostada("base", 464, 400, 18, 0, 0), deLado("costado", 400, 450, 0, 0, 0),
    deLado("costado", 400, 450, 482, 0, 0), deFrente("marco", 464, 300, 18, 200, 150, { huecos: [rect(364, 220, 50, 40)] }),
    acostada("panel", 464, 150, 18, 20, 120, { componentes: [120, 200, 280].map((x) => ({ componente: "boton-30", x, y: 75 })) })]),
  { lugar: "mesa", lleva: ["mesa", "pantalla", "botones"], avisos: 0 });
  pon("taca-taca", receta("taca-taca", [acostada("cancha", 1000, 600, 0, 0, 0),
    deFrente("pared-larga", 1000, 100, 0, -18, 0, { huecos: [circ(8.5, 300, 70), circ(8.5, 700, 70)] }),
    deFrente("pared-larga", 1000, 100, 0, 600, 0), deLado("pared-corta", 600, 100, -18, 0, 0), deLado("pared-corta", 600, 100, 1000, 0, 0)],
  { extras: [{ id: "barra", forma: "barra-redonda", material: "acero", medidas: [16], largo: 900, corte: "mano", cantidad: 2 }],
    ensamble: [{ pieza: "barra", copia: 0, pos: [300, -150, 70], rot: [-90, 0, 0], explota: [0, 0, 120] },
      { pieza: "barra", copia: 1, pos: [700, -150, 70], rot: [-90, 0, 0], explota: [0, 0, 120] }] }),
  { lugar: "mesa", lleva: ["mesa", "mangos"], avisos: 0 });
  pon("base-de-baile", receta("base-de-baile", [acostada("tarima", 900, 900, 0, 0, 40), deLado("apoyo", 900, 40, 0, 0, 0),
    deLado("apoyo", 900, 40, 441, 0, 0), deLado("apoyo", 900, 40, 882, 0, 0)]),
  { lugar: "suelo", lleva: ["persona"], avisos: 0 });

  // ── Lo que Talla no sabe dónde va ──
  pon("letrero", receta("letrero", [acostada("placa", 300, 120, 0, 0, 0)]), { lugar: "", lleva: [], avisos: 0 });
  return C;
}
