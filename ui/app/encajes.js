// Talla, la interfaz: cómo encajan: las maneras de cada encaje, a la vista (ui/motor/encajes.js).
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { aLaVista, Cu, cuenta, decimal, E, esc, etapaLlega, fraseMotor, pintar, relojIA, T, toast, Tp, vistoDe } from "./indice.js";

// Cuando a Talla le faltó una decisión para poner los encajes (ui/motor/encajes.js: casos), la tomó la IA. Aquí la persona
// ve cada manera dibujada en las piezas de su propio diseño, cuál va y cuál eligió su IA, y puede cambiarla: Talla dibuja
// los encajes de nuevo con lo elegido y la IA escribe otra vez solo los pasos del armado. Ningún contorno viene de la IA.
//: Por diseño: {base: la receta que dejaron las formas, casos, elegidas: {clave: id}, o null si los encajes los dibujó la
//: IA con las piezas enteras, deLaIA: lo que eligió la IA, datos: el pedido, hechas: la idea y las formas, idea, rects,
//: conocidos, quiero: lo que la persona marcó y todavía no usa, abierto, vistas: {clave|id: {svg, falta}}, aviso}.
export const encajesDe = new WeakMap();
//: El dibujo de una manera: cuánto se abren las piezas (lo justo para ver la muesca sobre su ranura) y la forma de la
//: tarjeta, ancho / alto (la de .opcion.manera .opcion-dibujo en app.css).
const MANERA_ABRE = 0.5, MANERA_FORMA = 1.6;
// Cuánto se puede apartar del contorno de verdad el dibujo de una tarjeta, en mm: en la tarjeta es la décima parte de un
// punto de la pantalla. Sin esto, cada tarjeta de un diseño con curvas pesaba más de 1 MB y cada clic demoraba segundos.
const MANERA_FINO = 0.05;
/** De qué trata un caso, en una frase para la persona. */
function tituloCaso(c) {
  const [a, b] = c.piezas;
  return c.tipo === "cruce" ? Tp("«{a}» y «{b}» se cruzan en más de un lugar.", { a, b })
    : c.tipo === "apoyo" ? Tp("Un canto de «{a}» se apoya en «{b}», y ahí no cabe una espiga de las de siempre.", { a, b })
    : Tp("Las copias de «{a}» no se cruzan igual con las otras piezas.", { a });
}
/** Una manera en palabras: {nombre, pie: [frases]}, con las medidas que calculó Talla. */
function textoManera(c, o) {
  const [a, b] = c.piezas;
  if (o.clase === "muesca") {
    const v = { a: o.entra, b: c.piezas.find((p) => p !== o.entra), n: o.cuantas, hondo: decimal(o.hondo), largo: decimal(o.largo) };
    const afuera = o.desde === "afuera";
    return { nombre: afuera ? Tp("«{a}» entra de canto, y «{b}» se ranura desde afuera", v) : Tp("«{a}» entra de canto, y «{b}» se ranura desde adentro", v),
      pie: [afuera ? Tp("Muescas en «{a}»: {n}, de {hondo} mm de hondo. Ranuras en «{b}»: {n}, de {largo} mm, desde su orilla de afuera.", v)
        : Tp("Muescas en «{a}»: {n}, de {hondo} mm de hondo. Ranuras en «{b}»: {n}, de {largo} mm, desde su orilla de adentro.", v),
      ...(o.punta !== undefined ? [Tp("Al lado de cada muesca queda una punta de {punta} mm.", { punta: decimal(o.punta) })] : [])] };
  }
  if (o.clase === "ranura") {
    return { nombre: T("Una media ranura en cada una"),
      pie: [Tp("Una ranura hasta la mitad en cada pieza, en uno de los cruces: {la} mm en «{a}» y {lb} mm en «{b}». Con esas dos dejan de pisarse.",
        { a, b, la: decimal(o.largos[0]), lb: decimal(o.largos[1]) })] };
  }
  if (o.clase === "sin-encaje") {
    return { nombre: T("Solo se apoya"),
      pie: [Tp("Ese canto de «{a}» toca a «{b}» sin encaje. Es lo más simple de cortar, y las dos ya se sujetan con sus otros encajes.", { a, b })] };
  }
  if (o.clase === "espiga-corta") {
    return { nombre: T("Con una espiga corta"),
      pie: [Tp("Espigas en ese canto: {n}, de {largo} mm, con su caja en «{b}». Son más cortas que las de siempre, y dejan la pieza en su lugar al armar.",
        { b, n: o.cuantas, largo: decimal(o.largo) })] };
  }
  return { nombre: Tp("{n} piezas distintas", { n: o.en }),
    pie: [Tp("Las copias de «{a}» no se pueden cortar iguales: sus ranuras abren hacia lados distintos. Quedan como {n} piezas, iguales salvo en sus ranuras.", { a, n: o.en })] };
}
/** La manera que está marcada en un caso: la que la persona tocó, la que va en el diseño, o la única que hay. */
const maneraMarcada = (g, c) => g.quiero[c.clave] || (g.elegidas || {})[c.clave] || (c.opciones.length === 1 ? c.opciones[0].id : "");
/**
 * Cada manera de cada caso, dibujada en las piezas del caso y abierta en el aire: así se ve la muesca, la ranura o la
 * espiga. Las otras decisiones quedan como van en el diseño (o la primera de cada caso, si los encajes los dibujó la IA).
 * Se calcula una vez por diseño, al abrir: cada dibujo es una vuelta de TallaEncajes.poner.
 */
function dibujarManeras(g) {
  const fijas = g.elegidas || Object.fromEntries(g.casos.map((c) => [c.clave, c.opciones[0].id]));
  const hechas = new Map(), vistas = {};
  for (const c of g.casos) {
    const suyas = c.opciones.map((o) => {
      const d = { ...fijas, [c.clave]: o.id }, k = JSON.stringify(d);
      let x = null;
      try {
        if (!hechas.has(k)) hechas.set(k, TallaEncajes.poner(g.base, d));
        x = hechas.get(k);
      } catch {
        x = { faltan: [{ frase: "no pude calcular los encajes: {detalle}", valores: { detalle: "error" } }] };
      }
      return { o, x, recorte: x.faltan.length ? null : TallaEncajes.recorte(x.receta, g.base, c.piezas) };
    });
    // Lo propio de cada manera (TallaEncajes.propio) da dos cosas. Las marcas: en cada tarjeta, lo que corta ESA manera,
    // con la línea más gruesa. El foco: el lugar que miran todas las tarjetas del caso, que es el mismo, y así se
    // comparan. Con una sola manera no hay con qué comparar: va el dibujo entero.
    let propio = { marcas: [], focos: [] };
    try { propio = TallaEncajes.propio(suyas.map((s) => s.recorte), g.base); } catch { /* va el dibujo entero */ }
    suyas.forEach((s, n) => {
      const foco = propio.focos[n] || {}, marcas = propio.marcas[n] || {};
      let svg = "";
      try {
        if (s.recorte) svg = TallaDibujo.svg(Cu.de(s.recorte), { abre: MANERA_ABRE, fijo: true, fino: MANERA_FINO, titulo: textoManera(c, s.o).nombre,
          ...(Object.keys(foco).length ? { forma: MANERA_FORMA, foco: (cu) => foco[cu.id] || null, marcas: (cu) => marcas[cu.id] || null } : {}) });
      } catch { svg = ""; }
      vistas[c.clave + "|" + s.o.id] = { svg, falta: s.x.faltan.length ? s.x.faltan[0] : null };
    });
  }
  g.vistas = vistas;
}
function tarjetaManera(i, c, o, g) {
  const v = (g.vistas || {})[c.clave + "|" + o.id] || {}, t = textoManera(c, o);
  const va = !!g.elegidas && g.elegidas[c.clave] === o.id, deIA = !!g.deLaIA && g.deLaIA[c.clave] === o.id;
  const marca = va ? (deIA ? T("Va en este diseño: la eligió tu IA.") : T("Va en este diseño: la elegiste tú."))
    : deIA ? T("Es la que había elegido tu IA.") : "";
  const pie = [...t.pie, ...(v.falta ? [T("Talla no la puede dibujar junto con las otras maneras de este diseño.")] : [])];
  return `<button type="button" class="opcion manera" data-manera="${i}:${esc(o.id)}" aria-pressed="${maneraMarcada(g, c) === o.id}"${
    v.falta || c.opciones.length < 2 ? " disabled" : ""}>
      <span class="opcion-dibujo" aria-hidden="true">${v.svg || ""}</span>
      <span class="opcion-nombre" data-sin-traducir>${esc(t.nombre)}</span>
      ${marca ? `<span class="opcion-pie manera-cual" data-sin-traducir>${esc(marca)}</span>` : ""}
      ${pie.map((x) => `<span class="opcion-pie" data-sin-traducir>${esc(x)}</span>`).join("")}</button>`;
}
/** ¿Lo marcado es distinto de lo que va en el diseño, y hay una manera marcada en cada caso? */
export function manerasListas(g) {
  const todas = g.casos.every((c) => maneraMarcada(g, c));
  return todas && g.casos.some((c) => maneraMarcada(g, c) !== (g.elegidas || {})[c.clave]);
}
/** El bloque de la propuesta: cerrado dice que hay algo que elegir; abierto muestra cada caso con sus maneras dibujadas. */
export function comoEncajan() {
  const g = E.propuesta ? encajesDe.get(E.propuesta) : null;
  const elegibles = g ? g.casos.filter((c) => c.opciones.length > 1).length : 0;
  if (!g || !elegibles) return "";
  if (!g.abierto) {
    return `<div class="maneras"><p class="suave" data-sin-traducir>${esc(cuenta(elegibles, "En este diseño hay 1 encaje que se puede hacer de más de una manera.",
      "En este diseño hay {n} encajes que se pueden hacer de más de una manera."))} ${esc(g.elegidas ? T("Mira cuál va y cámbiala si quieres.")
      : T("Tu IA los dibujó a su manera. Si eliges tú, los dibuja Talla."))}</p>
        <button type="button" class="pz-boton" id="maneras-ver"${E.guardando ? " disabled" : ""}>Mira cómo encajan</button></div>`;
  }
  if (!g.vistas) return `<div class="maneras abierto"><p class="suave" role="status">Talla está dibujando cada manera…</p></div>`;
  const aviso = g.aviso && g.aviso.length ? `<div class="problemas" role="alert">
        <p>Con esas maneras los encajes no calzan. No se cambió nada:</p>
        <ul>${[...new Set(g.aviso.map(fraseMotor))].slice(0, 4).map((x) => `<li data-sin-traducir>${esc(x)}</li>`).join("")}</ul></div>` : "";
  return `<div class="maneras abierto">
      <p class="maneras-titulo">Cómo encajan</p>
      <p class="suave">Cada dibujo muestra de cerca las piezas de ese encaje, separadas. La línea gruesa es lo que corta esa manera.</p>
      ${g.casos.map((c, i) => `<div class="manera-caso" role="group" aria-label="${esc(tituloCaso(c))}" data-sin-traducir>
        <p>${esc(tituloCaso(c))}${c.opciones.length < 2 ? " " + esc(T("Talla sabe dibujarlo de una sola manera.")) : ""}</p>
        <div class="opciones">${c.opciones.map((o) => tarjetaManera(i, c, o, g)).join("")}</div></div>`).join("")}
      ${aviso}
      <p class="suave">Si cambias una, Talla dibuja los encajes de nuevo y tu IA escribe otra vez los pasos del armado. Lo demás no cambia, y puedes deshacerlo.</p>
      <div class="pz-pie">
        <button type="button" class="pz-boton pz-principal" id="maneras-usar"${manerasListas(g) && !E.guardando && !g.usando ? "" : " disabled"}>${
        g.usando ? "Talla está dibujando los encajes…" : "Usa estas maneras"}</button>
        <button type="button" class="pz-boton" id="maneras-cerrar"${g.usando ? " disabled" : ""}>Déjalo como está</button>
      </div></div>`;
}
/** Abre o cierra el bloque. Al abrir dibuja las maneras: son unas vueltas del motor, así que primero se dice. */
export function verManeras(abrir) {
  const g = E.propuesta ? encajesDe.get(E.propuesta) : null;
  if (!g) return;
  g.abierto = abrir;
  g.quiero = {};
  g.aviso = null;
  pintar();
  if (abrir && !g.vistas) setTimeout(() => { dibujarManeras(g); if (encajesDe.get(E.propuesta) === g) { pintar(); aLaVista(".maneras"); } }, 30);
}
/** La persona marca una manera («caso:id»). Todavía no cambia nada: cambia con «Usa estas maneras». */
export function elegirManera(dato) {
  const g = E.propuesta ? encajesDe.get(E.propuesta) : null, [i, id] = String(dato).split(":");
  const c = g && g.casos[Number(i)];
  if (!c || !c.opciones.some((o) => o.id === id)) return;
  if ((g.elegidas || {})[c.clave] === id) delete g.quiero[c.clave];
  else g.quiero[c.clave] = id;
  g.aviso = null;
  pintar();
}
/**
 * «Usa estas maneras»: Talla dibuja los encajes con lo que marcó la persona, sobre la receta que dejaron las formas, y el
 * diseño sigue como cualquier diseño por etapas desde ahí: se revisa, y la IA escribe de nuevo los pasos del armado. Llega
 * como una propuesta más, con su paso atrás. Si con esas maneras no se puede dibujar o algo no calza, no cambia nada.
 */
export function usarManeras() {
  const g = E.propuesta ? encajesDe.get(E.propuesta) : null;
  if (!g || E.pensando || E.etapas || E.guardando || !manerasListas(g)) return;
  const d = Object.fromEntries(g.casos.map((c) => [c.clave, maneraMarcada(g, c)]));
  const x = TallaEncajes.poner(g.base, d);
  if (x.faltan.length) return manerasNoCalzan(x.faltan, g);
  E.pidioCon = E.conTengo;
  E.enviado = g.datos;
  E.desde = Date.now();
  E.problemas = []; E.fallo = ""; E.negado = "";
  E.corrige = 0; E.manual = null; E.respaldo = null;
  // Desde los encajes: la idea y las formas son las del diseño. No se vuelve a una etapa anterior por su cuenta.
  E.etapas = { datos: g.datos, ahora: 2, hechas: g.hechas.slice(), repite: [0, 0, 0, 0], vuelve: TallaEtapas.VUELVE, conocidos: g.conocidos.slice(),
    falla: null, desde: Date.now(), porQueIA: null, idea: g.idea, rects: g.rects, intento: null, ejemplo: false, casos: null, perdido: null,
    vistos: null, deLaIA: g.deLaIA, maneras: g, vio: vistoDe.get(E.propuesta) || null, porVer: null };
  etapaLlega({ ok: true, etapa: "encajes", receta: x.receta, quien: "tu", espigas: x.espigas, ranuras: x.ranuras, decisiones: d, vistos: x.vistos });
}
/** Las maneras marcadas no sirven: el diseño queda como estaba, y el bloque dice por qué. */
export function manerasNoCalzan(problemas, de) {
  const g = de || (E.etapas && E.etapas.maneras);
  if (E.etapas && E.etapas.maneras) E.etapas = null;
  E.pensando = false;
  clearInterval(relojIA);
  if (g) g.aviso = problemas;
  toast("Con esas maneras los encajes no calzan. No se cambió nada.", { error: true });
  pintar();
  aLaVista(".maneras .problemas");
  return true;
}
