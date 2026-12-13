// Talla, la interfaz: conversar con tu IA sobre el diseño que se mira (bin/receta_charla.py).
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { aLaVista, E, ES_VISTA, esc, host, marcarEspera, materialEnFrase, MATERIALES_MAX, materialesParaPedir,
  mirando, motivosDe, otrosDeReceta, paraIA, pendientes, pintar, ponRelojIA, ponUltimaCharla, reloj, relojIA,
  superficie, T, toast, Tp, visor } from "./indice.js";

// Con un diseño a la vista, el cuadro de la izquierda es una conversación, como con un diseñador: se elige una pieza (en
// la lista o tocándola en el 3D) o el diseño entero, y se pregunta. La IA responde con palabras, y el diseño NO cambia.
// Si de la conversación salen cambios, se muestran en una lista con la pregunta «¿Quieres hacer estos cambios?». Solo con
// un sí se le pide a la IA que los haga, tocando solo las piezas que nombra cada cambio. Lo que llega es una propuesta:
// pasa las revisiones de siempre y se deshace con un paso.
// La conversación vive solo aquí, mientras la app está abierta: no se guarda en el proyecto, ni en la config, ni en
// `aprendido`. Cada vuelta es un proceso nuevo de la IA, así que cada pedido lleva la receta, la pieza y lo conversado.
//: Lo conversado, por diseño (el id de la receta): {turnos, piezas: [{id, copia}], escrito, fallo}.
export const charlas = new Map();
//: Los topes de lo que se manda: los de bin/receta_charla.py y app.json (LoMismoEnLosDosLados en pruebas/test_app.py).
const CHARLA = { texto: 2000, turnos: 12, largo: 40000, receta: 400000, piezas: 20, tengo: 4000 };
//: Las preguntas de tu IA antes de diseñar: cuántas, su largo, sus opciones y el tope del pedido con las respuestas. Los de
//: bin/receta_charla.py y bin/receta.py (PreguntarAntes en pruebas/test_app.py). `respuesta` es lo que se escribe en cada una.
export const PREGUNTAS = { cuantas: 3, largo: 200, opciones: 4, opcion: 80, pedido: 2000, respuesta: 300 };
export let relojCharla = 0;

export function charlaDe(r) {
  if (!r || !r.id) return null;
  let c = charlas.get(r.id);
  if (!c) charlas.set(r.id, (c = { turnos: [], piezas: [], escrito: "", fallo: "" }));
  return c;
}
/** Las piezas y los extras de un diseño, por los que se puede preguntar, con cuántas copias van en el ensamble. */
const piezasDe = (r) => [...(r.piezas || []), ...(r.extras || [])].map((p) => ({ id: p.id,
  n: Math.max(1, (r.ensamble || []).filter((e) => e.pieza === p.id).length) }));
/** Las piezas elegidas para conversar sobre `r` que siguen en el diseño: [{id, copia}]. [] es el diseño entero. */
export function piezasCharla(r) {
  const c = r && charlas.get(r.id);
  if (!c) return [];
  const hay = new Set(piezasDe(r).map((p) => p.id));
  c.piezas = c.piezas.filter((p) => hay.has(p.id));
  return c.piezas;
}
/** Suma o saca una pieza de la conversación; "" las suelta todas (el diseño entero). `copia` es la que se tocó en el 3D, o
 *  null. Tocar otra copia de una pieza elegida cambia la copia; tocar la misma, o la pieza en la lista, la saca. */
export function elegirPieza(id, copia) {
  const r = mirando(), c = charlaDe(r);
  if (!c) return;
  if (!id) c.piezas = [];
  else if (piezasDe(r).some((p) => p.id === id)) {
    const ya = c.piezas.find((p) => p.id === id), co = Number.isInteger(copia) && copia >= 0 ? String(copia) : "";
    if (!ya) { if (c.piezas.length < CHARLA.piezas) c.piezas.push({ id, copia: co }); }
    else if (co !== "" && ya.copia !== co) ya.copia = co;
    else c.piezas = c.piezas.filter((p) => p !== ya);
  }
  if (visor) visor.fijar(c.piezas.map((p) => p.id));
  pintar();
}
/** Lo conversado como va en el pedido: lo último que cabe, sin lo que la IA no necesita (cuál cambio se marcó). */
function charlaParaPedir(turnos) {
  let xs = turnos.slice(-CHARLA.turnos).map((t) => (t.quien === "persona"
    ? { quien: "persona", texto: t.texto, ...(t.piezas && t.piezas.length ? { piezas: t.piezas } : {}) }
    : { quien: "ia", texto: t.texto, ...(t.cambios.length ? { cambios: t.cambios.map((x) => ({ dice: x.dice, ...(x.tengo ? { tengo: x.tengo } : {}) })),
        ...(t.decidio ? { decidio: t.decidio } : {}) } : {}) }));
  let s = JSON.stringify(xs);
  while (s.length > CHARLA.largo && xs.length) s = JSON.stringify((xs = xs.slice(1)));
  return s;
}
/** Los cambios que propone una respuesta, en la forma que la app los manda de vuelta. Lo que no tiene esa forma se bota.
 *  Cada uno trae su razón («porque»). Uno del diseño entero puede traer otro material o grueso y otra unión; uno de unas
 *  piezas puede traer otro material para esas piezas, y el proyecto queda con un material más. */
export const cambiosLeidos = (xs) => (Array.isArray(xs) ? xs : []).filter((x) => x && typeof x.dice === "string" && x.dice.trim()
  && typeof x.porque === "string" && x.porque.trim()
  && (x.todo === true || (Array.isArray(x.piezas) && x.piezas.length && x.piezas.every((p) => typeof p === "string"))))
  .map((x) => ({ dice: x.dice.trim(), porque: x.porque.trim(), piezas: x.todo === true ? [] : x.piezas.slice(), todo: x.todo === true,
    ...(x.material && typeof x.material.tipo === "string" && Number.isFinite(x.material.grueso)
      ? { material: { tipo: x.material.tipo, grueso: x.material.grueso } } : {}),
    ...(x.todo === true && typeof x.union === "string" ? { union: x.union } : {}) }));
/**
 * Un cambio que propone otro material o grueso, frente a lo que hay: si Talla tiene una fresa para cortarlo con esa unión
 * (ui/motor/fresas.js) y si está en las tablas del taller (config «tengo»). `sabe` es false si la persona no anotó tablas.
 */
function materialDelCambio(x, r) {
  const m = x.material;
  if (!m) return null;
  const tablas = (E.tengo || []).filter((y) => y.que === "tabla");
  // Para unas piezas, la fresa tiene que entrar también en los encajes con los otros gruesos del proyecto.
  const gruesos = x.todo ? [m.grueso] : [...TallaGeo.materiales(r).map((y) => y.grueso), m.grueso];
  return { fresa: TallaFresas.paraProyecto(m.tipo, m.grueso, x.union || r.union, gruesos), sabe: tablas.length > 0,
    hay: tablas.some((y) => y.material === m.tipo && y.grueso === m.grueso) };
}
/** Si un cambio se puede marcar ya: uno de material necesita una fresa, y si no está en el taller, que la persona diga que lo compra. */
export function cambioListo(x, r) {
  const q = r && materialDelCambio(x, r);
  return !q || (!!q.fresa && (!q.sabe || q.hay || x.tengo === "compra"));
}

export function conversacion(r) {
  const c = charlaDe(r), elegidas = piezasCharla(r), ids = elegidas.map((p) => p.id), piezas = piezasDe(r);
  const aqui = !!E.charlando && E.charlando.de === r.id && E.charlando.que === "pregunta";
  const ocupado = !!E.charlando || E.pensando;
  const ultimo = c.turnos.length - 1;
  const turnos = c.turnos.map((t, i) => (t.quien === "persona"
    ? `<li class="charla-turno persona"><p class="charla-quien" data-sin-traducir>${esc(t.piezas && t.piezas.length
        ? Tp("Tú, sobre {piezas}", { piezas: t.piezas.map((x) => `«${x}»`).join(", ") }) : T("Tú"))}</p>
          <p class="charla-texto" data-sin-traducir>${esc(t.texto)}</p></li>`
    : `<li class="charla-turno ia"><p class="charla-quien">Tu IA</p>
          <p class="charla-texto" data-sin-traducir>${esc(t.texto)}</p>${cambiosHtml(t, i === ultimo && !ocupado, r)}</li>`)).join("");
  const espera = aqui ? `<li class="charla-turno ia espera"><p class="charla-quien">Tu IA</p>
        <p class="charla-espera"><span role="status">Está pensando. El diseño no cambia.</span>
        <span id="charla-lleva" data-sin-traducir>${esc(reloj(Math.max(0, Math.round((Date.now() - E.charlando.desde) / 1000))))}</span></p></li>` : "";
  // Una o varias piezas, o el diseño entero: las patas de un banco son varias piezas, y la pregunta es por todas juntas.
  const chips = `<div class="pz-chips charla-piezas" role="group" aria-labelledby="charla-sobre">
      <button type="button" class="pz-chip" data-charla-pieza=""${ocupado ? " disabled" : ""} aria-pressed="${!ids.length}">El diseño entero</button>
      ${piezas.map((p) => `<button type="button" class="pz-chip" data-charla-pieza="${esc(p.id)}" data-sin-traducir${ocupado ? " disabled" : ""
      } aria-pressed="${ids.includes(p.id)}">${esc(p.id + (p.n > 1 ? " ×" + p.n : ""))}</button>`).join("")}</div>`;
  const copias = elegidas.map((e) => {
    const n = piezas.find((p) => p.id === e.id).n;
    return e.copia !== "" && n > 1 ? `<p class="suave" data-sin-traducir>${esc(Tp("Tocaste la copia {n} de {total} de «{pieza}».",
      { n: Number(e.copia) + 1, total: n, pieza: e.id }))}</p>` : "";
  }).join("");
  return `<h2>Conversa con tu IA</h2>
      ${c.turnos.length || aqui ? "" : `<p class="suave">Pregúntale por el diseño o por una pieza. Te responde con palabras, y el diseño no cambia hasta que tú digas que sí.</p>`}
      ${c.turnos.length || aqui ? `<ol class="charla" aria-live="polite">${turnos}${espera}</ol>` : ""}
      ${c.fallo ? `<div class="problemas" role="alert"><p data-sin-traducir>${esc(T(c.fallo))}</p>
        <p class="suave">El diseño no cambió. Puedes preguntar de nuevo.</p></div>` : ""}
      <p class="rotulo" id="charla-sobre">Sobre qué</p>
      ${chips}
      <p class="suave charla-toca">Elige una o varias piezas, aquí o tocándolas en el 3D. Sin ninguna, hablas del diseño entero.</p>${copias}
      <label class="pz-campo"><span>${ids.length > 1 ? "Qué quieres saber de esas piezas" : ids.length ? "Qué quieres saber de esa pieza" : "Qué quieres saber"}</span>
        <textarea id="charla-texto" rows="3" maxlength="${CHARLA.texto}" data-sin-traducir
          placeholder="${esc(T(ids.length > 1 ? "¿Aguantan entre todas el peso?" : ids.length ? "¿Por qué esta pieza es distinta a las demás?"
          : "¿Cómo se sostiene? ¿Le falta algo?"))}">${esc(c.escrito)}</textarea></label>
      <div class="pz-pie"><button type="button" class="pz-boton pz-principal${aqui ? " anda" : ""}" id="charla-preguntar"${ocupado ? " disabled" : ""}>${
      aqui ? "Pensando…" : "Pregúntale"}</button>${c.turnos.length ? `
        <button type="button" class="pz-boton" id="charla-borrar"${ocupado ? " disabled" : ""}>Empieza de nuevo</button>` : ""}</div>
      ${ES_VISTA ? `<p class="aviso-vista">Esta es la vista previa en el navegador y aquí no hay IA: las respuestas son de ejemplo. Para conversar de verdad, abre la app de Talla.</p>` : ""}`;
}
/** Los cambios que propuso la IA en una respuesta. Solo los de la última respuesta se pueden aceptar, y de a uno o todos. */
function cambiosHtml(t, activo, r) {
  if (!t.cambios.length) return "";
  const abierto = activo && !t.decidio;
  // Con un sí, quedan a la vista los que se pidieron; los que no se marcaron no se hicieron.
  const vistos = t.decidio === "si" ? t.cambios.map((x, j) => [x, j]).filter(([, j]) => t.aceptados[j]) : t.cambios.map((x, j) => [x, j]);
  const lista = vistos.map(([x, j]) => {
    const donde = x.todo ? T("Rehace el diseño entero") : Tp("Toca: {piezas}", { piezas: x.piezas.join(", ") })
      + (x.material ? " · " + Tp("Pasan a {material}", { material: materialEnFrase(x.material.tipo, x.material.grueso) }) : "");
    const listo = cambioListo(x, r);
    return `<li><label class="charla-cambio">${abierto ? `<input type="checkbox" data-cambio="${j}"${t.marcados[j] ? " checked" : ""}${listo ? "" : " disabled"}>` : ""}
        <span data-sin-traducir>${esc(x.dice)}</span></label> <span class="suave" data-sin-traducir>${esc(donde)}</span>
        <p class="charla-porque" data-sin-traducir>${esc(Tp("Por qué: {porque}", { porque: x.porque }))}</p>${materialHtml(x, j, r, abierto)}</li>`;
  }).join("");
  const elegidos = t.cambios.filter((_, j) => t.marcados[j]);
  const titulo = t.decidio === "si" ? "Le pediste que hiciera estos cambios:" : t.decidio === "no" ? "No quisiste hacer estos cambios:"
    : abierto ? "¿Quieres hacer estos cambios?" : "Propuso estos cambios:";
  const resultado = t.decidio !== "si" ? "" : t.resultado === "hecho"
    ? `<p class="suave">Están a la vista, como propuesta. Si no te gustan, deshazlos arriba del 3D.</p>`
    : t.resultado === "fallo" ? `<p class="aviso-malo">Tu IA no pudo hacerlos. El diseño sigue como estaba.</p>` : "";
  const botones = !abierto ? "" : `<p class="suave">${elegidos.some((x) => x.todo) ? "Uno de estos cambios rehace el diseño entero."
      : "Tu IA toca solo las piezas que nombra cada cambio. Lo demás queda igual."}</p>
      <div class="pz-pie"><button type="button" class="pz-boton pz-principal" id="charla-si"${elegidos.length ? "" : " disabled"}>Sí, hazlos</button>
        <button type="button" class="pz-boton" id="charla-no">No</button></div>`;
  return `<div class="charla-cambios${abierto ? " abierto" : ""}"><p class="charla-pregunta">${titulo}</p>
      <ul>${lista}</ul>${resultado}${botones}</div>`;
}
/**
 * Lo que dice Talla de un cambio de material: si hay una fresa para cortarlo y si está en el taller. Si no está, la persona
 * dice si lo compra o no lo tiene, sin otro pedido a la IA: la respuesta va con la próxima pregunta.
 */
function materialHtml(x, j, r, abierto) {
  const q = materialDelCambio(x, r);
  if (!q) return "";
  if (!q.fresa) return `<p class="aviso-malo">Talla no tiene una fresa para cortar ese material de ese grueso con esta unión. Este cambio no se puede hacer.</p>`;
  if (!q.sabe) return "";
  if (q.hay) return `<p class="suave">Lo tienes en el taller.</p>`;
  if (x.tengo === "compra") return `<p class="suave">Lo vas a comprar: Talla no revisa que este cambio salga de lo que tienes.</p>`;
  if (x.tengo === "no") return `<p class="suave">No lo tienes: tu IA lo sabrá cuando le escribas de nuevo.</p>`;
  return `<p class="aviso-ojo">No lo tienes en el taller.</p>${abierto ? `<div class="pz-pie charla-material">
      <button type="button" class="pz-boton" data-compra="${j}">Lo voy a comprar</button>
      <button type="button" class="pz-boton" data-no-tengo="${j}">No lo tengo</button></div>` : ""}`;
}
/** «Lo voy a comprar» marca el cambio; «No lo tengo» lo desmarca. Las dos quedan en lo conversado. */
export function tengoMaterial(j, compra) {
  const c = charlaDe(mirando()), t = c && c.turnos[c.turnos.length - 1];
  if (!t || t.quien !== "ia" || t.decidio || !t.cambios[j] || !t.cambios[j].material || E.charlando || E.pensando) return;
  t.cambios[j].tengo = compra ? "compra" : "no";
  t.marcados[j] = compra;
  pintar();
  // Sin ese material, lo que sigue es preguntarle a tu IA por otro camino.
  const el = !compra && document.getElementById("charla-texto");
  if (el) el.focus();
}
/** Manda la pregunta escrita, sobre las piezas elegidas o el diseño entero. El diseño no cambia con una pregunta. */
export function preguntar() {
  const r = mirando(), c = charlaDe(r);
  if (!c || E.charlando || E.pensando) return;
  const texto = c.escrito.trim();
  const campo = () => { const el = document.getElementById("charla-texto"); if (el) el.focus(); };
  if (texto.length < 2) { toast("Escribe primero tu pregunta.", { error: true }); return campo(); }
  const receta = paraIA(r);
  if (receta.length > CHARLA.receta) return toast("Este diseño es demasiado grande para conversar sobre él.", { error: true });
  if (ES_VISTA) ponUltimaCharla(null);
  const antes = charlaParaPedir(c.turnos);
  const elegidas = piezasCharla(r);
  c.turnos.push({ quien: "persona", texto, piezas: elegidas.map((p) => p.id) });
  c.escrito = "";
  c.fallo = "";
  E.charlando = { de: r.id, que: "pregunta", desde: Date.now() };
  clearInterval(relojCharla);
  relojCharla = setInterval(marcarCharla, 1000);
  // Lo que le falta al diseño va con la pregunta: la IA puede explicarlo, pero no lo arregla sin un sí. Y lo que hay en el
  // taller, para que sepa si un material que propone está a mano.
  const tengo = JSON.stringify(E.tengo || []);
  host.enviar("recetaConversar", { receta, texto, charla: antes, motivos: motivosDe(pendientes(r).crudos),
    ...(elegidas.length ? { piezas: JSON.stringify(elegidas.map((p) => (p.copia !== "" ? { pieza: p.id, copia: p.copia } : { pieza: p.id }))) } : {}),
    ...((E.tengo || []).length && tengo.length <= CHARLA.tengo ? { tengo } : {}) });
  pintar();
  aLaVista(".charla-turno:last-child");
}
function marcarCharla() {
  const el = document.getElementById("charla-lleva");
  if (!E.charlando) return clearInterval(relojCharla);
  if (el) el.textContent = reloj(Math.max(0, Math.round((Date.now() - E.charlando.desde) / 1000)));
}
/** Sí o no a los cambios de la última respuesta. Con un sí, la IA los hace tocando solo las piezas que nombran. */
export function decidir(si) {
  const r = mirando(), c = charlaDe(r);
  if (!c || E.charlando || E.pensando) return;
  const t = c.turnos[c.turnos.length - 1];
  if (!t || t.quien !== "ia" || !t.cambios.length || t.decidio) return;
  if (!si) {
    t.decidio = "no";
    pintar();
    const el = document.getElementById("charla-texto");
    return el && el.focus();
  }
  const elegidos = t.cambios.filter((x, j) => t.marcados[j] && cambioListo(x, r));
  if (!elegidos.length) return;
  t.decidio = "si";
  t.aceptados = t.cambios.map((x, j) => t.marcados[j] && cambioListo(x, r));
  // Otro material, otro grueso u otra unión, si un cambio del diseño entero los trae: con eso se elige la fresa y se pide.
  const conMaterial = elegidos.find((x) => x.todo && x.material), conUnion = elegidos.find((x) => x.todo && x.union);
  const deUnas = conMaterial ? [] : elegidos.filter((x) => !x.todo && x.material);
  const mat = conMaterial ? conMaterial.material : { tipo: r.material.tipo, grueso: r.material.grueso };
  const union = conUnion ? conUnion.union : r.union;
  // Otro material para todo el diseño lo deja de un solo material. Otro para unas piezas suma uno: va con su fresa, como
  // los que ya tiene el proyecto, y la fresa de cada uno entra en los encajes con los demás.
  const otros = [];
  for (const o of conMaterial ? [] : [...otrosDeReceta(r), ...deUnas.map((x) => ({ material: x.material.tipo, grueso: x.material.grueso, para: "" }))]) {
    if ((o.material !== mat.tipo || o.grueso !== mat.grueso) && !otros.some((y) => y.material === o.material && y.grueso === o.grueso)) otros.push(o);
  }
  const { fresa, texto: mats } = materialesParaPedir({ material: mat.tipo, grueso: mat.grueso }, otros.slice(0, MATERIALES_MAX), union);
  // Un diseño hecho con lo que hay en el taller sigue siendo con lo que hay: va la misma lista y se revisa de nuevo. Con otro
  // material, también las tablas de ese material; si la persona lo va a comprar, ya no se revisa contra lo que tiene.
  const conTengo = E.propuesta === r ? E.conTengo : null, nuevos = conMaterial ? [conMaterial] : deUnas;
  E.pidioCon = !conTengo || !nuevos.length ? conTengo : nuevos.some((x) => x.tengo === "compra") ? null
    : [...(conMaterial ? [] : conTengo.filter((y) => y.que === "tabla")),
      ...(E.tengo || []).filter((y) => y.que === "tabla" && nuevos.some((x) => y.material === x.material.tipo && y.grueso === x.material.grueso)),
      ...conTengo.filter((y) => y.que === "extra")];
  E.pensando = true;
  E.cambia = true;
  E.corrige = 0;
  E.desde = Date.now();
  E.problemas = []; E.fallo = ""; E.negado = "";
  clearInterval(relojIA);
  ponRelojIA(setInterval(marcarEspera, 1000));
  // Lo que se manda se recuerda: si lo que vuelve no pasa una revisión, vuelve una vez a la IA con el mismo pedido.
  const enviado = { receta: paraIA(r), charla: charlaParaPedir(c.turnos),
    cambios: JSON.stringify(elegidos.map((x) => (x.todo ? { dice: x.dice, porque: x.porque, todo: true,
      ...(x.material ? { material: x.material } : {}), ...(x.union ? { union: x.union } : {}) }
      : { dice: x.dice, porque: x.porque, piezas: x.piezas, ...(x.material ? { material: x.material } : {}) }))),
    tipo: r.categoria || "", estilo: typeof r.estilo === "string" ? r.estilo : "", material: mat.tipo,
    union: union || "", grueso: String(mat.grueso),
    ...(fresa ? { fresa: fresa.id, pasada: String(fresa.corte.pasada) } : {}), ...(mats ? { materiales: mats } : {}),
    ...(E.pidioCon ? { tengo: JSON.stringify(E.pidioCon) } : {}),
    superficie: superficie(), margen: String(TallaFresas.MAQUINA.margen), aprendido: TallaLecciones.escribir(E.aprendido) };
  E.charlando = { de: r.id, que: "cambios", base: r, turno: t, desde: Date.now(), enviado, respaldo: null };
  host.enviar("recetaCambiar", enviado);
  pintar();
  aLaVista(".pensando");
}
export function borrarCharla() {
  const r = mirando(), c = charlaDe(r);
  if (!c || E.charlando || E.pensando) return;
  charlas.delete(r.id);
  if (visor) visor.fijar(null);
  pintar();
}
