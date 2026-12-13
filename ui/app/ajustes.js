// Talla, la interfaz: Ajustes: tu máquina, la franja libre, lo aprendido y la comunidad.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { aporte, controlAjustes, cuantasFresas, cuenta, E, ENLACES, ES_VISTA, esc, i18n, T, tema, Tp, ui } from "./indice.js";

/**
 * La superficie de corte de la máquina: lo que la fresa alcanza de tope a tope. Es el dato de la máquina que más pesa:
 * dice qué pieza no cabe, en qué paños hay que trozar una plancha y, cuando llegue el código G, cómo se acomodan los
 * cortes para no botar material. Mientras nadie la mida, es la nominal de una 6090 y la app lo dice.
 */
function maquina() {
  const [x, y] = TallaFresas.MAQUINA.area, medida = TallaFresas.MAQUINA.areaMedida;
  const campo = (id, texto, v) => `<label class="pz-campo"><span>${texto}</span><input id="${id}" type="number" inputmode="numeric"
      min="100" max="5000" step="1" value="${medida ? v : ""}" placeholder="${v}" data-sin-traducir></label>`;
  return `<p class="suave">La superficie de corte es lo que la fresa alcanza de tope a tope. No es la medida de la mesa. Con esto Talla sabe qué pieza cabe y cómo acomodar los cortes para no botar material.</p>
      <div class="medidas dos">${campo("sup-x", "Ancho, eje X (mm)", x) + campo("sup-y", "Largo, eje Y (mm)", y)}</div>
      <p class="suave" data-sin-traducir>${esc(medida ? Tp("Talla trabaja con tu medida: {x} × {y} mm.", { x, y })
      : Tp("Sin medir: Talla usa {x} × {y} mm, la nominal de una 6090. Para medirla, lleva la máquina de un tope al otro en cada eje y anota cuánto se movió.", { x, y }))}</p>
      ${franjaLibre()}
      <p class="pz-campo"><span>Cuando un encaje pide una fresa fina</span></p>${cuantasFresas()}
      <p class="pz-campo"><span>El control de tu máquina</span></p>${controlAjustes()}`;
}
/**
 * La franja libre: cuánto se deja sin tocar en cada orilla del paño, para las prensas. La fresa no entra ahí, ni cortando
 * ni de viaje. Con lo que Talla deja siempre (3 mm) no cabe una prensa: quien sujeta por las orillas anota cuánto se meten.
 */
function franjaLibre() {
  const F = TallaFresas, m = F.MAQUINA.margen, suya = m !== F.MARGEN, b = TallaAlcanza.borde();
  return `<div class="medidas dos"><label class="pz-campo"><span>Franja libre por lado (mm)</span><input id="sup-margen" type="number"
        inputmode="numeric" min="0" max="${F.MARGEN_MAX}" step="1" value="${suya ? m : ""}" placeholder="${F.MARGEN}" data-sin-traducir></label></div>
      <p class="suave" data-sin-traducir>${esc(suya
      ? Tp("La fresa no entra en los {m} mm de cada orilla de la tabla: ahí van tus prensas. Las piezas quedan a {b} mm del borde o más.", { m, b })
      : Tp("Sin anotar: Talla deja {m} mm en cada orilla, y ahí no cabe una prensa. Si sujetas la tabla por las orillas, mide cuánto se meten tus prensas y anótalo: 20 mm son 2 cm.", { m }))}</p>`;
}
/**
 * Las lecciones: en qué reglas han fallado los diseños de la IA en este taller (ui/motor/lecciones.js). Se ven, y cada
 * una se puede olvidar. Lo anotado es la regla y un contador: nada del diseño ni de lo que la persona escribió.
 */
function aprendidoAjustes() {
  const lista = TallaLecciones.lista(E.aprendido);
  if (!lista.length) {
    return `<p class="suave">Todavía nada. Cuando un diseño de tu IA no pasa una revisión, Talla anota qué regla falló y se la recuerda a tu IA en el pedido siguiente, para que no se repita.</p>`;
  }
  return `<p class="suave" data-sin-traducir>${esc(Tp("Las reglas en que han fallado los diseños de tu IA. Las {n} que más fallan van en cada pedido, para que no se repitan. Talla anota la regla y cuántas veces: nada del diseño ni de lo que escribiste, y no sale de este computador.",
      { n: TallaLecciones.CUANTAS }))}</p>
      <ul class="aprendido">${lista.map((x) => `<li><span data-sin-traducir>${esc(T(TallaLecciones.LECCIONES[x.id].dice))}</span>
        <span class="veces" data-sin-traducir>${esc(cuenta(x.veces, "1 vez", "{n} veces"))}</span>
        <button type="button" class="pz-boton" data-olvida="${esc(x.id)}">Olvídala</button></li>`).join("")}</ul>
      <button type="button" class="pz-boton" data-olvida="todo">Olvida todo</button>`;
}
/**
 * El aprendizaje de la comunidad: en qué reglas fallan los diseños de todos (un repo público de GitHub, solo números).
 * Viene apagado. Conectarse baja ese archivo y lo usa en cada pedido; no manda nada. Compartir lo propio es otro paso,
 * que la persona da cada vez: ve lo que se manda, se abre GitHub en su navegador y lo envía ella con su cuenta.
 */
function comunidadAjustes() {
  const L = TallaLecciones, si = E.config.comunidad === true;
  const elegir = `<div class="pz-seg" role="group" aria-label="El aprendizaje de la comunidad">
        <button type="button" data-comunidad="no" aria-pressed="${!si}">Solo lo mío</button>
        <button type="button" data-comunidad="si" aria-pressed="${si}">Conectarme</button></div>`;
  if (!si) {
    return `<div class="comunidad">${elegir}<p class="suave">Hoy Talla usa solo lo que aprendió en este computador. Si te conectas, baja de un repositorio público de GitHub en qué reglas fallan los diseños de las demás personas, y se las recuerda a tu IA junto con las tuyas. Bajar no manda nada tuyo.</p></div>`;
  }
  const c = E.comunidad, d = c.datos;
  const estado = c.estado === "trayendo" ? "Bajando lo que aprendió la comunidad…"
    : c.estado === "sin-conexion" ? (d ? "No pude conectarme. Talla usa lo que bajó la última vez." : "No pude conectarme, y todavía no hay nada bajado. Revisa tu conexión y vuelve a abrir Ajustes.")
      : d && d.aportes ? "" : "La comunidad todavía no tiene nada anotado. Puedes ser de los primeros en compartir.";
  const top = d ? L.masFallan(d, "", [], L.CUANTAS) : [];
  const lista = top.length ? `<p class="suave" data-sin-traducir>${esc(Tp("Lo que más falla en los diseños de todos, en {aportes}. En cada pedido van hasta {n} de estas reglas, primero las del tipo de objeto que elegiste.",
    { aportes: cuenta(d.aportes, "1 aporte", "{n} aportes"), n: L.DE_TODOS }))}</p>
      <ul class="aprendido de-todos">${top.map((x) => `<li><span data-sin-traducir>${esc(T(L.LECCIONES[x.id].dice))}</span>
        <span class="veces" data-sin-traducir>${esc(cuenta(x.veces, "1 vez", "{n} veces"))}</span></li>`).join("")}</ul>` : "";
  const falta = aporte();
  const comparte = falta
    ? `<p class="suave">Puedes compartir lo que Talla aprendió aquí. Se manda esto y nada más: el tipo de objeto, la regla y cuántas veces.</p>
        <code class="aporte" data-sin-traducir>${esc(falta.split(",").join(", "))}</code>
        <button type="button" class="pz-boton" id="compartir">Compartir en GitHub</button>
        <p class="suave">Se abre GitHub en tu navegador con eso ya escrito. Lo envías tú, con tu cuenta de GitHub, y queda público a tu nombre. Talla no manda nada sola.</p>`
    : `<p class="suave">${E.antesDeCompartir ? "Quedó anotado como compartido." : "No tienes nada nuevo que compartir."}</p>`;
  const deshacer = E.antesDeCompartir ? `<button type="button" class="pz-boton" id="no-comparti">No lo envié</button>` : "";
  return `<div class="comunidad">${elegir}${estado ? `<p class="suave">${estado}</p>` : ""}${lista}
      ${ES_VISTA ? `<p class="suave">En la vista previa, estos números son de ejemplo.</p>` : ""}${comparte}${deshacer}</div>`;
}
export function ajustes() {
  const idiomas = [["es", "Español"], ["en", "English"]].map(([c, n]) =>
    `<button type="button" data-idioma="${c}" aria-pressed="${i18n.idioma === c}" lang="${c}" data-sin-traducir>${n}</button>`).join("");
  return `<h3>Idioma</h3><div class="pz-seg" role="group" aria-label="Idioma">${idiomas}</div>
      <h3>Tu máquina</h3>${maquina()}
      <h3>Lo que Talla aprendió</h3>${aprendidoAjustes()}
      <h3>El aprendizaje de la comunidad</h3>${comunidadAjustes()}
      <h3>Apariencia</h3>${tema.selectorHTML()}
      <h3>Tu IA</h3>${ui.filasIA({ ias: E.ias, elegida: E.config.ia })}
      <h3>Actualizaciones</h3>${ui.filaActualizacion()}
      <h3>Acerca de</h3>${ui.acercaDe({ version: E.version, enlaces: ENLACES })}`;
}
/** Los diálogos de la app que conservan su scroll de una pintada a la otra, por el id de su título. */
export const CON_SCROLL = ["t-ajustes", "t-publicar"];
export const dialogoDe = (id) => document.querySelector(`.pz-dialogo[aria-labelledby="${id}"]`);
