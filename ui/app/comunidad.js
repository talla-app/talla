// Talla, la interfaz: la comunidad: el aprendizaje compartido, publicar un proyecto con su foto y la galería.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { basadoEn, comoJpeg, dibujo, E, enKB, esc, esMio, ESTILO, FOTO_CHICA, FOTO_ENTRA, FOTO_GRANDE, FOTO_TIPOS,
  host, leerImagen, M, MATERIAL, mirando, mostrarReceta, NO_ORIGINAL, pendientes, pintar, raiz, SECCION, suyo, T,
  Tp, UNION, UNO } from "./indice.js";

/** Baja lo que aprendió la comunidad. Solo si la persona se conectó en Ajustes: bajar no manda nada suyo. */
export function traerComunidad() {
  if (E.config.comunidad !== true) return;
  E.comunidad = { estado: "trayendo", datos: E.comunidad.datos };
  host.enviar("comunidadTraer");
}
/** Lo que falta compartir, como el texto que se manda: «tipo.regla:veces». "" si no hay nada nuevo. */
export function aporte() {
  return TallaLecciones.escribirPorTipo(TallaLecciones.porCompartir(E.porTipo, E.compartido));
}

//: El id de algo del catálogo y el nombre de una cuenta de GitHub: los mismos patrones de bin/foto_formato.py (ID) y de
//: bin/proyecto_formato.py (AUTOR). Lo que llega de la lista ya pasó por ellos en Python; aquí se revisa otra vez.
export const ID_OBRA = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const AUTOR = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const GALERIA_MAX = 60;                   // cuántos proyectos se muestran de una vez
const FOTOS_POR_VEZ = 12;                 // el mismo tope de bin/comunidad.py (MAX_IDS) y de comunidad.rs (MAX_FOTOS)

/** «Publícalo», en la ficha de un proyecto propio. Solo se publica lo que ya se puede cortar: la misma vara del código. */
export function zonaPublicar() {
  const falta = pendientes(E.receta).juntos.length > 0;
  return `<div class="zona-publicar no-impreso">
        <h3>¿Ya lo hiciste?</h3>
        <p class="suave">Publícalo con una foto de cómo te quedó, para que otra persona lo baje y lo corte.</p>
        <button type="button" class="pz-boton" id="publicar"${falta ? " disabled" : ""}>Publícalo</button>
        ${falta ? `<p class="suave">Todavía no se puede: a este proyecto le falta algo para poder cortarse. La pestaña «Corte» dice qué.</p>` : ""}
      </div>`;
}
function abrirPublicar() {
  const r = E.receta;
  if (!esMio() || pendientes(r).juntos.length) return;
  E.publicar = { id: r.id, foto: null, chica: null, leyendo: false, armando: false, fallo: "", vista: false, listo: null };
  pintar();
}
/** La persona eligió una foto: se lee, se achica y se vuelve a dibujar. Nada sale del computador todavía. */
export async function elegirFoto(archivo) {
  const p = E.publicar;
  if (!p || !archivo || p.leyendo || p.armando) return;
  Object.assign(p, { fallo: "", vista: false });
  if (!FOTO_TIPOS.includes(archivo.type)) p.fallo = "Esa no es una foto que pueda leer. Usa una en JPG, PNG o WebP.";
  else if (archivo.size > FOTO_ENTRA) p.fallo = "Esa foto pesa demasiado. Usa una de menos de 40 MB.";
  if (p.fallo) return pintar();
  p.leyendo = true;
  pintar();
  let foto = null, chica = null;
  try {
    const im = await leerImagen(archivo);
    foto = comoJpeg(im, FOTO_GRANDE);
    chica = foto && comoJpeg(im, FOTO_CHICA);
    if (im.close) im.close();
  } catch {
    foto = null;
  }
  if (E.publicar !== p) return;            // se cerró mientras se leía
  p.leyendo = false;
  if (foto && chica) Object.assign(p, { foto, chica });
  else p.fallo = "No pude usar esa foto. Prueba con otra, en JPG o PNG, que no sea muy alargada.";
  pintar();
}
/** El diálogo de publicar: primero la foto y qué se publica; con el paquete listo, los pasos que hace la persona. */
export function publicarDialogo() {
  const p = E.publicar, r = E.receta;
  if (!p || !r || r.id !== p.id) return null;
  if (p.listo) {
    return { cuerpo: `<div class="publicar">
          <p class="aviso-bueno" data-sin-traducir>${esc(Tp("El paquete está listo: {archivo} ({kb} KB). Quedó en la carpeta del proyecto.",
          { archivo: p.listo.archivo, kb: enKB(p.listo.pesa) }))}</p>
          <ol class="pasos-publicar">
            <li>Aprieta «Abre el formulario». Se abre GitHub en tu navegador, y la carpeta del proyecto con el paquete marcado.</li>
            <li>Arrastra el paquete al recuadro del formulario y espera a que termine de subir.</li>
            <li>Marca la casilla y envíalo. Necesitas una cuenta de GitHub, que es gratis.</li>
          </ol>
          <p class="suave">Talla no manda nada sola: lo envías tú. Una persona del proyecto lo revisa antes de que aparezca en la galería.</p>
        </div>`,
      pie: `<button type="button" class="pz-boton" data-pz-cerrar>Cerrar</button>
          <button type="button" class="pz-boton" id="publicar-carpeta">Muéstrame el paquete</button>
          <button type="button" class="pz-boton pz-principal" id="publicar-abrir">Abre el formulario</button>` };
  }
  const f = p.foto;
  const vista = f ? `<figure class="foto-vista"><img alt="La foto que se va a publicar" src="data:image/jpeg;base64,${esc(p.chica.datos)}">
        <figcaption data-sin-traducir>${esc(Tp("Así va: {a} × {b} px, {kb} KB. Talla la achicó y le quitó lo que la cámara guarda adentro: dónde y cuándo se tomó, y con qué teléfono.",
        { a: f.ancho, b: f.alto, kb: enKB(f.pesa) }))}</figcaption></figure>` : "";
  return { cuerpo: `<div class="publicar">
        <p data-sin-traducir>${esc(Tp("Publica «{nombre}» para que otra persona lo baje y lo corte en su máquina.", { nombre: suyo(r.nombre) }))}</p>
        <h3>Lo que se publica</h3>
        <ul class="va">
          <li>El diseño entero: las medidas de cada pieza, sus cortes, el material, la unión y los pasos del armado.</li>
          <li>Una foto del proyecto ya hecho, sin los datos que la cámara le guarda adentro.</li>
        </ul>
        ${r.categoria === "repuesto" ? `<p class="aviso-ojo">${NO_ORIGINAL}</p>
        <p class="suave">Así se va a leer en la galería. Lo que anotaste de para qué es (la marca, el modelo, el año y la pieza) también se publica. Quien revisa no junta un repuesto del que dependa la seguridad de alguien.</p>` : ""}
        ${r.replica ? `<p class="aviso-ojo" data-sin-traducir>${esc(basadoEn(r))}</p>
        <p class="suave">Es una réplica, y así se va a leer en la galería. Lo que escribiste de qué copias también se publica. Publicas tu versión: el diseño original es de otra persona o de una marca, y la licencia vale solo para lo tuyo. Quien revisa no junta una réplica con el nombre o el logo de una marca en las piezas.</p>` : ""}
        ${TallaAdornos.dibujoDe(r) ? `<p class="aviso-ojo">Este proyecto lleva un dibujo que calcaste, y se publica con él. Publica solo un dibujo que sea tuyo o que puedas compartir: el logo de una marca es de esa marca.</p>` : ""}
        <p class="suave">Nada más sale de tu computador: ni tus precios, ni lo que tienes en el taller, ni lo que le escribiste a tu IA.</p>
        <h3>La foto</h3>
        ${vista}
        <label class="pz-boton foto-elegir"><input type="file" id="foto" accept="${FOTO_TIPOS.join(",")}"${p.leyendo || p.armando ? " disabled" : ""}><span>${
        p.leyendo ? "Leyendo la foto…" : f ? "Elige otra foto" : "Elige la foto"}</span></label>
        ${p.fallo ? `<p class="aviso-malo" role="alert" data-sin-traducir>${esc(T(p.fallo))}</p>` : ""}
        ${p.vista ? `<p class="aviso-vista">En la vista previa no se arma el paquete ni se publica nada. En la app de Talla, aquí queda el archivo listo para subirlo.</p>` : ""}
        <p class="aviso-ojo">Queda público y a nombre de tu cuenta de GitHub. Mira que en la foto no salga nada que no quieras mostrar: una cara, una patente, tu dirección.</p>
        <p class="suave">Al publicarlo dejas que cualquiera lo use, lo cambie y lo comparta, diciendo que el diseño es tuyo (licencia CC BY 4.0).</p>
      </div>`,
    pie: `<button type="button" class="pz-boton" data-pz-cerrar>Cancelar</button>
        <button type="button" class="pz-boton pz-principal${p.armando ? " anda" : ""}" id="publicar-armar"${f && !p.leyendo && !p.armando ? "" : " disabled"}>${
        p.armando ? "Armando el paquete…" : "Arma el paquete"}</button>` };
}

// La galería: los proyectos que publicó la comunidad. De la lista llega un resumen de cada uno (nombre, tipo, material,
// quién lo publicó); la receta entera se baja cuando la persona lo pide. Todo pasa por la pieza «catalogo»: con su huella,
// y validado por Python antes de guardarse. Lo que viene de afuera se escribe siempre con esc().
export const esResumen = (x) => !!x && typeof x === "object" && typeof x.id === "string" && x.id.length <= 60 && ID_OBRA.test(x.id)
  && typeof x.autor === "string" && AUTOR.test(x.autor) && typeof x.categoria === "string";
/** Abrir un proyecto de la lista (el mismo camino de tocar su tarjeta). */
export function abrirProyecto(id) {
  E.elegida = id;
  E.propuesta = null;
  E.conTengo = null;
  E.pila = [];
  E.problemas = []; E.fallo = ""; E.negado = "";
  E.paso = 0;
  E.cargando = true;
  pintar();
  host.enviar("recetaLeer", { id });
}
function abrirGaleria() {
  E.galeria = { estado: "pregunta", proyectos: [], bajados: [], viendo: "", bajando: "", familia: "", pedidas: new Set(), espera: false, ejemplo: false };
  // Quien ya se conectó a la comunidad en Ajustes eligió salir a internet: la lista se baja al entrar. Si no, se pregunta.
  if (E.config.comunidad === true) traerGaleria();
  else pintar();
}
function traerGaleria() {
  const g = E.galeria;
  if (!g || g.estado === "trayendo") return;
  g.estado = "trayendo";
  pintar();
  host.enviar("comunidadProyectos", {});
}
function cerrarGaleria() {
  E.galeria = null;
  pintar();
  const r = mirando();
  if (r) mostrarReceta(r);
}
const visibles = (g) => g.proyectos.filter((x) => !g.familia || M.seccion(x.categoria) === g.familia).slice(0, GALERIA_MAX);
/** Pide las fotos chicas de lo que se ve, de a pocas: cuando llegan unas, se piden las que siguen. */
export function pedirFotos() {
  const g = E.galeria;
  if (!g || g.espera || g.estado === "pregunta" || g.estado === "trayendo") return;
  const faltan = visibles(g).map((x) => x.id).filter((id) => !E.fotos[id] && !g.pedidas.has(id)).slice(0, FOTOS_POR_VEZ);
  if (!faltan.length) return;
  for (const id of faltan) g.pedidas.add(id);
  g.espera = true;
  host.enviar("comunidadFotos", { ids: faltan });
}
/** La foto de un proyecto de la comunidad o, mientras no llega, el dibujo de su tipo de objeto. */
const fotoDe = (x) => (E.fotos[x.id]
  ? `<img class="foto" alt="" src="data:image/jpeg;base64,${esc(E.fotos[x.id])}">`
  : `<span class="sin-foto">${dibujo("tipo:" + x.categoria, () => M.tipo(x.categoria))}</span>`);
/** Las fotos que acaban de llegar se ponen en su lugar sin repintar: la galería no salta mientras se mira. */
export function ponerFotos(ids) {
  for (const id of ids) {
    if (!ID_OBRA.test(id) || !E.fotos[id]) continue;
    for (const el of raiz.querySelectorAll(`[data-foto-de="${id}"]`)) el.innerHTML = fotoDe({ id });
  }
}
function obra(x, viendo, g) {
  const m = x.material || {};
  return `<button type="button" class="opcion obra" data-obra="${esc(x.id)}" aria-pressed="${viendo === x.id}">
      <span class="obra-foto" aria-hidden="true" data-foto-de="${esc(x.id)}">${fotoDe(x)}</span>
      <span class="opcion-nombre" data-sin-traducir>${esc(suyo(x.nombre))}</span>
      <span class="opcion-pie" data-sin-traducir>${esc(T(UNO[x.categoria] || x.categoria))} · ${esc(T(MATERIAL[m.tipo] || m.tipo || ""))}</span>
      <span class="opcion-pie" data-sin-traducir>@${esc(x.autor)}${g.bajados.includes(x.id) ? " · " + esc(T("ya lo tienes")) : ""}</span>
    </button>`;
}
function obraFicha(x, g) {
  const m = x.material || {};
  const tengo = g.bajados.includes(x.id), mio = E.recetas.some((r) => r.id === x.id && r.origen === "mia");
  const datos = [
    ["Tipo", T(UNO[x.categoria] || x.categoria)],
    ...(x.estilo ? [["Estilo", T(ESTILO[x.estilo] || x.estilo)]] : []),
    ["Material", `${T(MATERIAL[m.tipo] || m.tipo || "")} ${Tp("de {n} mm", { n: Number(m.grueso) || 0 })}`],
    ["Unión", T(UNION[x.union] || x.union || "")],
    ["Lo publicó", "@" + x.autor],
  ].map(([k, v]) => `<div class="dato"><dt data-sin-traducir>${esc(T(k))}</dt><dd data-sin-traducir>${esc(v)}</dd></div>`).join("");
  const boton = mio ? `<p class="aviso-ojo">Ya tienes un proyecto tuyo guardado con este mismo nombre de archivo, y por ahora no se pueden tener los dos.</p>`
    : tengo ? `<button type="button" class="pz-boton pz-principal" id="obra-abrir">Ábrelo</button>`
      : `<button type="button" class="pz-boton pz-principal${g.bajando ? " anda" : ""}" id="obra-bajar"${g.bajando || g.estado !== "lista" ? " disabled" : ""}>${
        g.bajando ? "Bajando…" : "Descárgalo"}</button>${g.estado !== "lista" ? `<p class="suave">Sin conexión se ve la última lista, pero no se puede bajar.</p>` : ""}`;
  return `<aside class="obra-ficha" aria-live="polite">
      <div class="obra-grande" data-foto-de="${esc(x.id)}">${fotoDe(x)}</div>
      <h3 data-sin-traducir>${esc(suyo(x.nombre))}</h3>
      <p class="suave" data-sin-traducir>${esc(suyo(x.descripcion))}</p>
      ${x.categoria === "repuesto" ? `<p class="aviso-ojo">${NO_ORIGINAL}</p>` : ""}
      ${x.replica && x.replica.de ? `<p class="aviso-ojo" data-sin-traducir>${esc(basadoEn(x))}</p>` : ""}
      <dl class="datos">${datos}</dl>
      ${boton}
      <p class="suave">Es el diseño de otra persona. Talla lo revisa igual que a los tuyos antes de dejarte guardar el código, y la primera vez se corre en el aire.</p>
    </aside>`;
}
export function galeria() {
  const g = E.galeria;
  const cabeza = `<div class="mesa-cabeza">
        <button type="button" class="pz-boton pz-plano" id="cerrar-galeria">Volver al taller</button>
        <p class="rotulo">De la comunidad</p></div>
      <div class="galeria-titulo"><h2>Proyectos que ya se hicieron</h2>
        <p class="suave">Cada uno trae la foto de cómo quedó, sus medidas, su material y sus pasos. Lo bajas, lo miras y lo cortas en tu máquina.</p></div>`;
  let cuerpo = "";
  if (g.estado === "pregunta") {
    cuerpo = `<div class="galeria-aviso"><p>Para verlos, Talla baja la lista desde un repositorio público de GitHub. Bajar no manda nada tuyo.</p>
        <button type="button" class="pz-boton pz-principal" id="galeria-traer">Tráelos</button>
        <p class="suave">Si te conectas al aprendizaje de la comunidad en Ajustes, esta lista se baja sola al entrar.</p></div>`;
  } else if (g.estado === "trayendo") {
    cuerpo = `<p class="suave" role="status">Bajando la lista…</p>`;
  } else if (!g.proyectos.length) {
    cuerpo = `<div class="galeria-aviso"><p>${g.estado === "sin-conexion" ? "No pude conectarme, y todavía no hay una lista bajada. Revisa tu conexión."
      : g.estado === "sin-lista" ? "No encontré la lista de proyectos. Puede que la galería todavía no esté publicada."
        : "Todavía no hay proyectos publicados. El tuyo puede ser el primero: abre uno que ya hayas hecho y aprieta «Publícalo»."}</p>
        <button type="button" class="pz-boton" id="galeria-traer">Prueba de nuevo</button></div>`;
  } else {
    const familias = new Set(g.proyectos.map((x) => M.seccion(x.categoria)));
    const chips = familias.size > 1 ? `<div class="pz-chips familias" role="group" aria-label="Qué mostrar">
          <button type="button" class="pz-chip" data-familia="" aria-pressed="${!g.familia}">Todo</button>${
        Object.keys(SECCION).filter((k) => familias.has(k)).map((k) =>
          `<button type="button" class="pz-chip" data-familia="${esc(k)}" aria-pressed="${g.familia === k}">${SECCION[k]}</button>`).join("")}</div>` : "";
    const ver = visibles(g);
    const x = ver.find((y) => y.id === g.viendo) || ver[0];
    cuerpo = `${g.estado === "sin-conexion" ? `<p class="aviso-ojo">No pude conectarme. Esta es la última lista que se bajó.</p>` : ""}
        ${g.ejemplo ? `<p class="aviso-vista">En la vista previa, estos proyectos son de ejemplo y no traen foto: se ve el dibujo del tipo de objeto.</p>` : ""}
        ${chips}
        <div class="mesa-cuerpo"><section class="opciones obras" aria-label="Proyectos">${ver.map((y) => obra(y, x ? x.id : "", g)).join("")}</section>
          ${x ? obraFicha(x, g) : ""}</div>
        ${g.proyectos.length > ver.length && !g.familia ? `<p class="suave" data-sin-traducir>${
        esc(Tp("Se muestran los primeros {n}. Elige un grupo para ver los demás.", { n: ver.length }))}</p>` : ""}`;
  }
  return `<main class="mesa galeria" aria-label="Proyectos de la comunidad">${cabeza}${cuerpo}</main>`;
}
/** Los botones de publicar y de la galería. true si el clic era de aquí. */
export function compartirClic(b) {
  const g = E.galeria, p = E.publicar;
  if (b.id === "abrir-galeria") { abrirGaleria(); return true; }
  if (b.id === "cerrar-galeria") { cerrarGaleria(); return true; }
  if (b.id === "galeria-traer" && g) { traerGaleria(); return true; }
  if (b.dataset.familia !== undefined && g) { g.familia = b.dataset.familia; g.viendo = ""; pintar(); pedirFotos(); return true; }
  if (b.dataset.obra && g) {
    g.viendo = b.dataset.obra;
    pintar();
    // En una pantalla angosta la ficha queda arriba de las tarjetas: se lleva a la vista, para que se note qué cambió.
    const ficha = document.querySelector(".obra-ficha");
    if (ficha && window.matchMedia("(max-width: 860px)").matches) ficha.scrollIntoView({ block: "start", behavior: "smooth" });
    return true;
  }
  if (b.id === "obra-bajar" && g) {
    const x = visibles(g).find((y) => y.id === g.viendo) || visibles(g)[0];
    if (!x || g.bajando) return true;
    g.viendo = x.id;
    g.bajando = x.id;
    pintar();
    host.enviar("comunidadBajar", { id: x.id });
    return true;
  }
  if (b.id === "obra-abrir" && g) {
    const x = visibles(g).find((y) => y.id === g.viendo) || visibles(g)[0];
    if (!x) return true;
    E.galeria = null;
    abrirProyecto(x.id);
    return true;
  }
  if (b.id === "publicar") { abrirPublicar(); return true; }
  if (b.id === "publicar-armar" && p) {
    if (!p.foto || !p.chica || p.armando) return true;
    Object.assign(p, { armando: true, fallo: "", vista: false });
    pintar();
    host.enviar("proyectoPublicar", { id: p.id, foto: p.foto.datos, miniatura: p.chica.datos });
    return true;
  }
  if (b.id === "publicar-carpeta" && p) { host.enviar("carpetaAbrir", { id: p.id, que: "paquete" }); return true; }
  if (b.id === "publicar-abrir" && p) {
    // Primero la carpeta, con el paquete marcado; después el formulario, que queda encima. No se manda nada: lo hace la persona.
    host.enviar("carpetaAbrir", { id: p.id, que: "paquete" });
    host.enviar("comunidadPublicar", {});
    return true;
  }
  return false;
}
