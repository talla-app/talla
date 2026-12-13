// Talla, la interfaz: lo que se ve: la lista de proyectos, la pantalla principal y pintar().
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { ajustes, baja, barraPropuesta, bv, columna, creaAlVisor, creaFuera, cuenta, E, elegidoDe, ES_VISTA, esc,
  ESTILO, galeria, i18n, lienzo, marcarEspera, MATERIAL, mesa, mesaMostrar, mirando, NOMBRE, panelEtapas, pedidor,
  planDe, ponTentativaEnVisor, publicarDialogo, raiz, sim, simAlDia, simCrear, simVel, suyo, T, TIPO, Tp, ui, usoDe,
  VELOCIDADES, visor } from "./indice.js";

function tarjeta(r) {
  const elegida = r.id === E.elegida && !E.propuesta;
  return `<button type="button" class="receta${elegida ? " elegida" : ""}" data-receta="${esc(r.id)}" aria-pressed="${elegida}">
      <span class="receta-nombre" data-sin-traducir>${esc(suyo(r.nombre))}</span>
      <span class="receta-pie" data-sin-traducir>${esc([...new Set([r.material, ...(r.materiales || []).map((x) => x.tipo)])]
      .map((x, i) => (i ? baja(T(MATERIAL[x] || x)) : T(MATERIAL[x] || x))).join(" + "))}${
      r.estilo ? " · " + esc(T(ESTILO[r.estilo] || r.estilo)) : ""}</span>
      <span class="receta-pie suave" data-sin-traducir>${esc(cuenta(r.cortes, "1 pieza por cortar", "{n} piezas por cortar"))}${
      r.origen === "comunidad" && r.autor ? " · @" + esc(r.autor) : ""}</span>
    </button>`;
}
/** Los proyectos agrupados por tipo de objeto, en el orden del formato. Es la forma de encontrar algo cuando hay cuarenta. */
function proyectos() {
  if (!E.recetas.length) return `<p class="suave">${E.cargando ? "Buscando proyectos…" : "Todavía no hay proyectos."}</p>`;
  const orden = Object.keys(TIPO);
  const grupos = new Map();
  for (const r of E.recetas) {
    const k = orden.includes(r.categoria) ? r.categoria : "pieza";
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(r);
  }
  // Un solo grupo no es una agrupación: se muestra la lista sola, sin el título que no distingue nada.
  if (grupos.size < 2) return E.recetas.map(tarjeta).join("");
  return [...grupos.entries()]
    .sort((a, b) => orden.indexOf(a[0]) - orden.indexOf(b[0]))
    .map(([k, rs]) => `<h3 class="grupo" data-sin-traducir>${esc(T(TIPO[k] || k))} <span class="suave">${rs.length}</span></h3>${
      rs.map(tarjeta).join("")}`).join("");
}

/**
 * Hay una versión nueva: se dice en la cabecera. Antes salía solo al final de Ajustes, y quien no abría Ajustes no se
 * enteraba. Es un puntero y nada más: abre Ajustes en «Actualizaciones», donde están las notas y el botón. No sale en la
 * bienvenida ni mientras la IA trabaja (ahí la app no se puede actualizar). En una pantalla angosta va sin el número.
 */
function avisoVersion() {
  const a = ui.act.disponible, v = ui.act.estado;
  if (!a || bv.activa || E.pensando) return "";
  const anda = !!v && typeof v === "object" && v.paso !== "error";
  const n = typeof a.version === "string" ? a.version.trim() : "";
  const corto = anda ? T("Actualizando…") : T("Versión nueva");
  const largo = anda || !n ? corto : Tp("Versión nueva: {v}", { v: n });
  return `<button type="button" class="version-nueva" id="ver-version"><i aria-hidden="true"></i><span class="largo" data-sin-traducir>${
    esc(largo)}</span><span class="corto" data-sin-traducir>${esc(corto)}</span></button>`;
}
function principal() {
  const r = mirando();
  const cabeza = `<header class="barra"><h1 data-sin-traducir>${esc(NOMBRE)}</h1>
      <p class="lema">Diseña y corta en tu CNC</p>
      ${E.pensando ? `<p class="ocupada" aria-hidden="true"><i></i><span>${E.cambia ? (E.corrige ? "Tu IA está corrigiendo los cambios" : "Tu IA está haciendo los cambios") : E.corrige ? "Tu IA está corrigiendo" : ES_VISTA ? "Trayendo un ejemplo" : "Tu IA está diseñando"}</span>
        <span class="lleva-barra" id="lleva-barra" data-sin-traducir></span></p>` : ""}
      ${avisoVersion()}<button type="button" class="pz-boton" id="abrir-ajustes">Ajustes</button></header>`;
  if (E.nuevo) return cabeza + mesa();
  if (E.galeria) return cabeza + galeria();
  const apagado = r ? "" : " disabled";
  const t = visor ? Math.round(visor.estado().t * 1000) : 0;
  const enCorte = E.vista === "corte" && !!r;
  const sinPrograma = enCorte && !planDe(r).programas.length;
  return `${cabeza}
      <main class="taller">
        <aside class="lista" aria-label="Proyectos">
          ${pedidor()}
          <h2>Proyectos</h2>
          ${proyectos()}
        </aside>
        <section class="escena">
          ${E.etapas ? panelEtapas() : barraPropuesta()}
          <div class="lienzo-caja${enCorte ? " en-corte" : ""}" id="lienzo-caja">${enCorte
          ? (sinPrograma ? `<p class="sin-gl">Todavía no hay nada que simular: este proyecto no se puede pasar a código. A la derecha dice por qué.</p>`
            : `<p class="sim-rotulo" id="sim-rotulo" role="status" data-sin-traducir></p>`)
          : E.sinGL
          ? `<p class="sin-gl">Este equipo no tiene WebGL, así que no puedo mostrar el 3D. Los planos y la lista de corte igual funcionan.</p>`
          : `<svg class="rotulos" id="rotulos" aria-hidden="true" data-sin-traducir></svg>`}
            ${E.pensando ? `<canvas class="lluvia" id="lluvia" aria-hidden="true"></canvas>
              <p class="pensando"><span role="status">${E.cambia ? (E.corrige ? "Los cambios no pasaron una revisión. Tu IA los corrige, y toca solo esas piezas." : "Tu IA está haciendo los cambios que aceptaste. Toca solo esas piezas.") : E.corrige ? "Tu IA está corrigiendo el diseño. Son varios minutos más." : "Tu IA está diseñando. Demora varios minutos."}</span>
                <span class="lleva" id="lleva" aria-hidden="true" data-sin-traducir></span></p>` : ""}</div>
          ${enCorte ? `<div class="controles sim-controles no-impreso">
            <button type="button" class="pz-boton pz-principal" id="sim-tocar"${sinPrograma ? " disabled" : ""}>Míralo cortar</button>
            <input type="range" id="sim-recorrido" min="0" max="1000" step="1" value="1000" aria-label="El corte, de a poco"${sinPrograma ? " disabled" : ""}>
            <output class="sim-tiempo" id="sim-tiempo" data-sin-traducir></output>
            <div class="pz-seg vistas" role="group" aria-label="A qué velocidad">${VELOCIDADES.map((v) =>
            `<button type="button" data-sim-vel="${v}" aria-pressed="${v === simVel}" data-sin-traducir>×${v}</button>`).join("")}</div>
          </div>` : `<div class="controles no-impreso">
            <button type="button" class="pz-boton" id="explotar" aria-pressed="${E.abierta}"${apagado}>${E.abierta ? "Armar" : "Abrir en el aire"}</button>
            <input type="range" id="recorrido" min="0" max="1000" step="1" value="${t}" aria-label="Abrir en el aire, de a poco"${
            apagado || (E.sinGL ? " disabled" : "")}>
            <button type="button" class="pz-boton" id="alambre" aria-pressed="${E.alambre}"${apagado}>${E.alambre ? "Sólido" : "Bosquejo"}</button>
            <button type="button" class="pz-boton" id="rotular" aria-pressed="${E.rotulos}"${apagado}>Nombres</button>
            ${r && !E.sinGL && usoDe(r).cuerpos.length ? `<button type="button" class="pz-boton" id="en-uso" aria-pressed="${E.uso}">En uso</button>` : ""}
            <div class="pz-seg vistas" role="group" aria-label="Desde dónde mirar">
              <button type="button" data-mira="frente"${apagado}>Frente</button>
              <button type="button" data-mira="lado"${apagado}>Lado</button>
              <button type="button" data-mira="arriba"${apagado}>Arriba</button>
              <button type="button" id="al-centro"${apagado}>Al centro</button>
            </div>
          </div>`}
        </section>
        <aside class="ficha" aria-label="Ficha del proyecto">${columna()}</aside>
      </main>`;
}

/** Los diálogos de la app que conservan su scroll de una pintada a la otra, por el id de su título. */
const CON_SCROLL = ["t-ajustes", "t-publicar"];
const dialogoDe = (id) => document.querySelector(`.pz-dialogo[aria-labelledby="${id}"]`);
export function pintar() {
  if (bv.soloIdioma) {   // primer uso: el idioma, solo (sin la app detrás ni avisos)
    raiz.innerHTML = `<div class="pantalla-idioma">${bv.html()}</div>`;
    bv.enfocar();
    return;
  }
  const pub = E.publicar ? publicarDialogo() : null;
  if (!pub) E.publicar = null;        // el proyecto que se iba a publicar ya no es el que se mira
  // Cada pintada crea el diálogo de nuevo, y uno nuevo parte arriba. Ajustes es largo: saltaba arriba con cada botón, y la
  // respuesta de «Buscar actualizaciones» o el avance de «Actualizar ahora» quedaban fuera de la vista. Se anota dónde iba.
  const scrollDe = CON_SCROLL.map((id) => [id, (dialogoDe(id) || {}).scrollTop || 0]);
  raiz.innerHTML = principal()
    + (bv.activa ? ui.envolver(bv.html(), { id: "t-bv", sinEsc: true }) : "")
    + (pub ? ui.dialogo({ id: "t-publicar", titulo: "Publica tu proyecto", cuerpo: pub.cuerpo, pie: pub.pie }) : "")
    + (E.ajustes ? ui.dialogo({ id: "t-ajustes", titulo: "Ajustes", cuerpo: ajustes(),
      pie: '<button type="button" class="pz-boton pz-principal" data-pz-cerrar>Listo</button>' }) : "")
    + ui.capas();
  const caja = document.getElementById("lienzo-caja");
  // Mirando el corte, la escena es del simulador (un lienzo 2D, que no necesita WebGL); si no, del 3D de siempre.
  const enCorte = !!caja && caja.classList.contains("en-corte") && !caja.querySelector(".sin-gl");
  if (enCorte) caja.prepend(simCrear());
  else if (caja && !E.sinGL) caja.prepend(lienzo);  // el mismo lienzo de siempre, mudado al DOM nuevo, debajo de los nombres
  if (!enCorte && sim) sim.pausar();
  i18n.traducirDOM(raiz);
  ui.despuesDePintar();
  for (const [id, y] of scrollDe) { const d = y ? dialogoDe(id) : null; if (d) d.scrollTop = y; }
  // Desde el aviso de versión nueva, Ajustes se abre en «Actualizaciones», con el foco en su botón.
  if (E.ajustesVer) {
    E.ajustesVer = false;
    const fila = (dialogoDe("t-ajustes") || raiz).querySelector(".pz-act");
    const boton = fila && fila.querySelector("button:not([disabled])");
    if (boton) boton.focus({ preventScroll: true });
    if (fila) fila.scrollIntoView({ block: "center" });
  }
  // La lluvia de cotas mientras la IA diseña: el lienzo es nuevo en cada pintado, así que se vuelve a prender.
  if (pararLluvia) { pararLluvia(); pararLluvia = null; }
  const lluvia = document.getElementById("lluvia");
  if (lluvia) pararLluvia = TallaEfectos.lluvia(lluvia);
  // El nombre de un proyecto se escribe solo la primera vez que aparece, no en cada pintado.
  for (const el of raiz.querySelectorAll("[data-descifra]")) {
    if (escritos.get(el.dataset.descifra) === el.dataset.clave) continue;
    escritos.set(el.dataset.descifra, el.dataset.clave);
    TallaEfectos.descifrar(el);
  }
  marcarEspera();
  if (E.nuevo && E.pensando) { /* la espera ocupa la mesa: no hay muestra */ }
  else if (E.nuevo) { ponTentativaEnVisor(null); mesaMostrar(elegidoDe(E.nuevo.paso), false); }
  else if (E.vista === "creativa" && mirando() && !E.cargando && !E.pensando) creaAlVisor();
  else if (enCorte) { creaFuera(); simAlDia(); }
  else { creaFuera(); if (visor) visor.pedir(); }
}
let pararLluvia = null;
const escritos = new Map();
