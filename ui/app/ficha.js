// Talla, la interfaz: la ficha del proyecto: para qué es, cómo se usa, si aguanta, y eliminarlo.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { AJUSTE, AJUSTE_ES, alta, avisoEmpalme, baja, cobro, corte, creativa, cuenta, E, esc, ESTILO, FORMA,
  fraseMotor, hojasZona, host, imprime3d, listaCompra, MATERIAL, materialEnFrase, mirando, NO_ORIGINAL, pintar,
  planos, replicaFicha, suyo, T, Tp, ui, UN, UNION, UNO, USO_LLEVA, usoDe, zonaPublicar } from "./indice.js";

export function columna() {
  const r = mirando();
  if (!r) return "";
  const pestania = (id, texto) => `<button type="button" data-vista="${id}" aria-pressed="${E.vista === id}">${texto}</button>`;
  return `<div class="pz-seg pestanias no-impreso" role="group" aria-label="Qué mirar">${
    pestania("proyecto", "Proyecto") + pestania("planos", "Planos") + pestania("lista", "Lista") + pestania("creativa", "Creativa")
    + pestania("corte", "Corte") + pestania("modelo", "Imprimir 3D") + pestania("precio", "Precio")}</div>
      ${E.vista === "planos" ? planos() : E.vista === "lista" ? listaCompra() : E.vista === "creativa" ? creativa()
      : E.vista === "corte" ? corte() : E.vista === "modelo" ? imprime3d() : E.vista === "precio" ? cobro() : ficha()}`;
}

/**
 * Para qué es un repuesto y cómo calza, para su ficha. La marca y el modelo son texto de quien hizo el diseño (puede ser
 * otra persona): van como datos, sin traducir, y la marca se nombra solo como compatibilidad.
 */
function paraQue(r) {
  const p = r.para && typeof r.para === "object" ? r.para : {}, a = r.ajuste && typeof r.ajuste === "object" ? r.ajuste : null;
  const con = ["marca", "modelo", "anio"].map((k) => (typeof p[k] === "string" ? p[k] : "")).filter(Boolean).join(" ");
  return [
    ...(typeof p.pieza === "string" && p.pieza ? [["Qué pieza es", p.pieza]] : []),
    ...(con ? [["Compatible con", con]] : []),
    ...(a && AJUSTE[a.tipo] != null ? [["Ajuste", Tp("{ajuste}, con {n} mm de holgura", { ajuste: T(AJUSTE_ES[a.tipo]),
      n: String(Math.round(Number(a.holgura != null ? a.holgura : AJUSTE[a.tipo]) * 100) / 100) })]] : []),
  ];
}
function ficha() {
  const r = mirando();
  if (!r) return "";
  const m = r.material;
  const cortes = r.piezas.reduce((a, p) => a + p.cantidad, 0);
  const vaciados = r.piezas.reduce((a, p) => a + (p.huecos || []).length * p.cantidad, 0);
  const datos = [
    ["Tipo", T(UNO[r.categoria] || r.categoria)],
    ...(r.estilo ? [["Estilo", T(ESTILO[r.estilo] || r.estilo)]] : []),
    ["Material", TallaGeo.materiales(r).map((x, i) => (i ? materialEnFrase(x.tipo, x.grueso)
      : `${T(MATERIAL[x.tipo] || x.tipo)} ${Tp("de {n} mm", { n: x.grueso })}`)).join(", ")],
    ["Plancha", [...new Set(TallaGeo.materiales(r).map((x) => Tp("{a} × {b} mm", { a: x.plancha[0], b: x.plancha[1] })))].join(", ")],
    ["Unión", T(UNION[r.union] || r.union)],
    ["Por cortar", cuenta(cortes, "1 pieza", "{n} piezas")],
    ["Distintas", cuenta(r.piezas.length, "1 forma", "{n} formas")],
    ["Vaciados", cuenta(vaciados, "1 hueco", "{n} huecos")],
    ...((r.extras || []).length ? [["No corta la CNC", (r.extras || []).map((x) =>
      `${x.cantidad} × ${baja(T(FORMA[x.forma] || x.forma))}`).join(", ")]] : []),
    ...paraQue(r),
  ].map(([k, v]) => `<div class="dato"><dt data-sin-traducir>${esc(T(k))}</dt><dd data-sin-traducir>${esc(v)}</dd></div>`).join("");
  // Cada paso se puede tocar: el 3D muestra las piezas de ese paso saliendo, las ya puestas en su lugar y las que faltan
  // de fantasma. Es la vista explosionada, pero de a un paso. Sin WebGL no hay nada que mostrar, así que el paso no se toca
  // y tampoco se promete: queda como texto, y los pasos igual se leen.
  const pasos = (r.armado || []).map((a, i) => (E.sinGL
    ? `<li data-sin-traducir>${esc(suyo(a.texto))}</li>`
    : `<li><button type="button" class="paso" data-paso="${i + 1}"
        aria-pressed="${E.paso === i + 1}"><span data-sin-traducir>${esc(suyo(a.texto))}</span></button></li>`)).join("");
  // Un proyecto que se bajó de la comunidad dice de quién es y muestra la foto de cómo le quedó a esa persona.
  const bajado = esBajado(), foto = bajado ? E.fotos[r.id] : "";
  return `<h2 data-sin-traducir data-descifra="ficha" data-clave="${esc(r.id)}">${esc(suyo(r.nombre))}</h2>
      ${bajado ? `${foto ? `<img class="ficha-foto" alt="La foto de quien lo hizo" src="data:image/jpeg;base64,${esc(foto)}">` : ""}
        <p class="de-quien" data-sin-traducir>${esc(Tp("Diseño de @{autor}, de la comunidad de Talla.", { autor: r.autor || "" }))}</p>` : ""}
      <p class="suave" data-sin-traducir>${esc(suyo(r.descripcion))}</p>
      ${r.categoria === "repuesto" ? `<p class="aviso-ojo">${NO_ORIGINAL}</p>` : ""}
      ${avisoEmpalme(r) ? `<p class="aviso-ojo aviso-empalme" data-sin-traducir>${esc(avisoEmpalme(r))}</p>` : ""}
      ${r.replica ? replicaFicha(r) : ""}
      <dl class="datos">${datos}</dl>
      ${pasos ? `<h3>Cómo se arma</h3>${E.sinGL ? "" : `<p class="suave pista">Toca un paso para verlo en 3D.</p>`}
      <ol class="armado">${pasos}</ol>` : ""}
      ${comoSeUsa(r)}
      ${aguanta()}
      <p class="aviso-corte">El código para tu máquina y su simulación están en la pestaña «Corte».</p>
      ${hojasZona(r)}
      ${esMio() ? `${zonaPublicar()}<div class="zona-eliminar no-impreso">
        <button type="button" class="pz-boton pz-peligro" id="eliminar"${E.eliminando ? " disabled" : ""}>${E.eliminando ? "Eliminando…" : "Elimina este proyecto"}</button>
        <p class="suave">Sale de tu lista. Talla guarda una copia en su papelera, por si fue sin querer.</p></div>`
    : bajado ? `<div class="zona-eliminar no-impreso">
        <button type="button" class="pz-boton pz-peligro" id="eliminar"${E.eliminando ? " disabled" : ""}>${E.eliminando ? "Quitando…" : "Quita este proyecto"}</button>
        <p class="suave">Sale de tu lista. Lo puedes bajar de nuevo cuando quieras.</p></div>`
    : !E.propuesta ? `<p class="suave zona-eliminar">Este proyecto viene con Talla: no se puede eliminar.</p>` : ""}`;
}
/** ¿El proyecto que se mira lo guardó la persona? Solo esos se pueden eliminar; los que vienen con Talla, no. */
export function esMio() {
  if (E.propuesta || !E.receta) return false;
  const en = E.recetas.find((x) => x.id === E.receta.id);
  return !!en && en.origen === "mia";
}
/** ¿El proyecto que se mira se bajó de la comunidad? Esos se pueden quitar de la lista, y se pueden bajar de nuevo. */
function esBajado() {
  if (E.propuesta || !E.receta) return false;
  const en = E.recetas.find((x) => x.id === E.receta.id);
  return !!en && en.origen === "comunidad";
}
/** Eliminar un proyecto guardado. Se pregunta antes, con el nombre a la vista, y el foco parte en «Cancelar». */
export async function eliminarProyecto() {
  const bajado = esBajado();
  if (!(esMio() || bajado) || E.eliminando) return;
  const r = E.receta;
  const si = await ui.confirmar(bajado ? { titulo: "¿Quitar este proyecto?",
    texto: "«{nombre}» sale de tu lista. Lo puedes bajar de nuevo cuando quieras.",
    valores: { nombre: suyo(r.nombre) }, si: "Quitar", no: "Cancelar", peligro: true }
    : { titulo: "¿Eliminar este proyecto?",
      texto: "«{nombre}» sale de tu lista. Talla guarda una copia en su papelera, por si fue sin querer.",
      valores: { nombre: suyo(r.nombre) }, si: "Eliminar", no: "Cancelar", peligro: true });
  if (!si) return;
  E.eliminando = true;
  // Uno propio se puede deshacer: se guarda de nuevo. Uno bajado no hace falta: se baja otra vez.
  E.eliminada = bajado ? null : r;
  pintar();
  host.enviar("recetaEliminar", { id: r.id });
}

/**
 * ¿Aguanta? Lo que mide ui/motor/resiste.js, en pantalla y con sus números: cuánto se hunde, a qué tensión trabaja y cuánto
 * aguanta el material. Se muestra el cálculo entero, no un visto bueno: un «está bien» sin números no se puede revisar.
 */
/**
 * «Cómo se usa»: el proyecto terminado y en su lugar (ui/motor/uso.js). Qué dibuja Talla alrededor, qué le falta para
 * usarse y qué hay que mirar. Un tipo de objeto del que no hay nada que decir no lleva la sección.
 */
function comoSeUsa(r) {
  const u = usoDe(r);
  const dibuja = !E.sinGL && u.cuerpos.length > 0;
  if (!dibuja && !u.necesita.length && !u.avisos.length) return "";
  const lista = (frases) => `<ul class="uso-lista">${frases.map((f) => `<li>${f}</li>`).join("")}</ul>`;
  return `<h3>Cómo se usa</h3>
      ${dibuja ? `<button type="button" class="pz-boton" id="ver-uso" aria-pressed="${E.uso}">${E.uso ? "Deja solo las piezas" : "Míralo en uso"}</button>
        <p class="suave">Talla dibuja el proyecto terminado y en su lugar, con esto:</p>
        ${lista(u.lleva.map((q) => USO_LLEVA[q]).filter(Boolean))}` : ""}
      ${u.avisos.map((a) => `<p class="aviso-ojo" data-sin-traducir>${esc(Tp(a.frase, a.valores))}</p>`).join("")}
      ${u.necesita.length ? `<h4>Lo que le falta para usarse</h4>${lista(u.necesita)}` : ""}
      ${dibuja ? `<p class="aviso-corte">Lo que se dibuja en uso es una referencia. No se corta, no está en la lista de compra y ninguna revisión lo mira.</p>` : ""}`;
}
function aguanta() {
  const r = mirando();
  const c = TallaResiste.calculo(r);
  const malos = c.problemas.filter((p) => p.gravedad === "bloquea");
  const avisos = c.problemas.filter((p) => p.gravedad !== "bloquea");
  // Si se para solo y si alguna pieza queda en el aire se revisa también en lo que no recibe peso (una lámpara, un
  // trofeo): lo que el motor dijo de eso se muestra igual, aunque no haya ninguna viga que calcular.
  const dichos = (ps, clase) => ps.map((p) => `<p class="${clase}" data-sin-traducir>${esc(fraseMotor(p))}</p>`).join("");
  if (!c.carga) {
    return `<h3>¿Aguanta?</h3>${dichos(malos, "aviso-malo")}<p class="suave" data-sin-traducir>${esc(Tp(
      "{un} no recibe peso de uso, así que no hay nada que calcular. Decir que aguanta sería inventar.",
      { un: alta(T(UN[r.categoria] || r.categoria)) }))}</p>${dichos(avisos, "suave")}`;
  }
  if (!c.tableros.length) {
    return `<h3>¿Aguanta?</h3>${dichos(malos, "aviso-malo")}
        <p class="suave">No encontré ninguna superficie que reciba el peso, así que no lo calculé.</p>${dichos(avisos, "suave")}`;
  }
  const filas = c.tableros.map((t) => {
    const arreglo = TallaResiste.arreglo(r, t);
    const roto = t.tension > t.admisible;
    return `<li class="resiste${roto ? " malo" : ""}">
        <strong data-sin-traducir>${esc(t.pieza)}</strong>
        <span data-sin-traducir>${esc(Tp("Con {kg} kg al medio de {luz} mm, se hunde {f} mm y trabaja a {t} MPa de los {a} que aguanta el material.",
        { kg: t.carga, luz: t.luz, f: t.flecha, t: t.tension, a: t.admisible }))}</span>
        ${t.refuerzos ? `<span class="suave" data-sin-traducir>${esc(cuenta(t.refuerzos,
        "Lo aguanta su faldón, no el tablero.", "Lo aguantan sus {n} faldones, no el tablero."))}</span>` : ""}
        ${roto && arreglo ? `<span class="suave" data-sin-traducir>${esc(Tp(
        "Para que aguante: {g} mm de grueso, o acortar la luz a {l} mm, o un faldón de canto de {f} mm de alto.",
        { g: arreglo.grueso, l: arreglo.luz, f: arreglo.faldon }))}</span>` : ""}
      </li>`;
  }).join("");
  return `<h3>¿Aguanta?</h3>
      ${dichos(malos, "aviso-malo")}
      <ul class="compra lineas">${filas}</ul>
      ${dichos(avisos, "suave")}
      <p class="aviso-corte">Esto es una viga apoyada en dos puntos con la carga al medio, con valores de manual del material
      y un factor de seguridad de cuatro. Es para frenar una barbaridad, no un cálculo de ingeniería firmado.</p>`;
}
