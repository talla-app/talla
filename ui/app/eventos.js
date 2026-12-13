// Talla, la interfaz: lo que hace la persona: clics, teclas y cambios en los campos.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { abrirProyecto, ajustarCalco, AJUSTE, anotado, aplicarSugerido, aporte, aprendido, borrarCharla, bv,
  cargarIdioma, cerrarMesa, charlaDe, cobroClic, cobroEscribe, compartirClic, conQue, corregidas, corregirConIA,
  corteClic, creaAlVisor, creaClic, creaResultado, Cu, deCapa, decidir, deshacer, E, elegidoDe, elegirCalco,
  elegirFoto, elegirFotosReferencia, elegirManera, elegirPieza, eliminarProyecto, encajesDe, ESTILO, gruposTablas,
  guardarTengo, hojasClic, host, i18n, investigar, irAPaso, M, manerasListas, MATERIAL, MATERIALES_MAX, mesaMostrar,
  mirada, mirando, mirarPaso, modeloClic, modeloEscribe, PARA, PARA_MATERIAL, PASOS, pedirDisenio, pintar,
  preguntar, preguntarAntes, PREGUNTAS, raiz, relojBusca, repetirEtapa, REPLICA, responderPreguntas, saltarMirada,
  seguirEtapas, sim, superficie, T, tema, tengoMaterial, terminarEtapas, toast, Tp, traerComunidad, ui, UNION, UNO,
  usarManeras, usoAlVisor, verManeras, visor } from "./indice.js";

document.addEventListener("click", async (ev) => {
  if (bv.manejarClic(ev) || ui.manejarClic(ev)) return;
  if (tema.manejarClic(ev)) return pintar();
  const b = ev.target.closest("button, .hueco[data-ir]");
  if (!b) return;
  if (b.id === "abrir-ajustes") { E.ajustes = true; pintar(); }
  else if (b.id === "ver-version") { E.ajustes = true; E.ajustesVer = true; pintar(); }
  else if (b.dataset.idioma) {
    E.config.idioma_ui = b.dataset.idioma;
    host.enviar("config", { idioma_ui: b.dataset.idioma });
    await cargarIdioma(b.dataset.idioma);
    pintar();
  } else if (b.dataset.receta) {
    if (b.dataset.receta === E.elegida && !E.propuesta) return;
    abrirProyecto(b.dataset.receta);
  } else if (b.dataset.paso) {
    mirarPaso(Number(b.dataset.paso));
  } else if (creaClic(b)) {
    /* la capa creativa ya lo atendió */
  } else if (corteClic(b)) {
    /* el corte o la simulación ya lo atendieron */
  } else if (cobroClic(b)) {
    /* el presupuesto ya lo atendió */
  } else if (hojasClic(b)) {
    /* el PDF del proyecto ya lo atendió */
  } else if (modeloClic(b)) {
    /* el modelo para imprimir ya lo atendió */
  } else if (compartirClic(b)) {
    /* publicar o la galería ya lo atendieron */
  } else if (b.dataset.vista) {
    E.vista = b.dataset.vista;
    pintar();
  } else if (b.id === "imprimir") {
    window.print();
  } else if (b.id === "abrir-nuevo") {
    // Parte de lo que la app ya sabe del taller: con qué material y qué unión se trabaja aquí. Y si hay cosas anotadas en
    // el taller, parte usándolas: quien las anotó es porque quiere gastarlas.
    const a = aprendido();
    E.nuevo = { paso: "tipo", tipo: a.tipo, estilo: a.estilo, material: a.material, grueso: a.grueso, union: a.union,
      con: E.tengo.length ? "tengo" : "plancha", grupo: "", agrega: null, seccion: M.seccion(a.tipo), suyo: false, otros: [] };
    // Se parte de lo que conviene para ese tipo y ese estilo, no del último material que se usó para otra cosa.
    aplicarSugerido(E.nuevo);
    E.pedido = "";
    E.problemas = []; E.fallo = ""; E.negado = "";
    mirada.clave = "";
    pintar();
  } else if (b.id === "cancelar-nuevo") {
    cerrarMesa();
  } else if (b.id === "replica-busca") {
    investigar();
  } else if (b.id === "replica-deja" && E.nuevo && E.nuevo.replica) {
    // Lo que responda después se bota: recetaInvestigada mira que siga buscando.
    E.nuevo.replica.busca = null;
    clearInterval(relojBusca);
    pintar();
    const boton = document.getElementById("replica-busca");
    if (boton) boton.focus();
  } else if (b.id === "calco-quita" && E.nuevo && !E.pensando && !E.nuevo.calcoLee) {
    E.nuevo.calco = null;
    E.nuevo.calcoFallo = "";
    pintar();
    const sigue = document.getElementById("calco-imagen");
    if (sigue) sigue.focus();
  } else if (b.dataset.fotoQuita !== undefined && E.nuevo && !E.pensando && !E.nuevo.fotoLee) {
    const i = Number(b.dataset.fotoQuita), fotos = E.nuevo.fotos || [];
    E.nuevo.fotos = fotos.filter((_, k) => k !== i);
    E.nuevo.fotoFallo = null;
    pintar();
    // El foco queda en la foto que tomó su lugar, o en «Suma otra foto».
    const sigue = document.querySelector(`[data-foto-quita="${Math.min(i, E.nuevo.fotos.length - 1)}"]`)
      || document.getElementById("foto-referencia");
    if (sigue) sigue.focus();
  } else if (b.dataset.ir) {
    irAPaso(b.dataset.ir);
  } else if (b.id === "mesa-sigue" || b.id === "mesa-atras") {
    irAPaso(PASOS[PASOS.indexOf(E.nuevo.paso) + (b.id === "mesa-sigue" ? 1 : -1)]);
  } else if (b.dataset.op !== undefined && E.nuevo && PASOS.includes(E.nuevo.paso)) {
    elegirOpcion(b.dataset.op);
  } else if (b.dataset.con && E.nuevo) {
    E.nuevo.con = b.dataset.con === "tengo" ? "tengo" : "plancha";
    E.nuevo.agrega = null;
    pintar();
  } else if (b.dataset.grueso && E.nuevo) {
    E.nuevo.grueso = Number(b.dataset.grueso);
    E.nuevo.suyo = true;
    pintar();
  } else if (b.id === "usar-sugerido" && E.nuevo) {
    E.nuevo.con = "plancha";          // lo sugerido es una plancha que se compra: deja de usarse lo que hay en el taller
    aplicarSugerido(E.nuevo, true);
    mirada.clave = "";
    pintar();
  } else if (b.dataset.seccion && E.nuevo && M.SECCIONES[b.dataset.seccion]) {
    E.nuevo.seccion = b.dataset.seccion;
    pintar();
  } else if (b.dataset.ajuste && E.nuevo && AJUSTE[b.dataset.ajuste] != null) {
    // Otro ajuste trae su holgura sugerida: la que estaba escrita era la del ajuste anterior.
    E.nuevo.ajuste = b.dataset.ajuste;
    E.nuevo.holgura = "";
    pintar();
  } else if (b.dataset.grupo && E.nuevo) {
    E.nuevo.grupo = b.dataset.grupo;
    pintar();
  } else if (b.id === "otro-suma" && E.nuevo && (E.nuevo.otros || []).length < MATERIALES_MAX) {
    // Parte de un material distinto del de arriba: madera con acrílico, o acrílico con terciado.
    const q = conQue(E.nuevo), material = q.material === "acrilico" ? "terciado" : "acrilico", gs = M.GRUESOS[material] || [5];
    E.nuevo.otros = [...(E.nuevo.otros || []), { material, grueso: gs[Math.floor(gs.length / 2)], para: "" }];
    pintar();
    const ultimo = document.querySelector(`[data-otro-material="${E.nuevo.otros.length - 1}"]`);
    if (ultimo) ultimo.focus();
  } else if (b.dataset.otroGrupo && E.nuevo && (E.nuevo.otros || []).length < MATERIALES_MAX) {
    const g = gruposTablas().find((x) => x.clave === b.dataset.otroGrupo);
    if (g) E.nuevo.otros = [...(E.nuevo.otros || []), { material: g.material, grueso: Number(g.grueso), para: "" }];
    pintar();
  } else if (b.dataset.otroQuita !== undefined && E.nuevo) {
    const i = Number(b.dataset.otroQuita);
    E.nuevo.otros = (E.nuevo.otros || []).filter((_, k) => k !== i);
    pintar();
    const sigue = document.querySelector(`[data-otro-quita="${Math.min(i, E.nuevo.otros.length - 1)}"]`) || document.getElementById("otro-suma");
    if (sigue) sigue.focus();
  } else if ((b.id === "ag-tabla" || b.id === "ag-extra") && E.nuevo) {
    const a = aprendido();
    E.nuevo.agrega = b.id === "ag-tabla"
      ? { que: "tabla", material: MATERIAL[a.material] ? a.material : "pino", grueso: "", ancho: "", largo: "", cantidad: "1" }
      : { que: "extra", forma: "barra-redonda", material: "acero", m0: "", m1: "", largo: "", cantidad: "1", corte: "mano" };
    pintar();
    const primero = raiz.querySelector(".agrega input");
    if (primero) primero.focus();
  } else if (b.id === "ag-fuera" && E.nuevo) {
    E.nuevo.agrega = null;
    pintar();
  } else if (b.dataset.agMaterial && E.nuevo && E.nuevo.agrega) {
    E.nuevo.agrega.material = b.dataset.agMaterial;
    pintar();
  } else if (b.dataset.agForma && E.nuevo && E.nuevo.agrega) {
    const ag = E.nuevo.agrega;
    ag.forma = b.dataset.agForma;
    // Cada forma viene en ciertos materiales: si el elegido no la tiene, pasa al primero que sí.
    if (!Cu.MATERIALES[ag.material].includes(ag.forma)) ag.material = Object.keys(Cu.MATERIALES).find((m) => Cu.MATERIALES[m].includes(ag.forma));
    ag.m0 = ag.m1 = "";
    pintar();
  } else if (b.dataset.agCorte && E.nuevo && E.nuevo.agrega) {
    E.nuevo.agrega.corte = b.dataset.agCorte;
    pintar();
  } else if (b.id === "ag-listo" && E.nuevo && E.nuevo.agrega) {
    const x = anotado(E.nuevo.agrega);
    if (!x) return toast("Falta una medida, o hay una que no puede ser. Revísalas.", { error: true });
    if (E.tengo.length >= 12) return toast("Ya anotaste 12 cosas, que es el tope.", { error: true });
    E.tengo.push(x);
    E.nuevo.agrega = null;
    if (x.que === "tabla") E.nuevo.grupo = x.material + "|" + x.grueso;
    guardarTengo();
    pintar();
  } else if (b.dataset.quita !== undefined && E.nuevo) {
    E.tengo.splice(Number(b.dataset.quita), 1);
    guardarTengo();
    pintar();
  } else if (b.id === "disenar") {
    if (E.nuevo) preguntarAntes();
    else pedirDisenio();
  } else if (b.id === "preguntas-sigue" || b.id === "preguntas-saltar") {
    responderPreguntas(b.id === "preguntas-sigue");
  } else if (b.id === "vistazo-saltar") {
    saltarMirada();
  } else if (b.dataset.preg !== undefined && E.nuevo && E.nuevo.preguntas && E.nuevo.preguntas.elegidas) {
    // Una opción de una pregunta: tocar la elegida la suelta.
    const pq = E.nuevo.preguntas, i = Number(b.dataset.preg), k = Number(b.dataset.opcion);
    pq.elegidas[i] = pq.elegidas[i] === k ? -1 : k;
    pintar();
  } else if (b.id === "guardar") {
    if (!E.propuesta || E.guardando) return;
    E.guardando = true;
    pintar();
    // Un cambio de la capa creativa a un proyecto de la persona se guarda sobre ese proyecto, no como uno más.
    const encima = (deCapa.has(E.propuesta) || corregidas.has(E.propuesta)) && E.receta && E.propuesta.id === E.receta.id
      && E.recetas.some((x) => x.id === E.receta.id && x.origen === "mia");
    host.enviar("recetaGuardar", encima ? { receta: JSON.stringify(E.propuesta), reemplaza: E.receta.id }
      : { receta: JSON.stringify(E.propuesta) });
  } else if (b.dataset.fresas) {
    E.config.fresas = b.dataset.fresas === "varias" ? "varias" : "una";
    host.enviar("config", { fresas: E.config.fresas });
    pintar();
  } else if (b.dataset.control) {
    // El control de la máquina: el código de cada proyecto se vuelve a escribir para él la próxima vez que se mire.
    E.config.control = TallaCodigo.control(b.dataset.control);
    host.enviar("config", { control: E.config.control });
    pintar();
  } else if (b.id === "charla-preguntar") {
    preguntar();
  } else if (b.id === "charla-si" || b.id === "charla-no") {
    decidir(b.id === "charla-si");
  } else if (b.dataset.charlaPieza !== undefined) {
    elegirPieza(b.dataset.charlaPieza, null);
  } else if (b.dataset.compra !== undefined || b.dataset.noTengo !== undefined) {
    tengoMaterial(Number(b.dataset.compra !== undefined ? b.dataset.compra : b.dataset.noTengo), b.dataset.compra !== undefined);
  } else if (b.id === "charla-borrar") {
    borrarCharla();
  } else if (b.id === "corregir") {
    corregirConIA();
  } else if (b.id === "maneras-ver" || b.id === "maneras-cerrar") {
    verManeras(b.id === "maneras-ver");
  } else if (b.dataset.manera) {
    elegirManera(b.dataset.manera);
  } else if (b.id === "maneras-usar") {
    // Dibujar y revisar un diseño grande demora unos segundos: primero se dice, después se hace.
    const g = E.propuesta ? encajesDe.get(E.propuesta) : null;
    if (!g || g.usando || E.pensando || E.etapas || E.guardando || !manerasListas(g)) return;
    g.usando = true;
    pintar();
    setTimeout(() => { g.usando = false; if (encajesDe.get(E.propuesta) === g) usarManeras(); else pintar(); }, 30);
  } else if (b.id === "etapa-repite") {
    repetirEtapa();
  } else if (b.id === "etapa-sigue") {
    if (!E.etapas || !E.etapas.falla || !E.etapas.hechas[E.etapas.falla.indice] || E.pensando) return;
    // La persona vio lo que le falta y sigue igual: eso ya no detiene las etapas que vienen. Sigue pendiente en el diseño.
    E.etapas.conocidos.push(...E.etapas.falla.problemas.map(TallaEtapas.clave));
    E.etapas.falla = null;
    seguirEtapas();
  } else if (b.id === "etapa-mira") {
    if (E.etapas && E.etapas.hechas.length && !E.pensando) terminarEtapas();
  } else if (b.dataset.olvida) {
    // Olvidar una lección (o todas): deja de ir en el pedido a la IA. Si vuelve a fallar, se anota de nuevo.
    // Lo olvidado tampoco se comparte: sale de la cuenta por tipo de objeto.
    if (b.dataset.olvida === "todo") { E.aprendido = {}; E.porTipo = {}; E.compartido = {}; }
    else {
      delete E.aprendido[b.dataset.olvida];
      E.porTipo = TallaLecciones.sinRegla(E.porTipo, b.dataset.olvida);
      E.compartido = TallaLecciones.sinRegla(E.compartido, b.dataset.olvida);
    }
    E.antesDeCompartir = null;
    E.config.aprendido = TallaLecciones.escribir(E.aprendido);
    E.config.aprendido_tipos = TallaLecciones.escribirPorTipo(E.porTipo);
    E.config.compartido = TallaLecciones.escribirPorTipo(E.compartido);
    host.enviar("config", { aprendido: E.config.aprendido, aprendido_tipos: E.config.aprendido_tipos, compartido: E.config.compartido });
    pintar();
  } else if (b.dataset.comunidad) {
    // Conectarse al aprendizaje de la comunidad, o volver a usar solo lo propio. Viene apagado: lo decide la persona.
    E.config.comunidad = b.dataset.comunidad === "si";
    host.enviar("config", { comunidad: E.config.comunidad });
    if (E.config.comunidad) traerComunidad();
    else E.comunidad = { estado: "", datos: null };
    pintar();
  } else if (b.id === "compartir") {
    // Lo que se manda es lo que está escrito en pantalla. La app nativa arma la dirección y abre el navegador.
    const cuentas = aporte();
    if (cuentas) host.enviar("comunidadCompartir", { cuentas });
  } else if (b.id === "no-comparti" && E.antesDeCompartir) {
    E.compartido = E.antesDeCompartir;
    E.antesDeCompartir = null;
    E.config.compartido = TallaLecciones.escribirPorTipo(E.compartido);
    host.enviar("config", { compartido: E.config.compartido });
    pintar();
  } else if (b.id === "quitar") {
    deshacer();
  } else if (b.id === "eliminar") {
    eliminarProyecto();
  } else if (b.id === "explotar") {
    E.abierta = !E.abierta;
    E.paso = 0;
    if (visor) visor.explotar(E.abierta ? 1 : 0);
    pintar();
  } else if (b.id === "alambre") {
    E.alambre = !E.alambre;
    if (visor) visor.compilar(E.alambre ? 0 : 1, 700);
    pintar();
  } else if (b.id === "rotular") {
    E.rotulos = !E.rotulos;
    pintar();
  } else if (b.id === "en-uso" || b.id === "ver-uso") {
    E.uso = !E.uso;
    usoAlVisor();
    pintar();
  } else if (b.dataset.mira) {
    const v = { frente: [0, 0.04], lado: [Math.PI / 2, 0.04], arriba: [0, 1.45] }[b.dataset.mira];
    if (visor && v) visor.mirar(v[0], v[1], 650);
  } else if (b.id === "al-centro") {
    if (visor) { visor.mirar(0.6, 0.42, 650); visor.zoom(1); }
  }
});
/** Elegir una tarjeta de la mesa. Cambiar el material cambia la fresa y los gruesos, así que esto sí se repinta. */
function elegirOpcion(id) {
  const n = E.nuevo;
  if (n.paso === "tipo" && UNO[id]) {
    n.tipo = id;
    n.seccion = M.seccion(id);
    aplicarSugerido(n);
  } else if (n.paso === "union" && UNION[id]) n.union = id;
  else if (n.paso === "estilo" && (id === "" || ESTILO[id])) {
    n.estilo = id;
    aplicarSugerido(n);
  } else if (n.paso === "material" && MATERIAL[id]) {
    n.material = id;
    n.suyo = true;
    // El grueso sigue al material: el que conviene en este material para lo elegido. Si no hay ficha, el más parecido.
    const gs = M.GRUESOS[id] || [], g = Number(n.grueso) || 15;
    const conviene = M.gruesoPara(n.tipo, n.estilo, id);
    if (conviene) n.grueso = conviene;
    else if (gs.length && !gs.includes(g)) n.grueso = gs.reduce((a, x) => (Math.abs(x - g) < Math.abs(a - g) ? x : a), gs[0]);
  } else return;
  pintar();
  const tarjeta = raiz.querySelector(`.opcion[data-op="${CSS.escape(id)}"]`);
  if (tarjeta) tarjeta.focus({ preventScroll: true });
}
// Dos veces sobre una tarjeta: elegirla y seguir. Es el atajo de quien ya sabe lo que quiere.
document.addEventListener("dblclick", (ev) => {
  if (!E.nuevo || E.nuevo.paso === "pedido" || !ev.target.closest) return;
  if (ev.target.closest(".opcion[data-op]")) irAPaso(PASOS[PASOS.indexOf(E.nuevo.paso) + 1]);
});
// Mirar antes de elegir: pasar el puntero o el foco por una tarjeta muestra su dibujo en 3D y su explicación, sin elegirla.
// Al salir de las tarjetas vuelve lo elegido.
let espera = 0;
const mirar = (id) => {
  clearTimeout(espera);
  // La opción es de ESTE paso. Si la persona toca una tarjeta y aprieta «Sigue» antes de que pase la espera, la opción ya
  // no existe en el paso nuevo: mostrarla ahí explicaba un material en el paso de las uniones.
  const paso = E.nuevo && E.nuevo.paso;
  espera = setTimeout(() => { if (E.nuevo && E.nuevo.paso === paso) mesaMostrar(id, true); }, 90);
};
const tarjetaDe = (ev) => (E.nuevo && !E.pensando && ev.target.closest ? ev.target.closest(".opcion[data-op]") : null);
document.addEventListener("pointerover", (ev) => {
  const o = ev.pointerType === "touch" ? null : tarjetaDe(ev);
  if (o) mirar(o.dataset.op);
});
document.addEventListener("focusin", (ev) => {
  const o = tarjetaDe(ev);
  if (o) mirar(o.dataset.op);
});
document.addEventListener("pointerout", (ev) => {
  const o = tarjetaDe(ev);
  const grupo = o && o.closest(".opciones");
  if (grupo && !(ev.relatedTarget && grupo.contains(ev.relatedTarget))) mirar(elegidoDe(E.nuevo.paso));
});
document.addEventListener("keydown", (ev) => {
  if (ui.manejarTecla(ev)) return;
  // Los huecos de la frase son texto con rol de botón: Enter y Espacio hacen lo que hace el clic.
  if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches && ev.target.matches(".hueco[data-ir]")) {
    ev.preventDefault();
    return irAPaso(ev.target.dataset.ir);
  }
  // ⌘/Ctrl + Enter en el pedido: diseñar sin soltar el teclado.
  if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey) && ev.target.id === "pedido") {
    ev.preventDefault();
    return E.nuevo ? preguntarAntes() : pedirDisenio();
  }
  if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey) && ev.target.id === "charla-texto") {
    ev.preventDefault();
    return preguntar();
  }
  // ⌘/Ctrl + Z: deshacer el cambio de la IA, como en cualquier app. Dentro de un cuadro de texto deshace lo escrito.
  if ((ev.key === "z" || ev.key === "Z") && (ev.metaKey || ev.ctrlKey) && !ev.shiftKey && E.propuesta
      && ev.target.id !== "pedido" && ev.target.id !== "charla-texto") {
    ev.preventDefault();
    return deshacer();
  }
  bv.manejarTecla(ev);
});
document.addEventListener("change", (ev) => {
  // Un cambio que propuso la IA, marcado o no: con un sí se hacen solo los marcados.
  if (ev.target.dataset && ev.target.dataset.cambio !== undefined) {
    const c = charlaDe(mirando()), t = c && c.turnos[c.turnos.length - 1];
    if (t && t.quien === "ia" && !t.decidio) t.marcados[Number(ev.target.dataset.cambio)] = ev.target.checked;
    return pintar();
  }
  // La foto del proyecto que se va a publicar.
  if (ev.target.id === "foto") { elegirFoto(ev.target.files && ev.target.files[0]); return; }
  // La foto de referencia del último paso de la mesa.
  if (ev.target.id === "foto-referencia") { elegirFotosReferencia([...(ev.target.files || [])]); return; }
  // El dibujo que se calca, en el mismo paso: la imagen y sus ajustes.
  if (ev.target.id === "calco-imagen") { elegirCalco(ev.target.files && ev.target.files[0]); return; }
  if (ev.target.name === "calco-modo") return ajustarCalco("calco-modo", (k) => { if (TallaAdornos.MODOS.includes(ev.target.value)) k.modo = ev.target.value; });
  if (ev.target.id === "calco-detalle") return ajustarCalco("calco-detalle", (k) => { k.detalle = Number(ev.target.value) || TallaCalco.DETALLE[2]; });
  if (ev.target.id === "calco-umbral") return ajustarCalco("calco-umbral", (k) => { k.umbral = Math.max(1, Math.min(254, Math.round(Number(ev.target.value)) || 128)); });
  if (ev.target.id === "calco-invertir") return ajustarCalco("calco-invertir", (k) => { k.invertir = !!ev.target.checked; });
  // «Es una réplica», en el último paso de la mesa: lo anotado queda, aunque se quite la marca.
  if (ev.target.id === "replica-si" && E.nuevo) {
    E.nuevo.replica = { de: "", medidas: {}, busca: null, hallado: null, fallo: null, ...(E.nuevo.replica || {}), si: ev.target.checked };
    pintar();
    const sigue = document.getElementById(ev.target.checked ? "replica-de" : "replica-si");
    if (sigue) sigue.focus();
    return;
  }
  // La superficie de corte: se guarda cuando están las dos medidas; con las dos vacías vuelve a la nominal.
  if (ev.target.id === "sup-x" || ev.target.id === "sup-y") {
    const [x, y] = ["sup-x", "sup-y"].map((id) => (document.getElementById(id) || {}).value || "");
    if ((x === "") !== (y === "")) return;                      // falta una: se espera a la otra
    if (x !== "" && !TallaFresas.superficie(Math.round(Number(x)), Math.round(Number(y)))) {
      return toast("Esa medida no puede ser: van entre 100 y 5000 mm.", { error: true });
    }
    if (x === "") TallaFresas.superficie(NaN, NaN);
    const valor = TallaFresas.MAQUINA.areaMedida ? superficie() : "";
    E.config.superficie = valor;
    host.enviar("config", { superficie: valor });
    return pintar();
  }
  // La franja libre de cada orilla: vacía vuelve a la de siempre.
  if (ev.target.id === "sup-margen") {
    const v = ev.target.value.trim();
    if (v !== "" && !TallaFresas.franja(Number(v))) {
      TallaFresas.franja(/^\d{1,3}$/.test(E.config.margen || "") ? Number(E.config.margen) : NaN);
      return toast("Esa franja no puede ser: va entre 0 y {max} mm, sin decimales.", { valores: { max: TallaFresas.MARGEN_MAX }, error: true });
    }
    if (v === "") TallaFresas.franja(NaN);
    E.config.margen = v === "" ? "" : String(TallaFresas.MAQUINA.margen);
    host.enviar("config", { margen: E.config.margen });
    return pintar();
  }
  // El presupuesto: al salir de un casillero se guardan las tarifas del taller.
  if (ev.target.id && ev.target.id.startsWith("cobro-")) return cobroEscribe(ev.target, true);
  // La impresora 3D: se guarda al salir de un casillero, cuando están los tres lados.
  if (ev.target.id && ev.target.id.startsWith("m3d-")) return modeloEscribe();
  // Otro material: al cambiar el material, el grueso pasa al más cercano que ese material trae.
  if (ev.target.dataset && ev.target.dataset.otroMaterial !== undefined && E.nuevo) {
    const o = (E.nuevo.otros || [])[Number(ev.target.dataset.otroMaterial)];
    if (o && MATERIAL[ev.target.value]) {
      const gs = M.GRUESOS[ev.target.value] || [];
      o.material = ev.target.value;
      if (gs.length && !gs.includes(o.grueso)) o.grueso = gs.reduce((a, b) => (Math.abs(b - o.grueso) < Math.abs(a - o.grueso) ? b : a));
    }
    pintar();
    const el = document.querySelector(`[data-otro-material="${ev.target.dataset.otroMaterial}"]`);
    return el && el.focus();
  }
  if (ev.target.dataset && ev.target.dataset.otroGrueso !== undefined && E.nuevo) {
    const o = (E.nuevo.otros || [])[Number(ev.target.dataset.otroGrueso)], g = Number(ev.target.value);
    if (o && g >= 0.5 && g <= 100) o.grueso = g;
    pintar();
    const el = document.querySelector(`[data-otro-grueso="${ev.target.dataset.otroGrueso}"]`);
    return el && el.focus();
  }
  // Para qué es otro material: al soltar el campo se pone al día la frase de arriba.
  if (ev.target.dataset && ev.target.dataset.otroPara !== undefined && E.nuevo) return pintar();
  // El grueso escrito a mano se aplica al soltar el campo: al teclear no se repinta (se perdería el foco).
  if (ev.target.id === "n-grueso" && E.nuevo) {
    const g = Number(ev.target.value);
    if (g >= 0.5 && g <= 100) { E.nuevo.grueso = g; E.nuevo.suyo = true; pintar(); }
  }
});
document.addEventListener("input", (ev) => {
  const el = ev.target;
  if (el.dataset && el.dataset.otroPara !== undefined && E.nuevo) {
    // Para qué es otro material: queda anotado sin repintar, así no se pierde el cursor. La IA lo recibe entre <<< y >>>.
    const o = (E.nuevo.otros || [])[Number(el.dataset.otroPara)];
    if (o) o.para = el.value.slice(0, PARA_MATERIAL);
    return;
  }
  if (el.dataset && el.dataset.pregTexto !== undefined) {
    // Lo que se escribe en una pregunta queda anotado sin repintar: así no se pierde el cursor.
    const pq = E.nuevo && E.nuevo.preguntas;
    if (pq && pq.otras) pq.otras[Number(el.dataset.pregTexto)] = el.value.slice(0, PREGUNTAS.respuesta);
    return;
  }
  if (el.id === "recorrido") {
    // La perilla: abrir en el aire a mano, tanto como se quiera y a la velocidad que se quiera.
    const t = Number(el.value) / 1000;
    E.paso = 0;
    if (visor) visor.recorrido(t);
    const abierta = t > 0.5;
    if (abierta !== E.abierta) {
      E.abierta = abierta;
      const b = document.getElementById("explotar");
      if (b) { b.setAttribute("aria-pressed", String(abierta)); b.textContent = T(abierta ? "Armar" : "Abrir en el aire"); }
    }
    for (const p of raiz.querySelectorAll('.paso[aria-pressed="true"]')) p.setAttribute("aria-pressed", "false");
    return;
  }
  if (el.id === "sim-recorrido" && sim) {
    // La barra de la simulación: se va a ese momento del corte, sin repintar. El valor se lee antes de pausar: la pausa
    // avisa, y el aviso deja la barra donde iba el corte.
    const donde = Number(el.value) / 1000;
    sim.pausar();
    sim.ir(donde * sim.total());
    return;
  }
  if (el.id && el.id.startsWith("crea-") && E.crea && E.vista === "creativa") {
    // Las perillas de la capa creativa: al moverlas cambia el dibujo y el 3D, pero no se repinta el panel (se soltaría).
    const r = mirando(), c = E.crea, valor = Number(el.value);
    if (!r || !Number.isFinite(valor)) return;
    if (el.id === "crea-tamano") c.tamano = valor;
    else if (el.id === "crea-giro") c.giro = valor;
    else if (el.id === "crea-corre-x") c.corre = [valor / 100, c.corre[1]];
    else if (el.id === "crea-corre-y") c.corre = [c.corre[0], valor / 100];
    else return;
    c.espera = false;
    const caja = document.getElementById("crea-resultado"), dice = document.getElementById(el.id + "-dice");
    if (caja) { caja.innerHTML = creaResultado(r); i18n.traducirDOM(caja); }
    if (dice) dice.textContent = el.id === "crea-tamano" ? Tp("{n} mm", { n: c.tamano }) : el.id === "crea-giro" ? `${c.giro}°` : "";
    creaAlVisor();
    return;
  }
  if (el.id && el.id.startsWith("cobro-")) return cobroEscribe(el, false);     // la cuenta cambia al teclear, sin repintar
  if (el.dataset && el.dataset.ag && E.nuevo && E.nuevo.agrega) {
    E.nuevo.agrega[el.dataset.ag] = el.value;       // al teclear no se repinta: se perdería el foco
    return;
  }
  if (el.id === "charla-texto") {
    const c = charlaDe(mirando());
    if (c) c.escrito = el.value;    // al teclear no se repinta: se perdería el foco
    return;
  }
  if (el.dataset && el.dataset.para && E.nuevo && PARA[el.dataset.para]) {
    E.nuevo.para = { ...(E.nuevo.para || {}), [el.dataset.para]: el.value.slice(0, PARA[el.dataset.para]) };
    return;                 // al teclear no se repinta: se perdería el foco
  }
  if (el.id === "holgura" && E.nuevo) { E.nuevo.holgura = el.value; return; }
  // Lo de una réplica: al teclear no se repinta, se perdería el foco.
  if (el.id === "replica-de" && E.nuevo && E.nuevo.replica) {
    E.nuevo.replica.de = el.value.slice(0, REPLICA.de);
    E.nuevo.replica.fallo = null;
    return;
  }
  if (el.dataset && el.dataset.replicaMedida && E.nuevo && E.nuevo.replica && REPLICA.medidas.includes(el.dataset.replicaMedida)) {
    E.nuevo.replica.medidas = { ...(E.nuevo.replica.medidas || {}), [el.dataset.replicaMedida]: el.value.slice(0, 8) };
    return;
  }
  if (el.id !== "pedido") return;
  E.pedido = el.value;      // no se repinta al teclear: se perdería el foco
});
