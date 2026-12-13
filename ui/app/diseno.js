// Talla, la interfaz: un diseño que llega: las revisiones de los motores, lo que le falta, los arreglos y la propuesta.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { aLaVista, baja, calcoDe, comoEncajan, comoSeHizo, COMPONENTE, cuenta, deCapa, decimal, E, ES_VISTA, esc,
  etapasDe, FORMA, host, incompletas, loQueVio, marcarEspera, MATERIAL, MATERIAL_EXTRA, materialesParaPedir, mirada,
  mirando, mostrarReceta, otrosDeReceta, paraIA, pintar, ponRelojIA, REGLA_REPUESTO, relojIA, superficie, T, toast,
  Tp } from "./indice.js";

export function problemasIA() {
  // Un pedido que no llegó a ser diseño (no hay IA instalada, se cortó, respondió otra cosa): queda escrito, no solo en un
  // aviso que se va a los segundos. Quien miró para otro lado tiene que encontrar qué pasó.
  if (!E.problemas.length && E.negado) {
    return `<div class="problemas" role="alert"><p>Tu IA no diseñó esa pieza, y dijo por qué:</p>
        <ul><li data-sin-traducir>${esc(E.negado)}</li></ul>
        <p class="suave" data-sin-traducir>${esc(T("Talla no hace esto:") + " " + T(REGLA_REPUESTO))}</p>
        <p class="suave">No se guardó ni se cambió nada.</p></div>`;
  }
  if (!E.problemas.length && E.fallo) {
    return `<div class="problemas" role="alert"><p>No salió ningún diseño:</p>
        <ul><li data-sin-traducir>${esc(T(E.fallo))}</li></ul>
        <p class="suave">No se guardó ni se cambió nada. Puedes pedirlo de nuevo.</p></div>`;
  }
  if (!E.problemas.length) return "";
  return `<div class="problemas" role="alert">
      <p>Tu IA mandó un diseño y Talla no lo aceptó:</p>
      <ul>${E.problemas.slice(0, 6).map((x) => `<li data-sin-traducir>${esc(
      typeof x === "string" ? T(x) : fraseJunta(x))}</li>`).join("")}</ul>
      <p class="suave">Vuelve a pedírselo, con más detalle.</p></div>`;
}
/**
 * Las frases del motor que dicen lo mismo de varias operaciones, en una sola línea con su cuenta. Doce veces «esta caja lleva
 * alivio» no informa doce veces: informa una y tapa lo que sí hay que leer.
 * Se juntan por la frase y por sus valores sin el número de operación, que es lo único que las distingue.
 */
export function agrupar(ps) {
  const juntas = new Map();
  for (const p of ps) {
    const { n, ...resto } = p.valores || {};
    const clave = p.frase + "\u0000" + JSON.stringify(resto);
    const ya = juntas.get(clave);
    if (ya) ya.cuantas++;
    else juntas.set(clave, { ...p, valores: { ...p.valores, n: p.valores && p.valores.n }, cuantas: 1 });
  }
  return [...juntas.values()];
}
/** Una frase agrupada, con «(×4)» detrás cuando se repite. */
export const fraseJunta = (p) => fraseMotor(p) + (p.cuantas > 1 ? Tp(" (en {n} operaciones)", { n: p.cuantas }) : "");

/** La misma frase en castellano y con los ids tal cual, sea cual sea el idioma de la pantalla: así se le devuelve a la IA. */
export const fraseParaIA = (p) => String(p.frase).replace(/\{(\w+)\}/g, (_, k) => (p.valores && k in p.valores ? String(p.valores[k]) : ""));

/** Una frase del motor ({frase, valores}) ya traducida, con los ids de la receta pasados a palabras. */
export function fraseMotor(p) {
  const v = { ...p.valores };
  if (v.material) v.material = T(MATERIAL[v.material] || v.material);
  if (FORMA[v.forma]) v.forma = T(FORMA[v.forma]);
  if (MATERIAL_EXTRA[v.materialExtra]) v.materialExtra = baja(T(MATERIAL_EXTRA[v.materialExtra]));
  if (COMPONENTE[v.componente]) v.componente = T(COMPONENTE[v.componente]);
  return Tp(p.frase, v);
}

//
// El código lo escriben ui/motor/corte.js (por dónde pasa la fresa) y ui/motor/codigo.js (el texto para el control de
// la máquina: Mach3, GRBL, Mach4 o LinuxCNC, el que la persona eligió en Ajustes). Aquí se
// muestra, se mira cortar y se manda a guardar. Guardar es de la app: bin/codigo.py revisa el texto con un programa
// aparte (bin/codigo_revisa.py) y solo si pasa lo escribe en la carpeta de la persona. La máquina no se toca.
/**
 * Todo lo que hoy impide cortar un diseño, según los motores: que se arme, que aguante, que la fresa pueda, que los
 * adornos se puedan hacer, que salga de lo que hay en el taller (si se pidió así) y que pase a código. Que falte medir la
 * superficie de corte no es culpa del diseño: eso se pide al guardar el código.
 * {crudos: cada problema tal como lo dijo su motor, juntos: los mismos con los repetidos en una línea}.
 */
export function revisarDisenio(receta, tengo) {
  const grave = (ps) => ps.filter((p) => !p.gravedad || p.gravedad === "bloquea");
  // Las piezas largas de un arcade de pie o de un taca taca grande llegan enteras, y la app las parte después de los
  // encajes (ui/motor/empalmes.js). Mientras van enteras, de ellas habla solo ese motor: que una no quepa en la superficie
  // de corte no es un problema del diseño. Lo que depende del lugar (¿sale de lo que hay?, ¿pasa a código?) se mira con
  // las piezas ya partidas de prueba, que cuenta las cubrejuntas; si no hay cómo partirlas, se mira sin ellas.
  const largas = new Set(TallaEmpalmes.largas(receta));
  let prueba = null, cabe = receta;
  if (largas.size) {
    try { prueba = TallaEmpalmes.partir(receta); } catch { prueba = null; }
    cabe = prueba && !prueba.faltan.length ? prueba.receta
      : { ...receta, piezas: receta.piezas.filter((p) => !largas.has(p.id)), ensamble: (receta.ensamble || []).filter((e) => !e || !largas.has(e.pieza)) };
  }
  const noArma = grave(TallaArmable.revisar(receta));
  const noAguanta = grave(TallaResiste.revisar(receta));
  const cortaMal = TallaFresas.revisar(receta).filter((p) => p.gravedad === "bloquea"
    && !(largas.has(p.valores && p.valores.pieza) && p.frase.includes("No cabe ni girada")));
  // Un diseño que se pidió con un dibujo calcado tiene que llevarlo en alguna pieza.
  const pedido = calcoDe.get(receta);
  const noAdorna = [...grave(TallaAdornos.revisar(receta)), ...(pedido && pedido.exige ? TallaAdornos.sinCalco(receta) : [])];
  const noEmpalma = grave(TallaEmpalmes.revisar(receta, prueba));
  const noAlcanza = tengo ? TallaAlcanza.revisar(cabe, tengo).filter((p) => p.gravedad === "bloquea") : [];
  const susTablas = (tengo || []).filter((x) => x.que === "tabla");
  const pasaMal = TallaCorte.plan(cabe, susTablas.length ? { tablas: susTablas } : undefined).problemas
    .filter((p) => p.gravedad === "bloquea" && p.clave !== "superficie");
  const fuera = [...noArma, ...noAguanta, ...agrupar(cortaMal), ...noAdorna, ...noEmpalma, ...noAlcanza];
  return { crudos: [...noArma, ...noAguanta, ...cortaMal, ...noAdorna, ...noEmpalma, ...noAlcanza, ...pasaMal],
    juntos: [...fuera, ...agrupar(pasaMal)], fuera };
}
/**
 * Lo que Talla le hace sola a una receta que llega. Con `partir`, primero las piezas largas: parte en dos cada una, con su
 * cubrejunta, y pone los dos pasos de cada empalme (ui/motor/empalmes.js). Todas o ninguna: si a una le falta lugar, la
 * receta sigue con sus piezas enteras y `partida.faltan` dice por qué. `antes` es el diseño del que salió, si lo hay: un
 * empalme suyo que la IA dejó de nombrar, con sus tres piezas todavía ahí, se conserva. Después, lo que tiene una sola
 * respuesta (ui/motor/arregla.js). Vuelve {receta, arreglos, partida}.
 */
export function arreglarLlegada(receta, antes, partir, calco) {
  // Antes que nada, el dibujo calcado: lo pone la app en cada calco de la receta, nunca la IA (ui/motor/adornos.js). Es
  // `calco` (el del pedido), o el del diseño del que salió esta receta.
  const dibujo = calco || calcoDe.get(antes) || TallaAdornos.dibujoDe(antes);
  try { receta = TallaAdornos.ponerCalco(receta, dibujo); } catch { /* la receta sigue como llegó */ }
  let base = receta, partida = null, n = 0;
  if (partir) {
    // Un motor que se cae con una receta rara no detiene el diseño: la receta sigue como llegó.
    try {
      const con = TallaEmpalmes.conservar(antes, receta);
      partida = TallaEmpalmes.partir(con);
      base = TallaEmpalmes.pasos(partida.receta);
      n = partidasDe(partida.receta) - partidasDe(con);      // cuántas piezas partió ahora, contando las copias
    } catch { partida = null; base = receta; n = 0; }
  }
  const a = TallaArregla.arreglar(base, { tablas: (E.pidioCon || []).filter((x) => x.que === "tabla"), varias: E.config.fresas === "varias" });
  if (dibujo) calcoDe.set(a.receta, { contornos: dibujo.contornos, modo: dibujo.modo, exige: !!dibujo.exige });
  return { receta: a.receta, arreglos: n > 0 ? [{ clave: "empalme", n }, ...a.arreglos] : a.arreglos, partida, partidas: Math.max(0, n) };
}
/** Cuántas piezas del diseño van partidas en dos, contando las copias. */
const partidasDe = (r) => TallaEmpalmes.de(r).reduce((a, x) => a + x.cantidad, 0);
/** Lo que hay que saber de un diseño con piezas partidas en dos, o "" si no lleva ninguna. Ya traducido, sin escapar. */
export function avisoEmpalme(r) {
  const n = partidasDe(r);
  return n ? cuenta(n, "Lleva 1 pieza partida en dos, con una cubrejunta pegada y atornillada sobre la junta. Ese empalme está sin probar: nadie ha cortado uno ni lo ha cargado. Corta primero una junta de prueba y trata de doblarla con las manos.",
    "Lleva {n} piezas partidas en dos, cada una con una cubrejunta pegada y atornillada sobre la junta. Ese empalme está sin probar: nadie ha cortado uno ni lo ha cargado. Corta primero una junta de prueba y trata de doblarla con las manos.") : "";
}
const revisados = new WeakMap();
/** Lo que le falta al diseño que se está mirando para poder cortarse. Una vez por receta y por máquina. */
export function pendientes(r) {
  if (!r) return { crudos: [], juntos: [], fuera: [] };
  const tengo = E.conTengo && E.propuesta === r ? E.conTengo : null;
  const clave = superficie() + "|" + TallaFresas.MAQUINA.margen + "|" + JSON.stringify(tengo || 0);
  let c = revisados.get(r);
  if (!c || c.clave !== clave) {
    try { c = { clave, ...revisarDisenio(r, tengo) }; } catch { c = { clave, crudos: [], juntos: [], fuera: [] }; }
    const sinEtapas = incompletas.get(r);
    if (sinEtapas) {
      // Un diseño por etapas que se mira antes de terminar: un boceto pasa todas las revisiones y no está listo.
      const p = { frase: "le faltan estas etapas del diseño: {etapas}", valores: { etapas: sinEtapas.map((x) => T(x)).join(", ") }, gravedad: "bloquea" };
      c.crudos.unshift(p);
      c.juntos.unshift(p);
    }
    revisados.set(r, c);
  }
  return c;
}
//: Lo que Talla arregló sola en cada diseño que llegó, para decirlo junto al diseño (ui/motor/arregla.js).
const arreglados = new WeakMap();
/** Una frase por cada cosa que Talla arregló sola, ya traducida. */
function frasesDeArreglos(as) {
  return (as || []).map((a) => (
    a.clave === "empalme" ? cuenta(a.n, "Partió en dos 1 pieza que no cabe entera en la máquina, y le puso su cubrejunta.", "Partió en dos {n} piezas que no caben enteras en la máquina, y le puso a cada una su cubrejunta.")
    : a.clave === "fresa-fina" ? Tp("Va con una fresa de {d} mm y no con la de {era}: la de {era} no entra en los encajes de este diseño.", { d: decimal(a.d), era: decimal(a.era) })
    : a.clave === "fresa" ? cuenta(a.n, "Puso la fresa y la pasada de este material en 1 operación.", "Puso la fresa y la pasada de este material en {n} operaciones.")
    : a.clave === "varias" ? (a.n === 1
      ? Tp("Dejó 1 pieza con la fresa de {gruesa} mm, que corta más rápido; el resto va con la de {fina} mm.", { gruesa: decimal(a.gruesa), fina: decimal(a.fina) })
      : Tp("Dejó {n} piezas con la fresa de {gruesa} mm, que corta más rápido; el resto va con la de {fina} mm.", { n: a.n, gruesa: decimal(a.gruesa), fina: decimal(a.fina) }))
    : a.clave === "forma" ? cuenta(a.n, "Cambió la forma de la fresa de 1 ranura por la de este material.", "Cambió la forma de la fresa de {n} ranuras por la de este material.")
    : a.clave === "hondo" ? cuenta(a.n, "Dejó 1 corte bajando justo el grueso del material.", "Dejó {n} cortes bajando justo el grueso del material.")
    : a.clave === "alivio" ? cuenta(a.n, "Le puso alivio a 1 caja de esquinas vivas.", "Les puso alivio a {n} cajas de esquinas vivas.")
    : a.clave === "puentes" ? cuenta(a.n, "Le puso puentes a 1 pieza que venía sin ellos.", "Les puso puentes a {n} piezas que venían sin ellos.")
    : a.clave === "armado" ? cuenta(a.n, "Ordenó 1 paso del armado.", "Ordenó {n} pasos del armado.") : "")).filter(Boolean);
}
/**
 * Anota qué reglas fallaron en un diseño de la IA (ui/motor/lecciones.js): el id de la regla y cuántas veces, nada del
 * diseño ni de lo que la persona escribió. Queda en la config de este computador y va en el pedido siguiente.
 */
export function anotarLecciones(problemas, tipo) {
  const antes = TallaLecciones.escribir(E.aprendido);
  E.aprendido = TallaLecciones.sumar(E.aprendido, problemas);
  const ahora = TallaLecciones.escribir(E.aprendido);
  if (ahora === antes) return;
  // Lo mismo, por tipo de objeto: es lo que la persona puede compartir con la comunidad, si quiere.
  E.porTipo = TallaLecciones.sumarPorTipo(E.porTipo, tipo, problemas);
  E.config.aprendido = ahora;
  E.config.aprendido_tipos = TallaLecciones.escribirPorTipo(E.porTipo);
  host.enviar("config", { aprendido: ahora, aprendido_tipos: E.config.aprendido_tipos });
}

/** Un diseño de la IA llega al taller como propuesta, pase o no las revisiones: se mira, y lo que le falta se dice. */
export function llegaDisenio(x, aviso, bien) {
  E.pila.push({ receta: E.receta, propuesta: E.propuesta, conTengo: E.conTengo });
  E.conTengo = E.pidioCon;
  E.nuevo = null;            // el diseño llegó: se vuelve al taller a mirarlo
  mirada.clave = "";
  clearTimeout(mirada.reloj);
  E.propuesta = x.receta;
  arreglados.set(x.receta, x.arreglos || []);
  E.ejemplo = !!x.ejemplo;      // la vista previa del navegador no tiene IA: responde un ejemplo y se dice
  E.paso = 0;
  E.problemas = []; E.fallo = ""; E.negado = "";
  E.pedido = "";
  pintar();
  mostrarReceta(x.receta, { bosquejo: true });
  if (E.sinGL) pintar();
  // Que llegó, se dice: la pantalla cambia sola de la mesa al taller y sin esto parece que el pedido se perdió.
  const faltan = pendientes(x.receta).juntos.length;
  toast(aviso || (E.ejemplo ? "Llegó un diseño de ejemplo. Aquí no hay IA."
    : faltan ? "Llegó tu diseño, pero todavía no se puede cortar. Mira qué le falta." : "Llegó tu diseño. Míralo antes de guardarlo."),
    bien ? {} : aviso || faltan ? { error: true } : {});
  aLaVista(".propuesta");
}
/**
 * La barra sobre el dibujo: la propuesta que espera un sí, o el borrador guardado al que le falta algo. Un diseño al que
 * le falta algo NO se esconde: se muestra con la lista de lo que falta, lo que Talla ya arregló sola y tres salidas
 * (que la IA lo corrija, guardarlo como borrador, quitarlo). El código G sigue bloqueado mientras falte algo.
 */
export function barraPropuesta() {
  const r = mirando();
  if (!r) return "";
  const falta = pendientes(r).juntos;
  const hechos = E.propuesta ? frasesDeArreglos(arreglados.get(E.propuesta)) : [];
  if (!E.propuesta && !falta.length) return "";
  const lista = falta.length ? `<div class="falta"><p data-sin-traducir>${esc(cuenta(falta.length, "Le falta 1 cosa para poder cortarse:", "Le faltan {n} cosas para poder cortarse:"))}</p>
        <ul>${falta.slice(0, 6).map((p) => `<li data-sin-traducir>${esc(fraseJunta(p))}</li>`).join("")}</ul>
        ${falta.length > 6 ? `<p class="suave" data-sin-traducir>${esc(Tp("Y {n} más de lo mismo.", { n: falta.length - 6 }))}</p>` : ""}</div>` : "";
  const arreglo = hechos.length ? `<details class="arreglado"><summary data-sin-traducir>${esc(cuenta(hechos.length,
      "Talla arregló 1 detalle sin volver a preguntarle a tu IA", "Talla arregló {n} detalles sin volver a preguntarle a tu IA"))}</summary>
        <ul>${hechos.map((h) => `<li data-sin-traducir>${esc(h)}</li>`).join("")}</ul></details>` : "";
  const hizo = E.propuesta ? etapasDe.get(E.propuesta) : null;
  const como = hizo ? `<details class="arreglado"><summary data-sin-traducir>${esc(cuenta(hizo.length, "Se hizo en 1 etapa", "Se hizo en {n} etapas"))}</summary>
        <ul>${hizo.map((h) => `<li data-sin-traducir>${esc(comoSeHizo(h))}</li>`).join("")}</ul></details>` : "";
  const corrige = falta.length ? `<button type="button" class="pz-boton pz-principal" id="corregir"${E.pensando ? " disabled" : ""}>Que tu IA lo corrija</button>` : "";
  if (!E.propuesta) {
    return `<div class="propuesta con-falta"><p>Este proyecto es un borrador: todavía no se puede cortar.</p>${lista}
        <div class="pz-pie">${corrige}</div></div>`;
  }
  return `<div class="propuesta${falta.length ? " con-falta" : ""}">
      <p>${deCapa.has(E.propuesta) ? "Así queda con lo que cambiaste en la capa creativa. No se guarda hasta que tú lo digas."
      : E.ejemplo ? "Aquí no se le pidió nada a ninguna IA: esta es la vista previa en el navegador y no tiene cómo llamarla. Lo que ves es un diseño de ejemplo, no lo que pediste. Para que tu IA lo diseñe, abre la app de Talla."
      : falta.length ? "Esto mandó tu IA. Todavía no se puede cortar, pero no se pierde: pídele que lo corrija, guárdalo como borrador o quítalo."
      : "Esto entendió tu IA. ¿Es lo que querías?"}</p>
      ${lista}${arreglo}${como}${loQueVio()}${comoEncajan()}
      <div class="pz-pie">${corrige}
        <button type="button" class="pz-boton${falta.length ? "" : " pz-principal"}" id="guardar"${E.guardando ? " disabled" : ""}>${
        E.guardando ? "Guardando…" : falta.length ? "Guárdalo como borrador" : "Guárdalo"}</button>
        <button type="button" class="pz-boton" id="quitar">${E.pila.length > 1 || (E.receta && E.propuesta.id === E.receta.id)
        ? "Deshaz el último cambio" : "Quita este diseño"}</button>
      </div></div>`;
}
/**
 * Le pide a la IA que corrija el diseño que se está mirando, con lo que los motores le encontraron. Lo aprieta la persona:
 * la primera corrección va sola, las siguientes se deciden mirando el diseño.
 */
export function corregirConIA(deVerdad) {
  const r = mirando(), falta = pendientes(r);
  if (!r || !falta.crudos.length || E.pensando) return;
  if (ES_VISTA && !deVerdad) return toast("Aquí no hay IA: esta es la vista previa en el navegador. Abre la app de Talla para corregirlo.", { error: true });
  const motivos = [...new Set(falta.crudos.map(fraseParaIA))].slice(0, 20);
  const { fresa, texto: mats } = materialesParaPedir({ material: r.material.tipo, grueso: r.material.grueso }, otrosDeReceta(r), r.union);
  // Si es el diseño que se acaba de pedir, va con lo mismo que se pidió. Si es uno guardado, con lo que dice su receta.
  const base = E.enviado && E.propuesta === r ? E.enviado : {
    texto: "Corrige este diseño para que se pueda armar y cortar.", tipo: r.categoria || "", estilo: typeof r.estilo === "string" ? r.estilo : "",
    material: r.material.tipo, union: r.union || "", grueso: String(r.material.grueso),
    ...(fresa ? { fresa: fresa.id, pasada: String(fresa.corte.pasada) } : {}), ...(mats ? { materiales: mats } : {}) };
  E.pidioCon = E.propuesta === r ? E.conTengo : null;
  E.enviado = { ...base, superficie: superficie(), margen: String(TallaFresas.MAQUINA.margen) };
  // Las fotos ya sirvieron en la idea y en las formas: una corrección arregla lo que falta, y solo la harían más lenta.
  delete E.enviado.rechazada; delete E.enviado.motivos; delete E.enviado.base; delete E.enviado.fotos;
  E.respaldo = null;
  E.corrige = motivos.length;
  // Desde qué se parte: cuánto le faltaba, y si es un proyecto guardado de la persona (su corrección se guarda sobre él).
  E.manual = { antes: falta.crudos.length, id: !E.propuesta && E.recetas.some((x) => x.id === r.id && x.origen === "mia") ? r.id : "" };
  E.pensando = true;
  E.problemas = []; E.fallo = ""; E.negado = "";
  E.desde = Date.now();
  clearInterval(relojIA);
  ponRelojIA(setInterval(marcarEspera, 1000));
  host.enviar("recetaPedir", { ...E.enviado, ...(E.pidioCon ? { tengo: JSON.stringify(E.pidioCon) } : {}),
    aprendido: TallaLecciones.escribir(E.aprendido), rechazada: paraIA(r), motivos: JSON.stringify(motivos) });
  pintar();
  aLaVista(".trabajando, .pensando");
}
