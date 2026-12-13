// Talla, la interfaz: el corte: del diseño al código G, la simulación y los DXF y SVG.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { agrupar, alta, controlDe, cuenta, E, ES_VISTA, esc, fraseJunta, fraseMotor, host, i18n, materialEnFrase,
  mirando, pendientes, pintar, raiz, superficie, T, toast, Tp, trazo } from "./indice.js";

const planes = new WeakMap();
/** El plan de corte de una receta, con sus programas ya escritos y vueltos a leer. Una vez por receta y por máquina. */
export function planDe(r) {
  const tablas = E.conTengo && E.propuesta === r ? E.conTengo.filter((x) => x.que === "tabla") : [];
  const control = controlDe();
  const clave = superficie() + (TallaFresas.MAQUINA.areaMedida ? "|medida|" : "|nominal|") + TallaFresas.MAQUINA.margen + "|" + control + "|" + JSON.stringify(tablas);
  let c = planes.get(r);
  if (!c || c.clave !== clave) {
    const plan = TallaCorte.plan(r, tablas.length ? { tablas } : undefined);
    const programas = plan.programas.map((pr, k) => {
      // Lo que se simula es lo que se LEE del texto que va a la máquina, no lo que el motor quiso escribir.
      const texto = TallaCodigo.escribir(plan, k, r.id, control), leido = TallaCodigo.leer(texto);
      return { pr, nombre: TallaCodigo.nombre(r.id, pr, control), texto, leido, reloj: TallaCodigo.reloj(leido.movs), lineas: texto.split("\r\n").length - 1 };
    });
    c = { clave, plan, programas, control };
    planes.set(r, c);
  }
  return c;
}
function corteEstado(r) {
  // Lo que se dijo de un guardado vale para ese plan: con otro proyecto u otra superficie de corte, se parte de cero.
  const de = planDe(r);
  if (!E.corte || E.corte.de !== r || E.corte.plan !== de) {
    E.corte = { de: r, plan: de, sel: 0, guardando: false, guardado: null, fallo: "", problemas: [], vista: false,
      vec: { guardando: false, guardado: null, fallo: "", problemas: [], vista: false } };
  }
  return E.corte;
}
export const decimal = (v) => String(Math.round(v * 10) / 10).replace(".", i18n.idioma === "en" ? "." : ",");
const aReloj = (seg) => { const x = Math.max(0, Math.round(seg)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`; };
//: Lo que está haciendo la fresa, por tipo de trabajo. Frases enteras: cada una se traduce sola.
const QUE_HACE = { contorno: "Cortando el contorno de {pieza}", interior: "Cortando un hueco de {pieza}", vaciado: "Cortando un hueco de {pieza}",
  ranura: "Cortando una ranura de {pieza}", taladro: "Haciendo los agujeros de {pieza}", avellanado: "Haciendo los agujeros de {pieza}",
  grabado: "Grabando {pieza}" };
export const VELOCIDADES = [1, 10, 60, 240];
export let simLienzo = null, sim = null, simDe = null, simVel = 60;
export function simCrear() {
  if (!sim) {
    simLienzo = document.createElement("canvas");
    simLienzo.className = "sim";
    simLienzo.setAttribute("role", "img");
    simLienzo.setAttribute("data-sin-traducir", "");       // su rótulo ya llega traducido (lo pone simCrear en cada pintado)
    sim = TallaSimulacion.crear(simLienzo);
    sim.velocidad(simVel);
    sim.alCambiar(simMarca);
  }
  simLienzo.setAttribute("aria-label", T("Simulación del corte, vista desde arriba"));
  return simLienzo;
}
/** Deja en el simulador el programa elegido. Se llama después de cada pintado, con el lienzo ya en el DOM. */
export function simAlDia() {
  const r = mirando();
  if (!r || !sim) return;
  const c = planDe(r), e = corteEstado(r), p = c.programas[e.sel] || null;
  if (simDe !== p) {
    simDe = p;
    const h = p ? c.plan.hojas[p.pr.hoja] : null;
    sim.poner(p ? { ancho: h.ancho, largo: h.largo, grueso: h.grueso || c.plan.grueso, diametro: p.pr.datos.diametro, esV: p.pr.datos.esV,
      piezas: h.puestas.map((q) => ({ contorno: q.contorno, huecos: q.huecos })), movs: p.leido.movs, reloj: p.reloj } : null);
  } else sim.pedir();
  simMarca();
}
/** Los controles de la simulación al día (la barra, el reloj, el botón y lo que hace la fresa), sin repintar. */
function simMarca() {
  if (!sim || E.vista !== "corte") return;
  const s = sim.estado(), p = simDe, r = mirando();
  const barra = document.getElementById("sim-recorrido"), reloj = document.getElementById("sim-tiempo"),
    boton = document.getElementById("sim-tocar"), rotulo = document.getElementById("sim-rotulo");
  const fin = s.t >= s.total - 1e-6;
  if (barra) barra.value = String(s.total ? Math.round(s.t / s.total * 1000) : 0);
  if (reloj) reloj.textContent = `${aReloj(s.t)} / ${aReloj(s.total)}`;
  if (boton) boton.textContent = T(s.corre ? "Pausa" : fin || s.t <= 0 ? "Míralo cortar" : "Sigue");
  if (!rotulo) return;
  if (!p || !r) { rotulo.textContent = ""; return; }
  if (fin) { rotulo.textContent = T("Así queda el paño cuando este programa termina."); return; }
  let m = null;
  for (const x of p.pr.marcas) { if (x.i <= s.i + 1) m = x; else break; }
  if (!m) { rotulo.textContent = T("La fresa sube y parte el husillo."); return; }
  const pz = r.piezas.find((x) => x.id === m.pieza);
  rotulo.textContent = Tp(QUE_HACE[m.tipo] || "Cortando {pieza}", { pieza: pz && pz.cantidad > 1 ? `${m.pieza} ${m.copia + 1}` : m.pieza });
}
export function corte() {
  const r = mirando();
  if (!r) return "";
  const c = planDe(r), plan = c.plan, e = corteEstado(r), ctl = TallaCodigo.CONTROLES[c.control];
  if (e.sel >= c.programas.length) e.sel = 0;
  // Lo que bloquea el código no es solo el plan de corte: un proyecto que no se arma o que no aguanta tampoco sale a la
  // máquina. Un borrador guardado con cosas pendientes se puede mirar y corregir, pero no cortar.
  const malos = [...pendientes(r).fuera, ...agrupar(plan.problemas.filter((p) => p.gravedad === "bloquea"))];
  const faltaSup = plan.problemas.some((p) => p.clave === "superficie");
  const elegido = c.programas[e.sel];
  // Con varios materiales, cada paño es de uno solo y lo dice: la plancha que va en la máquina cambia de un paño a otro.
  const deQue = (h, sola) => (TallaGeo.variosMateriales(r) && h && h.material
    ? (sola ? alta(materialEnFrase(h.material, h.grueso)) : materialEnFrase(h.material, h.grueso)) + " · " : "");
  const panos = plan.hojas.map((h, i) => {
    const trazos = h.puestas.map((q) => trazo(q.contorno, 1) + q.huecos.map((hu) => trazo(hu, 1)).join("")).join("");
    const ocupa = Math.round(h.puestas.reduce((s, q) => s + Math.abs(TallaCorte._geo.area2(q.contorno)), 0) / (h.ancho * h.largo) * 100);
    return `<li class="corte-pano${elegido && elegido.pr.hoja === i ? " elegido" : ""}">
        <svg viewBox="-4 ${-h.largo - 4} ${h.ancho + 8} ${h.largo + 8}" aria-hidden="true"><g transform="scale(1 -1)">
          <rect width="${h.ancho}" height="${h.largo}"/><path d="${trazos}"/></g></svg>
        <span><strong data-sin-traducir>${esc(Tp("Paño {n} de {de}", { n: i + 1, de: plan.hojas.length }))}</strong>
          <span data-sin-traducir>${esc(deQue(h, true))}${esc(Tp("{a} × {b} mm", { a: decimal(h.ancho), b: decimal(h.largo) }))} · ${esc(cuenta(h.puestas.length, "1 pieza", "{n} piezas"))} · ${esc(Tp("ocupan el {n} %", { n: ocupa }))}</span></span></li>`;
  }).join("");
  const trozar = plan.hojas.find((h) => h.panos > 1);
  const programas = c.programas.map((p, k) => `<li><button type="button" class="corte-programa" data-programa="${k}" aria-pressed="${k === e.sel}">
        <span class="corte-n" data-sin-traducir>${k + 1}</span>
        <span class="corte-que"><strong data-sin-traducir>${esc(fraseMotor(TallaFresas.nombre(p.pr.fresa)))}</strong>
          <span data-sin-traducir>${esc(Tp("Paño {n}", { n: p.pr.hoja + 1 }))} · ${esc(deQue(plan.hojas[p.pr.hoja]))}${esc(Tp("{n} min", { n: decimal(p.pr.tiempo) }))}${
          p.pr.puentes ? " · " + esc(cuenta(p.pr.puentes, "1 puente", "{n} puentes")) : ""}</span></span></button></li>`).join("");
  const detalle = elegido ? `<p class="suave corte-detalle" data-sin-traducir>${esc(Tp("El husillo va a {rpm} vueltas por minuto y la fresa avanza a {a} mm por minuto. Son {n} líneas de código.",
    { rpm: elegido.pr.datos.rpm, a: elegido.pr.datos.avance, n: elegido.lineas }))}</p>
      <details class="corte-codigo"><summary>Mira el código de este programa</summary>
        <pre data-sin-traducir>${esc(elegido.texto.split("\r\n").slice(0, 36).join("\n"))}\n…</pre></details>` : "";
  const total = c.programas.reduce((x, p) => x + p.pr.tiempo, 0);
  const estado = malos.length
    ? `<div class="corte-malos"><p>Este proyecto todavía no se puede pasar a código:</p>
          <ul>${malos.slice(0, 6).map((p) => `<li data-sin-traducir>${esc(fraseJunta(p))}</li>`).join("")}</ul>
          ${faltaSup ? `<button type="button" class="pz-boton" id="corte-ajustes">Anota la superficie de corte</button>` : ""}</div>`
    : E.propuesta ? `<p class="suave">Guarda primero el proyecto. El código se escribe de un proyecto guardado.</p>`
      : e.guardado ? `<div class="corte-listo"><p class="aviso-bueno">El código pasó la revisión y quedó guardado en tu computador.</p>
            <p class="corte-ruta"><code data-sin-traducir>${esc(e.guardado.carpeta)}</code>
              <button type="button" class="pz-boton pz-principal" id="corte-abrir">Abre la carpeta</button>
              <button type="button" class="pz-boton" id="corte-copiar">Copia la ruta</button></p>
            <ul>${e.guardado.archivos.map((a) => `<li data-sin-traducir>${esc(a.nombre)}</li>`).join("")}</ul>
            <p class="suave" data-sin-traducir>${esc(Tp("Al lado quedó {leeme}: dice en qué orden van los programas y qué hacer antes de cada uno. Lleva la carpeta entera al computador de la máquina.",
            { leeme: e.guardado.leeme }))}</p></div>`
        : e.vista ? `<p class="aviso-bueno">Esta es la vista previa en el navegador y aquí no se guardan archivos. En la app instalada, el código queda en una carpeta de tu computador, con un archivo que explica el orden.</p>`
          : e.fallo ? `<div class="corte-malos"><p data-sin-traducir>${esc(T(e.fallo))}</p>
                <ul>${e.problemas.slice(0, 6).map((p) => `<li data-sin-traducir>${esc(fraseMotor(p))}</li>`).join("")}</ul></div>` : "";
  return `<div class="ficha corte">
      <p class="rotulo">Corte</p>
      <h2>Del diseño a la máquina</h2>
      <p class="suave" data-sin-traducir>${esc(Tp("Talla acomoda las piezas en el material, calcula por dónde pasa la fresa y escribe el código G para {control}. Míralo cortar aquí antes de gastar una tabla.", { control: ctl.nombre }))}</p>
      <p class="suave">El control de tu máquina se elige en Ajustes, en «Tu máquina».</p>
      ${plan.hojas.length ? `<h3>1 · El material</h3>
      <ul class="corte-panos">${panos}</ul>
      ${trozar ? `<p class="suave" data-sin-traducir>${esc(Tp("Tu plancha de {a} × {b} mm no entra entera en la máquina. Corta con sierra un paño de cada medida que sale aquí. Lo que sobra queda para otro proyecto.",
      { a: decimal(trozar.tabla[0]), b: decimal(trozar.tabla[1]) }))}</p>` : ""}
      <h3>2 · Los programas, en orden</h3>
      <ol class="corte-programas">${programas}</ol>
      <p class="suave" data-sin-traducir>${esc(cuenta(c.programas.length, "Es 1 programa.", "Son {n} programas: uno por paño y por fresa, porque la máquina no cambia de fresa sola.")
      + " " + Tp("En total, unos {n} min de máquina.", { n: decimal(total) }))}</p>
      ${detalle}
      <h3>3 · Antes de cortar</h3>
      <ol class="corte-antes">
        <li>Sujeta el paño bien plano sobre una tabla de sacrificio. Las prensas van fuera de donde pasa la fresa.</li>
        <li>Pon el cero en la esquina de adelante a la izquierda del paño (X0 Y0) y arriba del material (Z0).</li>
        <li>La primera vez, corre el programa en el aire: con el cero de Z 30 mm sobre el material.</li>
        <li>La partida la aprietas tú. Talla no mueve la máquina.</li>
        <li>Al terminar, cada pieza sigue tomada de la tabla por unos puentes delgados, para que no salte. Córtalos con un formón o una sierra y lija.</li>
      </ol>
      <p class="aviso-malo">Estos números salen de tablas y nadie los ha probado en tu máquina. Si la fresa chilla o quema, para y baja el avance.</p>
      ${ctl.nuevo ? `<p class="aviso-malo" id="corte-sin-probar" data-sin-traducir>${esc(Tp("Sin probar en máquina: nadie ha corrido todavía un archivo de Talla en una máquina con {control}. Córrelo primero en el aire.", { control: ctl.nombre }))}</p>` : ""}` : ""}
      <div class="corte-guardar">
        <div class="fila-botones">
          <button type="button" class="pz-boton pz-principal" id="corte-guardar"${
          malos.length || E.propuesta || e.guardando || !c.programas.length ? " disabled" : ""}>${e.guardando ? "Revisando y guardando…" : "Guarda el código"}</button>
          ${E.propuesta || e.guardado ? "" : `<button type="button" class="pz-boton" id="corte-carpeta">Abre la carpeta del proyecto</button>`}
        </div>
        ${estado}
      </div>
      <p class="suave corte-pie">Antes de guardar, un revisor aparte lee el código línea por línea: que la fresa no salga del paño, que no baje más que el material y que nunca viaje rápido tocándolo. No puede revisar tus prensas ni tu cero.</p>
      ${plan.hojas.length ? vectoresBloque(r, e, malos) : ""}
    </div>`;
}
//: Lo más que pesan los DXF y SVG que se mandan a guardar de una vez (lo que deja pasar bin/vectores.py, con aire).
const VECTORES_MAX = 4400000;
/** Los DXF y SVG, para quien arma el código con otro programa: lo mismo que se ve arriba, en milímetros y por capas. */
function vectoresBloque(r, e, malos) {
  const v = e.vec;
  const estado = malos.length ? `<p class="suave">Se guardan cuando el proyecto se puede cortar, igual que el código.</p>`
    : E.propuesta ? ""
      : v.guardado ? `<div class="corte-listo"><p class="aviso-bueno">Los archivos pasaron la revisión y quedaron guardados en tu computador.</p>
            <p class="corte-ruta"><code data-sin-traducir>${esc(v.guardado.carpeta)}</code>
              <button type="button" class="pz-boton pz-principal" id="vectores-abrir">Abre la carpeta</button></p>
            <ul>${v.guardado.archivos.map((a) => `<li data-sin-traducir>${esc(a.nombre)}</li>`).join("")}</ul>
            <p class="suave" data-sin-traducir>${esc(Tp("Al lado quedó {leeme}: dice qué es cada capa y lo que tu programa tiene que poner.", { leeme: v.guardado.leeme }))}</p></div>`
        : v.vista ? `<p class="aviso-bueno">Esta es la vista previa en el navegador y aquí no se guardan archivos. En la app instalada, el DXF y el SVG quedan en la carpeta del proyecto.</p>`
          : v.fallo ? `<div class="corte-malos"><p data-sin-traducir>${esc(T(v.fallo))}</p>
                <ul>${v.problemas.slice(0, 6).map((p) => `<li data-sin-traducir>${esc(fraseMotor(p))}</li>`).join("")}</ul></div>` : "";
  return `<div class="corte-vectores" id="corte-vectores">
        <h3>¿Armas el código con otro programa?</h3>
        <p class="suave">Talla también entrega las piezas en DXF y en SVG: un par de archivos por paño, acomodadas igual que aquí, en milímetros y con una capa por tipo de corte.</p>
        <p class="aviso-malo">El código que escriba otro programa no pasa por el revisor de Talla. Ponle al menos 2 puentes a cada pieza y córrelo primero en el aire.</p>
        <div class="fila-botones">
          <button type="button" class="pz-boton" id="vectores-guardar"${malos.length || E.propuesta || v.guardando ? " disabled" : ""}>${v.guardando ? "Revisando y guardando…" : "Guarda en DXF y SVG"}</button>
        </div>
        ${estado}
      </div>`;
}
/** Un clic en la pestaña del corte o en la simulación. true si era de ellas. */
export function corteClic(b) {
  const r = mirando();
  if (!r || E.vista !== "corte") return false;
  const e = corteEstado(r), d = b.dataset;
  if (d.programa !== undefined) { e.sel = Number(d.programa) || 0; pintar(); return true; }
  if (b.id === "sim-tocar") { if (sim) { if (sim.estado().corre) sim.pausar(); else sim.tocar(); } return true; }
  if (d.simVel) {
    simVel = VELOCIDADES.includes(Number(d.simVel)) ? Number(d.simVel) : 60;
    if (sim) sim.velocidad(simVel);
    for (const x of raiz.querySelectorAll("[data-sim-vel]")) x.setAttribute("aria-pressed", String(x === b));
    return true;
  }
  if (b.id === "corte-ajustes") { E.ajustes = true; pintar(); return true; }
  // La carpeta donde quedó el código, abierta en el explorador de archivos con su LEEME marcado.
  if (b.id === "corte-abrir" || b.id === "corte-carpeta") { host.enviar("carpetaAbrir", { id: r.id, que: "carpeta" }); return true; }
  if (b.id === "corte-copiar") {
    // En la app, el host responde «copiado» y ahí se avisa; la vista previa copia y no responde, así que se avisa aquí.
    if (e.guardado) { host.enviar("copiar", { texto: e.guardado.carpeta }); if (ES_VISTA) toast("Ruta copiada."); }
    return true;
  }
  if (b.id === "vectores-abrir") { host.enviar("carpetaAbrir", { id: r.id, que: "vectores" }); return true; }
  if (b.id === "vectores-guardar") {
    const c = planDe(r), v = e.vec;
    if (v.guardando || E.propuesta || c.plan.problemas.length || pendientes(r).fuera.length) return true;
    const archivos = TallaVectores.archivos(c.plan, r, i18n.idioma === "en" ? "en" : "es").map(({ nombre, texto }) => ({ nombre, texto }));
    const texto = JSON.stringify(archivos);
    Object.assign(v, { guardando: false, guardado: null, fallo: "", problemas: [], vista: false });
    if (!archivos.length) v.fallo = "No pude escribir los archivos de este proyecto.";
    else if (texto.length > VECTORES_MAX) v.fallo = "Los archivos de este proyecto son demasiado grandes para guardarlos de una vez.";
    else { v.guardando = true; host.enviar("vectoresGuardar", { receta: JSON.stringify(r), archivos: texto }); }
    pintar();
    return true;
  }
  if (b.id === "corte-guardar") {
    const c = planDe(r);
    if (e.guardando || E.propuesta || !c.programas.length || c.plan.problemas.length || pendientes(r).fuera.length) return true;
    Object.assign(e, { guardando: true, guardado: null, fallo: "", problemas: [], vista: false });
    pintar();
    host.enviar("codigoGuardar", { receta: JSON.stringify(r),
      programas: JSON.stringify(c.programas.map((p) => ({ nombre: p.nombre, texto: p.texto }))) });
    return true;
  }
  return false;
}
