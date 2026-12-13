// Talla, la interfaz: un diseño nuevo, por etapas (ui/motor/etapas.js, bin/receta_etapas.py).
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { aLaVista, anotarLecciones, arreglarLlegada, cuenta, E, encajesDe, ES_VISTA, esc, fraseMotor, fraseParaIA,
  host, llegaDisenio, manerasNoCalzan, marcarEspera, mirarElDibujo, paraIA, pintar, ponRelojIA, relojIA,
  revisarDisenio, T, toast, Tp, vioDice, vistazoDe } from "./indice.js";

// Pedir la receta entera de una vez demoraba de 5 a 14 minutos y, si algo fallaba, no se sabía dónde. Ahora va en cuatro
// etapas chicas: la idea, las formas, los encajes y el armado. Cada una se pide sola, se revisa con los motores de siempre
// y se ve en la pantalla. Una etapa con algo pendiente vuelve una vez sola a la IA; un problema de una etapa anterior
// vuelve a esa etapa, una vez por diseño; después decide la persona: repetir la etapa, seguir igual o mirar lo que hay.
// Los encajes los calcula Talla (ui/motor/encajes.js) y solo lo que no sabe hacer va a la IA.
//
// E.etapas: {datos: el pedido, sin etapa; ahora: la etapa en curso (0 a 3); hechas: [{receta, idea, quien ("ia", "app",
// "nada", "ambas": la IA decidió y Talla dibujó, o "tu": decidió la persona y Talla dibujó), s, vueltas, nuevos, arreglos, espigas, ranuras}]; repite: cuántas veces volvió sola cada etapa; vuelve: cuántas veces se
// volvió a una anterior; conocidos: claves de lo que la persona vio y siguió igual; falla: null o {indice, error,
// problemas}; desde: cuándo partió la etapa; porQueIA: por qué los encajes fueron a la IA; idea y rects: lo de la etapa 1;
// intento: {i, hecha}, la versión de una etapa que se está repitiendo; ejemplo: la vista previa; casos: los casos de los
// encajes que se le están preguntando a la IA (ui/motor/encajes.js), o null; perdido: {i, s, vueltas}, lo que demoró un
// intento de la etapa `i` que no dejó nada; vistos: los casos de los encajes de este diseño, con sus maneras; deLaIA: la
// manera que eligió la IA en cada caso; maneras: el diseño del que parte un cambio de maneras que hizo la persona;
// vio: la mirada al dibujo de este diseño, o null ({estado: "mira" mientras la IA mira, "saltada" si la persona siguió sin
// ella, o "lista"; veo; cambios; corrigio: si lo corregido quedó; vuelve: si la corrección volvió a la idea; hoja: el
// dibujo que miró; fallo: no alcanzó a mirar}); porVer: lo que vio de la forma de algunas piezas, para las formas que
// se hacen de nuevo después de rehacer la idea}.
// null: no hay ninguno.
export const enPausa = () => !!(E.etapas && E.etapas.falla && !E.pensando);
//: Las etapas que miran las fotos de referencia, y cuántas van a lo más. Los mismos ETAPAS_CON_FOTO y MAX_FOTOS de
//: bin/receta.py (pruebas/test_app.py).
const FOTO_ETAPAS = ["idea", "formas"];
export const FOTOS_MAX = 4;
//: Mirar el dibujo: después de las formas, Talla dibuja el diseño armado en cuatro vistas (ui/motor/vistas.js) y tu IA lo
//: mira, con tu pedido y tus fotos. Los topes de lo que responde (MAX_VISTOS, LARGO_VEO, LARGO_CAMBIO y LARGO_PORQUE de
//: bin/receta_charla.py) y cuántas fotos de referencia van con la hoja (FOTOS_AL_MIRAR de bin/receta.py).
//: `largo`: lo que pesa, a lo más, la lista de lo que vio cuando vuelve a una etapa (MAX_VISTAZO, y «vistazo» en app.json).
export const VISTAZO = { cambios: 5, veo: 600, dice: 200, porque: 300, fotos: 3, largo: 16000 };
//: Lo que tu IA vio al mirar el dibujo de cada diseño ({veo, cambios, corrigio, hoja…}). Va en la propuesta.
export const vistoDe = new WeakMap();

//: Un diseño por etapas que se mira sin terminar: los nombres de las etapas que le faltan. Va en lo que le falta.
export const incompletas = new WeakMap();
//: Cómo se hizo cada diseño por etapas: quién hizo cada una y cuánto demoró.
export const etapasDe = new WeakMap();
export const reloj = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
export const motivosDe = (ps) => JSON.stringify([...new Set(ps.map(fraseParaIA))].slice(0, 20));

export function empezarEtapas(datos, calco) {
  E.enviado = datos;            // «Que tu IA lo corrija» va después con este mismo pedido
  // `calco`: el dibujo que calcó la persona ({contornos, modo}), si calcó uno. Se le pone a cada etapa que llega.
  E.etapas = { datos, calco: calco || null, ahora: 0, hechas: [], repite: [0, 0, 0, 0], vuelve: 0, conocidos: [], falla: null, desde: Date.now(),
    porQueIA: null, idea: null, rects: null, intento: null, ejemplo: false, casos: null, perdido: null,
    vistos: null, deLaIA: null, maneras: null, vio: null, porVer: null };
  etapaPedir(0);
}
/**
 * Pide la etapa `i`. `extra` va a la IA cuando la etapa se repite: lo que le falta (motivos) y su respuesta anterior.
 * Con `opc.ia`, los encajes van directo a la IA, sin que Talla lo intente.
 *
 * Los encajes tienen tres caminos, en este orden. Talla los pone sola. Si le falta una decisión y sabe dibujar las maneras
 * (`casos`), la IA elige una de cada caso y Talla dibuja: ningún contorno viene de la IA. Si ni eso, o si lo dibujado no
 * pasa las revisiones, la etapa va a la IA con las piezas enteras, como siempre.
 */
export function etapaPedir(i, extra, opc) {
  const et = E.etapas, id = TallaEtapas.IDS[i];
  et.ahora = i;
  et.falla = null;
  et.desde = Date.now();
  et.hechas.length = Math.min(et.hechas.length, i);       // lo de esta etapa en adelante se hace de nuevo
  E.pensando = true;
  clearInterval(relojIA);
  ponRelojIA(setInterval(marcarEspera, 1000));
  const antes = i > 0 ? et.hechas[i - 1] : null;
  et.casos = null;
  if (i < 2) { et.vistos = null; et.deLaIA = null; }       // las formas cambian: los casos de los encajes son otros
  if (et.perdido && et.perdido.i !== i) et.perdido = null;
  if (id === "encajes" && !et.ejemplo && !(opc && opc.ia)) {
    const x = TallaEncajes.poner(antes.receta);
    if (!x.faltan.length) {
      return etapaLlega({ ok: true, etapa: id, receta: x.receta, quien: x.sinEncaje ? "nada" : "app", espigas: x.espigas, ranuras: x.ranuras });
    }
    et.porQueIA = x.faltan;
    // Lo que falta es una decisión y Talla sabe dibujar las maneras: se le pregunta eso a la IA, y nada más.
    et.vistos = x.casos && x.casos.length ? x.casos : null;
    if (et.vistos) et.casos = x.casos;
  }
  // La idea se corrigió por lo que tu IA vio en el dibujo, y las formas se hacen de nuevo. Las piezas que en la idea siguen
  // igual conservan la forma que ya tenían (ui/motor/etapas.js: conservar), y a la IA se le piden solo las demás: van como
  // su respuesta anterior, y ella manda solo las que cambia. Si no falta ninguna, la etapa la hace Talla, sin pedir nada.
  // Una sola vez por diseño: si lo conservado no pasa las revisiones, la etapa va entera a la IA, como siempre.
  if (id === "formas" && !extra && !(opc && opc.ia) && !et.ejemplo && antes && et.vio && et.vio.antes) {
    const de = et.vio.antes, porVer = et.porVer || [];
    et.vio.antes = null;
    const c = de.idea !== et.idea
      ? TallaEtapas.conservar(antes.receta, et.idea, de.formas, de.idea, porVer.flatMap((x) => x.piezas || [])) : null;
    if (c && c.conservadas.length) {
      et.vio.conservo = c.conservadas.length;
      if (!c.faltan.length && !porVer.length) {
        return etapaLlega({ ok: true, etapa: id, receta: TallaAdornos.sinDibujo(c.receta), quien: "app" });
      }
      // Lo que falta dibujar va como un aviso de la app, en castellano, igual que los de una etapa que se repite.
      const faltan = c.faltan.slice(0, 20).map((f) => `${f.id}: todavía es su rectángulo de ${f.ancho} × ${f.alto} mm. Dibuja su forma, como dice la idea.`);
      extra = { rechazada: paraIA(c.receta), ...(faltan.length ? { motivos: JSON.stringify(faltan) } : {}) };
    }
  }
  // Las fotos de referencia van solo a las etapas que las miran: la idea y las formas.
  const { fotos, ...datos } = et.datos;
  host.enviar("recetaPedir", { ...datos, ...(fotos && FOTO_ETAPAS.includes(id) ? { fotos } : {}),
    etapa: id, aprendido: TallaLecciones.escribir(E.aprendido),
    ...(antes ? { parcial: paraIA(antes.receta) } : {}),
    ...(id === "formas" && et.idea ? { idea: JSON.stringify(et.idea) } : {}),
    ...(et.casos ? { casos: JSON.stringify(TallaEncajes.paraPedir(et.casos)) } : {}),
    // Lo que tu IA vio en el dibujo y es de la forma de una pieza: va a las formas que se hacen después de rehacer la idea.
    ...(id === "formas" && et.porVer && et.porVer.length && !(extra && extra.vistazo) ? { vistazo: vistazoDe(et.porVer) } : {}),
    ...(extra || {}) });
  pintar();
  aLaVista(".trabajando, .etapas-caja");
  return true;
}
/** Lo que se le manda a la IA para repetir la etapa `i` de `hecha`: lo que le falta y su respuesta anterior. */
const repeticion = (i, hecha, problemas) => ({ motivos: motivosDe(problemas),
  ...(i === 0 ? { idea: JSON.stringify(hecha.idea) } : { rechazada: paraIA(hecha.receta) }) });
/**
 * Llegó una etapa. Se arregla lo que tiene una sola respuesta, se revisa con los motores y se decide: sigue, se repite,
 * vuelve a una etapa anterior o se detiene. Devuelve false solo si ni la idea llegó: eso sigue como cualquier pedido fallido.
 */
export function etapaLlega(r) {
  const et = E.etapas, i = et.ahora, id = TallaEtapas.IDS[i];
  E.pensando = false;
  clearInterval(relojIA);
  const s = Math.max(0, Math.round((Date.now() - et.desde) / 1000));
  const intento = et.intento && et.intento.i === i ? et.intento : null;
  const previa = intento ? intento.hecha : null;
  // `visto`: esta etapa se repitió para corregir lo que la IA vio en el dibujo. `resto`: las etapas siguientes que ya
  // estaban hechas cuando se volvió a la idea, por si la idea de antes es la que queda.
  const visto = !!(intento && intento.visto), resto = (intento && intento.resto) || null;
  et.intento = null;
  const perdido = et.perdido && et.perdido.i === i ? et.perdido : null;
  et.perdido = null;
  // La IA no está o no respondió (su código lo dice): la etapa se detiene, con sus salidas. «datos» es otra cosa: el
  // pedido de decisiones no alcanzó a salir, y la etapa va con las piezas enteras.
  const sinIA = r.ok === false && r.codigo && r.codigo !== "datos";
  // Si en vez de decisiones llega una receta, es la etapa hecha por la IA con las piezas enteras: se toma, no se bota.
  if (id === "encajes" && et.casos && !sinIA && !(r.ok && r.receta)) {
    // Llegaron las decisiones de la IA: Talla dibuja con ellas, con el mismo código de siempre. Si la IA dijo que ninguna
    // manera sirve, si su respuesta no se lee o si con ella no se puede dibujar, la etapa va a la IA con las piezas
    // enteras. Lo que demoró este intento se suma a la etapa.
    const casos = et.casos;
    et.casos = null;
    const dec = r.ok ? TallaEncajes.decisiones(casos, r.decisiones) : null;
    const x = dec ? TallaEncajes.poner(et.hechas[i - 1].receta, dec) : null;
    if (!x || x.faltan.length) {
      if (x) et.porQueIA = x.faltan;
      if (previa) et.intento = { i, hecha: previa };
      et.perdido = { i, s: s + (perdido ? perdido.s : 0), vueltas: (r.vueltas || 1) + (perdido ? perdido.vueltas : 0) };
      return etapaPedir(i, null, { ia: true });
    }
    et.deLaIA = dec;
    r = { ok: true, etapa: id, receta: x.receta, quien: "ambas", espigas: x.espigas, ranuras: x.ranuras, vueltas: r.vueltas, modelo: r.modelo,
      decisiones: dec, vistos: x.vistos };
  }
  et.casos = null;
  if (!r.ok && visto && previa) {
    // La corrección de lo que la IA vio en el dibujo no llegó. No es una falla del diseño: queda el de antes, y sigue.
    et.hechas[i] = previa;
    if (resto) et.hechas.push(...resto);
    if (et.vio) { et.vio.estado = "lista"; et.vio.corrigio = false; }
    return seguirEtapas();
  }
  if (!r.ok) {
    if (i === 0 && !previa) { E.etapas = null; return false; }
    // Lo que ya se hizo no se pierde: si esta etapa se estaba repitiendo, queda la versión de antes.
    if (previa) et.hechas[i] = previa;
    et.falla = { indice: i, error: r.error || "Tu IA no pudo con esto.", plantilla: r.plantilla, valores: r.valores,
      problemas: (r.problemas || []).map((t) => ({ frase: String(t), valores: {}, crudo: true })) };
    toast("El diseño se detuvo en «{etapa}».", { valores: { etapa: T(TallaEtapas.ETAPAS[i].nombre) }, error: true });
    pintar();
    aLaVista(".etapa-falla");
    return true;
  }
  if (r.ejemplo) et.ejemplo = true;
  // Lo que tiene una sola respuesta lo arregla Talla, igual que con un diseño entero (ui/motor/arregla.js). Con los encajes
  // ya puestos, antes parte las piezas largas (ui/motor/empalmes.js): en la idea y en las formas van enteras.
  // El dibujo calcado: el de este pedido, o el que ya trae el diseño de la etapa anterior. Desde las formas tiene que ir.
  const calco = et.calco ? { ...et.calco, exige: i >= 1 && !et.ejemplo }
    : TallaAdornos.dibujoDe(i > 0 && et.hechas[i - 1] ? et.hechas[i - 1].receta : null);
  const arreglo = arreglarLlegada(r.receta, null, !et.ejemplo && (id === "encajes" || id === "armado"), calco);
  // La app no encontró dónde partir una pieza larga. Eso no lo arreglan otros encajes: es de las formas.
  const sinPartir = !!(arreglo.partida && arreglo.partida.faltan.length);
  let crudos = [];
  // Un motor que se cae con una receta rara no detiene el diseño: lo revisa de nuevo el taller (pendientes) al mirarlo.
  try { if (!et.ejemplo) crudos = revisarDisenio(arreglo.receta, E.pidioCon).crudos; } catch { crudos = []; }
  if (id === "formas" && !et.ejemplo) {
    crudos = crudos.concat(TallaEtapas.fueraDelRectangulo(arreglo.receta, et.rects),
      TallaEtapas.apoyosPerdidos(arreglo.receta, et.hechas[0] && et.hechas[0].receta));
  }
  const rep = TallaEtapas.repartir(crudos, i, et.conocidos);
  const nuevos = [...rep.ahora, ...(rep.antes ? rep.antes.problemas : [])];
  const quien = r.quien || "ia";
  if (nuevos.length && quien === "ia" && !et.ejemplo) anotarLecciones(nuevos, arreglo.receta.categoria);
  let hecha = { receta: arreglo.receta, idea: r.idea, quien, s: s + (previa ? previa.s : 0) + (perdido ? perdido.s : 0),
    vueltas: (r.vueltas || 1) + (previa ? previa.vueltas : 0) + (perdido ? perdido.vueltas : 0),
    nuevos, arreglos: arreglo.arreglos, espigas: r.espigas || 0, ranuras: r.ranuras || 0, modelo: r.modelo || null,
    decisiones: r.decisiones || null, vistos: r.vistos || null, partidas: arreglo.partidas };
  // De dos versiones de la misma etapa queda la que tiene menos cosas pendientes. Si empatan, la de antes; salvo cuando
  // la nueva corrige lo que la IA vio en el dibujo: esa queda si no llega con más cosas pendientes.
  if (previa && (visto ? previa.nuevos.length < nuevos.length : previa.nuevos.length <= nuevos.length)) {
    hecha = { ...previa, s: hecha.s, vueltas: hecha.vueltas };
  }
  if (id === "idea") { et.idea = hecha.idea; et.rects = TallaEtapas.rectangulos(hecha.receta); }
  if (visto && previa && hecha.receta === previa.receta) {
    // La corrección de lo que la IA vio llegó con más cosas pendientes que el diseño de antes: queda el de antes, con las
    // etapas que ya tenía hechas, y sigue. No se repite nada por esto.
    et.hechas[i] = hecha;
    if (resto) et.hechas.push(...resto);
    if (et.vio) { et.vio.estado = "lista"; et.vio.corrigio = false; }
    return seguirEtapas();
  }
  if (hecha.nuevos.length) {
    if (hecha.quien === "tu") {
      // Las maneras que eligió la persona. Si lo dibujado no calza, no se cambia nada y se le dice por qué: aquí no se le
      // pide nada a la IA. Lo que el diseño ya traía de las etapas de antes sigue pendiente, como estaba.
      if (rep.ahora.length) return manerasNoCalzan(rep.ahora);
      et.conocidos.push(...hecha.nuevos.map(TallaEtapas.clave));
      et.hechas[i] = hecha;
      return seguirEtapas();
    }
    // Si lo único nuevo es una pieza larga sin dónde partirla, no se dibujan los encajes de nuevo ni se repite esta etapa:
    // se vuelve a las formas, más abajo, con el lugar exacto que falta.
    const soloPartir = sinPartir && !rep.ahora.length;
    if (hecha.quien === "app" && !soloPartir) {
      // Los encajes que calculó Talla no pasaron una revisión: los pone la IA, a su manera. Lo mismo con las formas que
      // Talla conservó después de corregir la idea: la etapa va entera a la IA, y ya no se dice que se conservaron.
      if (id === "formas" && et.vio) et.vio.conservo = 0;
      et.porQueIA = hecha.nuevos;
      return etapaPedir(i, null, { ia: true });
    }
    if (hecha.quien === "ambas" && !previa && !soloPartir) {
      // Lo que Talla dibujó con las decisiones de la IA no pasó una revisión: los pone la IA, con las piezas enteras. Lo
      // dibujado no se bota: de las dos versiones queda la que tiene menos cosas pendientes. Una sola vez: si lo dibujado
      // ya era la versión de antes, sigue como cualquier etapa con algo pendiente.
      et.porQueIA = hecha.nuevos;
      et.intento = { i, hecha };
      return etapaPedir(i, null, { ia: true });
    }
    if (et.repite[i] < TallaEtapas.REPITE && !soloPartir) {
      et.repite[i]++;
      et.intento = { i, hecha };
      return etapaPedir(i, repeticion(i, hecha, hecha.nuevos), { ia: true });
    }
    const atras = TallaEtapas.repartir(hecha.nuevos, i).antes;
    if (atras && et.vuelve < TallaEtapas.VUELVE) {
      // Lo que falta es de una etapa anterior (una pieza que no cabe, un tablero que no aguanta): se vuelve a esa etapa,
      // con lo que encontró esta, y lo de después se hace de nuevo.
      et.vuelve++;
      const suya = et.hechas[atras.indice];
      // La versión de antes queda con lo que le encontró esta etapa: si no, siempre ganaría a la nueva.
      et.intento = { i: atras.indice, hecha: { ...suya, nuevos: atras.problemas } };
      return etapaPedir(atras.indice, repeticion(atras.indice, suya, atras.problemas), { ia: true });
    }
    et.hechas[i] = hecha;
    et.falla = { indice: i, problemas: hecha.nuevos };
    toast("El diseño se detuvo en «{etapa}».", { valores: { etapa: T(TallaEtapas.ETAPAS[i].nombre) }, error: true });
    pintar();
    aLaVista(".etapa-falla");
    return true;
  }
  et.hechas[i] = hecha;
  if (visto && et.vio) { et.vio.estado = "lista"; et.vio.corrigio = true; }
  // Con las formas listas, tu IA mira el dibujo de lo que diseñó, una vez por diseño, antes de los encajes.
  return (id === "formas" && mirarElDibujo()) || seguirEtapas();
}
/** La etapa que sigue a la última hecha, o el diseño terminado. */
export function seguirEtapas() {
  const n = E.etapas.hechas.length;
  return n < TallaEtapas.IDS.length ? etapaPedir(n) : terminarEtapas();
}

/**
 * El diseño llega al taller como propuesta, terminado o no. Sin terminar («Míralo así») lleva en lo que le falta las
 * etapas que no se hicieron: un boceto de rectángulos pasa todas las revisiones y no está listo para cortar.
 */
export function terminarEtapas() {
  const et = E.etapas, n = et.hechas.length, ultima = et.hechas[n - 1];
  const arreglos = [];
  for (const h of et.hechas) for (const a of h.arreglos || []) if (!arreglos.some((b) => b.clave === a.clave)) arreglos.push(a);
  if (n < TallaEtapas.IDS.length) incompletas.set(ultima.receta, TallaEtapas.ETAPAS.slice(n).map((x) => x.nombre));
  if (!et.ejemplo) etapasDe.set(ultima.receta, et.hechas.map((h, k) => ({ id: TallaEtapas.IDS[k], quien: h.quien, s: h.s, vueltas: h.vueltas, modelo: h.modelo })));
  if (!et.ejemplo && et.vio) vistoDe.set(ultima.receta, et.vio);
  // El diseño del que partió un cambio de maneras queda como estaba antes de abrir el bloque: si la persona deshace el
  // cambio, vuelve a él cerrado y sin nada marcado.
  if (et.maneras) { et.maneras.abierto = false; et.maneras.quiero = {}; et.maneras.aviso = null; }
  // Si en los encajes hubo algo que decidir, queda a mano para que la persona lo vea y lo cambie (comoEncajan).
  const h2 = et.hechas[2], vistos = h2 ? h2.vistos || et.vistos : null;
  if (!et.ejemplo && vistos && vistos.length) {
    encajesDe.set(ultima.receta, { base: et.hechas[1].receta, casos: vistos, elegidas: h2.decisiones || null, deLaIA: et.deLaIA || null,
      datos: et.datos, hechas: et.hechas.slice(0, 2), idea: et.idea, rects: et.rects, conocidos: et.conocidos.slice(),
      quiero: {}, abierto: false, vistas: null, aviso: null, usando: false });
  }
  E.etapas = null;
  llegaDisenio({ receta: ultima.receta, arreglos, ejemplo: et.ejemplo });
  return true;
}
/** «Prueba esta etapa de nuevo»: con lo que le faltaba, si llegó algo; si la IA no respondió, el mismo pedido otra vez. */
export function repetirEtapa() {
  const et = E.etapas, f = et && et.falla;
  if (!f || E.pensando) return;
  const h = et.hechas[f.indice];
  const motivos = h && f.problemas.length && !f.problemas[0].crudo ? f.problemas : null;
  if (h) et.intento = { i: f.indice, hecha: h };
  E.desde = Date.now();
  etapaPedir(f.indice, motivos ? repeticion(f.indice, h, motivos) : null, { ia: !!motivos });
}
/** Lo que puso Talla en la etapa de los encajes: las espigas con sus cajas y los cruces con sus medias ranuras. */
function hizoTalla(h) {
  const cruces = (ahora) => cuenta(h.ranuras, ahora ? "La hizo Talla: 1 cruce, con una media ranura en cada pieza." : "Y 1 cruce, con una media ranura en cada pieza.",
    ahora ? "La hizo Talla: {n} cruces, con una media ranura en cada pieza." : "Y {n} cruces, con una media ranura en cada pieza.");
  if (!h.espigas && h.ranuras) return cruces(true);
  const espigas = cuenta(h.espigas, "La hizo Talla: 1 espiga con su caja.", "La hizo Talla: {n} espigas con sus cajas.");
  return h.ranuras ? `${espigas} ${cruces(false)}` : espigas;
}

/** Una línea por etapa: hecha (por quién y en cuánto), la de ahora (con su reloj), la que se detuvo o la que viene. */
function listaEtapas() {
  const et = E.etapas;
  return `<ol class="etapas por-etapa">${TallaEtapas.ETAPAS.map((x, i) => {
    const h = et.hechas[i], va = E.pensando && i === et.ahora, cayo = !E.pensando && et.falla && et.falla.indice === i;
    const mira = va && i === 1 && et.vio && et.vio.estado === "mira";
    // Cuántas piezas conservaron su forma al rehacer las formas después de corregir la idea (etapaPedir).
    const conserva = i === 1 && et.vio ? et.vio.conservo || 0 : 0;
    const dice = va ? (mira ? T("Tu IA está mirando el dibujo de lo que diseñó.")
        : et.intento && et.intento.i === i && et.intento.visto ? T("Tu IA está corrigiendo lo que vio en el dibujo.")
        : conserva && !(et.intento && et.intento.i === i) ? cuenta(conserva, "Talla conservó la forma de 1 pieza que ya estaba bien, y tu IA dibuja solo lo demás.",
          "Talla conservó la forma de {n} piezas que ya estaban bien, y tu IA dibuja solo lo demás.")
        : ES_VISTA ? T("La vista previa trae un ejemplo.") : et.casos ? T("Tu IA está decidiendo cómo van. Después los dibuja Talla.")
        : et.intento && et.intento.i === i ? T("Tu IA la está corrigiendo.")
        : T("Tu IA la está haciendo."))
      : cayo ? T("Aquí se detuvo.")
      : h ? (h.quien === "app" ? (i === 1 ? T("La hizo Talla: conservó las formas que ya estaban bien.") : hizoTalla(h))
        : h.quien === "ambas" ? Tp("Tu IA decidió cómo iban, en {t}, y los dibujó Talla.", { t: reloj(h.s) })
        : h.quien === "tu" ? T("Elegiste tú cómo van, y los dibujó Talla.")
        : h.quien === "nada" ? T("Esta unión no lleva encajes cortados.") : et.ejemplo ? T("Llegó el ejemplo.")
        : h.modelo ? Tp("La hizo tu IA en {t}, con {modelo}.", { t: reloj(h.s), modelo: nombreModelo(h.modelo) })
        : Tp("La hizo tu IA en {t}.", { t: reloj(h.s) }))
        + (h.partidas && i === 2 ? " " + cuenta(h.partidas, "Y Talla partió en dos 1 pieza larga, con su cubrejunta.", "Y Talla partió en dos {n} piezas largas, cada una con su cubrejunta.") : "")
        + (i === 1 && vioDice(et.vio, h.quien === "app") ? " " + vioDice(et.vio, h.quien === "app") : "")
        + (conserva && h.quien !== "app" ? " " + cuenta(conserva, "Talla conservó la forma de 1 pieza que ya estaba bien.", "Talla conservó la forma de {n} piezas que ya estaban bien.") : "")
      : "";
    return `<li class="${cayo ? "falla" : va ? "ahora" : h ? "hecho" : ""}" data-sin-traducir><span><b>${esc(T(x.nombre))}</b>
        <span class="hace">${esc(T(x.hace))}</span>${dice ? `<span class="dice">${esc(dice)}${va ? ' <span class="reloj-etapa" id="lleva-etapa"></span>' : ""}</span>` : ""}</span></li>`;
  }).join("")}</ol>
    ${E.pensando && et.vio && et.vio.estado === "mira" ? `<p class="suave">Talla dibujó el diseño armado, en cuatro vistas, y tu IA lo compara con lo que pediste. Si ve algo mal, lo corrige antes de seguir.</p>
      <div class="pz-pie"><button type="button" class="pz-boton" id="vistazo-saltar">Sigue sin que lo mire</button></div>` : ""}
    ${E.pensando && et.ahora === 2 && et.porQueIA ? `<p class="suave" data-sin-traducir>${esc(et.casos ? T("A Talla le falta una decisión para dibujar los encajes, y la toma tu IA:")
    : T("Talla no pudo poner los encajes sola, así que van a tu IA:"))} ${
    esc(et.porQueIA.slice(0, 2).map(fraseMotor).join(" · "))}</p>` : ""}`;
}
/** Dónde se detuvo y por qué, con las salidas. Lo de las etapas anteriores no se pierde. */
function fallaEtapa() {
  const et = E.etapas, f = et && !E.pensando ? et.falla : null;
  if (!f) return "";
  const hay = !!et.hechas[f.indice];
  const lineas = [...new Set(f.problemas.map((p) => (p.crudo ? p.frase : fraseMotor(p))))];
  return `<div class="problemas etapa-falla" role="alert">
      <p data-sin-traducir>${esc(f.plantilla ? Tp(f.plantilla, f.valores || {}) : f.error ? T(f.error) : cuenta(lineas.length, "Esta etapa llegó con 1 cosa que no calza:", "Esta etapa llegó con {n} cosas que no calzan:"))}</p>
      ${lineas.length ? `<ul>${lineas.slice(0, 6).map((t) => `<li data-sin-traducir>${esc(t)}</li>`).join("")}</ul>` : ""}
      ${lineas.length > 6 ? `<p class="suave" data-sin-traducir>${esc(Tp("Y {n} más de lo mismo.", { n: lineas.length - 6 }))}</p>` : ""}
      ${f.indice > 0 || hay ? `<p class="suave">Lo que ya se hizo no se pierde. Elige cómo seguir.</p>` : ""}
      <div class="pz-pie">
        <button type="button" class="pz-boton pz-principal" id="etapa-repite">Prueba esta etapa de nuevo</button>
        ${hay ? `<button type="button" class="pz-boton" id="etapa-sigue">Sigue con lo que hay</button>` : ""}
        ${et.hechas.length ? `<button type="button" class="pz-boton" id="etapa-mira">Míralo así</button>` : ""}
      </div></div>`;
}
const tituloEtapas = () => {
  const et = E.etapas;
  if (enPausa()) return Tp("Se detuvo en «{etapa}»", { etapa: T(TallaEtapas.ETAPAS[et.falla.indice].nombre) });
  return Tp("Etapa {n} de {total}: {etapa}", { n: et.ahora + 1, total: TallaEtapas.IDS.length, etapa: T(TallaEtapas.ETAPAS[et.ahora].nombre) });
};
/** La espera de un diseño por etapas, en la mesa: en qué etapa va, cuánto lleva y, si se detuvo, dónde y por qué. */
export function trabajandoPorEtapas() {
  const pausa = enPausa();
  return `<section class="trabajando${pausa ? " detenido" : ""}" id="trabajando">
      ${pausa ? "" : '<canvas class="lluvia" id="lluvia" aria-hidden="true"></canvas>'}
      <div class="trabajando-caja">
        <p class="rotulo">${pausa ? "Detenido" : ES_VISTA ? "Trayendo un diseño de ejemplo" : "Trabajando"}</p>
        <h2 id="mesa-titulo" class="pensando-titulo" role="status" data-sin-traducir>${esc(tituloEtapas())}</h2>
        ${pausa ? "" : '<p class="reloj" id="lleva" aria-hidden="true" data-sin-traducir></p>'}
        ${listaEtapas()}
        ${fallaEtapa()}
        ${pausa ? "" : `<p class="suave">${ES_VISTA ? "La vista previa busca un ejemplo: aquí no hay IA." : "Deja Talla abierta. Cada etapa aparece aquí cuando llega."}</p>`}
      </div>
    </section>`;
}
/** Lo mismo en el taller, cuando el diseño se pidió con palabras y sin la mesa. */
export function panelEtapas() {
  return `<div class="etapas-caja${enPausa() ? " detenido" : ""}">
      <p class="titulo-etapas" role="status" data-sin-traducir>${esc(tituloEtapas())}</p>
      ${listaEtapas()}${fallaEtapa()}</div>`;
}
/** Una línea de «Se hizo en 4 etapas». */
export function comoSeHizo(h) {
  const nombre = T(TallaEtapas.de(h.id).nombre);
  return h.quien === "app" ? Tp("{etapa}: la hizo Talla.", { etapa: nombre })
    : h.quien === "ambas" ? Tp("{etapa}: tu IA decidió, en {t}, y Talla dibujó.", { etapa: nombre, t: reloj(h.s) })
    : h.quien === "tu" ? Tp("{etapa}: elegiste tú, y Talla dibujó.", { etapa: nombre })
    : h.quien === "nada" ? Tp("{etapa}: no hacía falta.", { etapa: nombre })
    : h.modelo ? (h.vueltas > 1
      ? Tp("{etapa}: tu IA, con {modelo}, en {t} y {n} vueltas.", { etapa: nombre, modelo: nombreModelo(h.modelo), t: reloj(h.s), n: h.vueltas })
      : Tp("{etapa}: tu IA, con {modelo}, en {t}.", { etapa: nombre, modelo: nombreModelo(h.modelo), t: reloj(h.s) }))
    : h.vueltas > 1 ? Tp("{etapa}: tu IA, en {t} y {n} vueltas.", { etapa: nombre, t: reloj(h.s), n: h.vueltas })
    : Tp("{etapa}: tu IA, en {t}.", { etapa: nombre, t: reloj(h.s) });
}
/**
 * El nombre del modelo con que la IA hizo una etapa («sonnet» → «Sonnet»). Talla elige uno más chico donde el pedido es
 * chico (bin/receta_etapas.py: MODELOS); el de siempre de la persona no se nombra, porque Talla no lo conoce.
 */
const nombreModelo = (m) => String(m).charAt(0).toUpperCase() + String(m).slice(1);
