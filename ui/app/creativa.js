// Talla, la interfaz: la capa creativa: adornos calados o grabados en una pieza (ui/motor/adornos.js).
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { abrirVisor, agrupar, cuenta, E, esc, fraseMotor, mirando, paraVisor, pintar, T, toast, Tp, visor } from "./indice.js";

// Se arma con cuatro elecciones, cada una con su dibujo, y el resultado se ve al tiro en el dibujo de la pieza y en el 3D.
// Nada se pone hasta apretar «Ponlo», y lo puesto es una propuesta como las de la IA: no toca el disco hasta «Guárdalo».
const MOTIVO = { flor: "Flor", estrella: "Estrella", sol: "Sol", circulo: "Círculo", corazon: "Corazón", hoja: "Hoja",
  gota: "Gota", luna: "Luna", rombo: "Rombo", hexagono: "Hexágono" };
const ARREGLO = { uno: "Uno", fila: "Fila", rejilla: "Rejilla", corona: "Corona", esquinas: "Esquinas" };
const PUNTAS = { flor: "Pétalos", estrella: "Puntas", sol: "Rayos" };
//: Cuántos se pueden pedir en cada arreglo. «Uno» y «esquinas» no preguntan.
const CUANTOS = { fila: [2, 12], rejilla: [2, 8], corona: [3, 12] };
//: Las propuestas que salieron de la capa creativa y no de la IA: la barra de arriba lo dice distinto, y si el proyecto es
//: de la persona se guardan sobre él en vez de crear otro.
export const deCapa = new WeakSet();
//: Las propuestas que son la corrección de un proyecto guardado de la persona: también se guardan sobre él, y lo que
//: había pasa a la papelera. Sin esto, cada corrección dejaba un proyecto más con el mismo nombre.
export const corregidas = new WeakSet();
let creaCache = { clave: "", base: null, valor: null };
//: La receta de prueba que el visor tiene puesta mientras se arma un adorno (null si muestra lo de siempre).
let tentativaEnVisor = null;
//: Otro módulo no puede asignar lo que importa: desde afuera, «tentativaEnVisor» se cambia con esto.
export function ponTentativaEnVisor(v) { return (tentativaEnVisor = v); }

function creaEstado(r) {
  if (!E.crea || !r.piezas.some((p) => p.id === E.crea.pieza)) {
    // Parte en la pieza con más lugar libre: ahí es donde un adorno luce.
    const conLugar = r.piezas.map((p) => ({ p, z: TallaAdornos.zona(p) })).filter((x) => x.z)
      .sort((a, b) => b.z.ancho * b.z.alto - a.z.ancho * a.z.alto);
    E.crea = { pieza: (conLugar[0] ? conLugar[0].p : r.piezas[0]).id, motivo: "flor", modo: "calado", arreglo: "uno",
      cuantos: 3, filas: 2, tamano: 0, n: 6, giro: 0, corre: [0, 0], espera: false };
  }
  return E.crea;
}
function creaRango(campo, c) {
  if (campo === "filas") return [2, 6];
  if (campo === "n") return ((TallaAdornos.MOTIVOS[c.motivo] || {}).n || [0, 0]).slice(0, 2);
  return CUANTOS[c.arreglo] || [1, 1];
}
/**
 * El adorno que se está armando, ya puesto de prueba: {p, fresa, min, max, cabe, ya, nuevos, receta, problemas}.
 * `receta` es la que se mira más los adornos nuevos. Se calcula una vez por cambio: lo usan el panel y el visor.
 */
function creaTentativa(r) {
  const Ad = TallaAdornos, c = creaEstado(r);
  const p = r.piezas.find((x) => x.id === c.pieza);
  const fresa = Ad.fresaDe(p) || 6;
  const min = c.modo === "calado" ? Ad.minimo(c.motivo, c.n, fresa) : Ad.TAMANO[0];
  const max = Ad.maximo(p, c);
  const cabe = max >= min;
  // Sin tamaño elegido parte en algo que se ve bien: seis décimos de lo más grande que entra.
  if (cabe) c.tamano = Math.max(min, Math.min(max, c.tamano || Math.round(max * 0.6)));
  const clave = JSON.stringify(c);
  if (creaCache.base === r && creaCache.clave === clave) return creaCache.valor;
  const ya = p.adornos || [];
  const nuevos = cabe && !c.espera ? Ad.repartir(p, c) : [];
  const receta = nuevos.length ? Ad.poner(r, c.pieza, [...ya, ...nuevos]) : r;
  const problemas = nuevos.length
    ? [...Ad.revisar(receta, c.pieza), ...TallaResiste.revisar(receta).filter((x) => x.gravedad === "bloquea")] : [];
  const valor = { p, fresa, min, max, cabe, ya, nuevos, receta, problemas };
  creaCache = { clave, base: r, valor };
  return valor;
}

export const trazo = (pts, dec) => {
  const k = Math.pow(10, dec === undefined ? 2 : dec);
  return pts.map((q, i) => (i ? "L" : "M") + Math.round(q[0] * k) / k + " " + Math.round(q[1] * k) / k).join("") + "Z";
};
const iconoMotivo = (m, n) => {
  const f = TallaAdornos.forma(m, n);
  return f ? `<svg class="crea-icono" viewBox="-1.2 -1.2 2.4 2.4" aria-hidden="true"><path transform="scale(1 -1)" d="${trazo(f, 3)}"/></svg>` : "";
};
const TABLA = { contorno: [["M", 0, 0], ["L", 120, 0], ["L", 120, 76], ["L", 0, 76], ["Z"]] };
const iconoArreglo = (a) => {
  const puestos = TallaAdornos.repartir(TABLA, { motivo: "circulo", modo: "grabado", arreglo: a, cuantos: a === "corona" ? 6 : 3, filas: 2, tamano: a === "uno" ? 30 : 14 });
  return `<svg class="crea-icono arreglo" viewBox="0 0 120 76" aria-hidden="true"><rect x="1" y="1" width="118" height="74" rx="3"/>${
    puestos.map((q) => `<circle cx="${q.x}" cy="${76 - q.y}" r="${q.tamano / 2}"/>`).join("")}</svg>`;
};
/** El dibujo de la pieza con lo que ya lleva (apagado) y lo que se está por poner (encendido). En milímetros reales. */
function creaDibujo(t) {
  const G = TallaGeo, Ad = TallaAdornos;
  const borde = G.leerContorno(t.p.contorno), k = G.caja(borde), m = Math.max(k.ancho, k.alto) * 0.03;
  const z = Ad.zona(t.p);
  const forma = (a, clase) => { const f = Ad.puntos(a); return f.length ? `<path class="${clase} ${a.modo === "grabado" ? "grabado" : "calado"}" d="${trazo(f)}"/>` : ""; };
  return `<svg class="crea-dibujo" id="crea-dibujo" viewBox="${k.x - m} ${-(k.y + k.alto) - m} ${k.ancho + 2 * m} ${k.alto + 2 * m}" role="img" aria-label="${esc(T("La pieza con sus adornos"))}">
      <g transform="scale(1 -1)"><path class="cd-pieza" d="${trazo(borde)}"/>
      ${(t.p.huecos || []).map((h) => `<path class="cd-hueco" d="${trazo(G.leerContorno(h))}"/>`).join("")}
      ${z ? `<rect class="cd-zona" x="${z.x}" y="${z.y}" width="${z.ancho}" height="${z.alto}"/>` : ""}
      ${t.ya.map((a) => forma(a, "cd-ya")).join("")}${t.nuevos.map((a) => forma(a, t.problemas.length ? "cd-nuevo malo" : "cd-nuevo")).join("")}</g></svg>`;
}
/** Lo que cambia al mover una perilla: el dibujo, lo que no deja ponerlo y los botones. Se repinta solo, sin tocar las perillas. */
export function creaResultado(r) {
  const c = creaEstado(r), t = creaTentativa(r);
  let dice = "";
  if (!t.max) dice = `<p class="aviso-malo">Esta pieza no tiene lugar libre para un adorno. Prueba con otra.</p>`;
  else if (!t.cabe) {
    dice = `<p class="aviso-malo" data-sin-traducir>${esc(Tp("Aquí no cabe: calado con la fresa de {d} mm, este motivo pide {min} mm o más, y así repartido entran {max}. Prueba con menos, con otro motivo, o grabado.", { d: t.fresa, min: t.min, max: t.max }))}</p>`;
  } else if (t.problemas.length) {
    dice = `<div class="problemas" role="alert"><p>Así no se puede poner:</p><ul>${
      agrupar(t.problemas).slice(0, 4).map((p) => `<li data-sin-traducir>${esc(fraseMotor(p))}</li>`).join("")}</ul></div>`;
  } else if (c.espera) {
    dice = `<p class="crea-hecho">Puesto. Cambia algo de arriba para sumarle otro adorno a esta pieza.</p>`;
  } else {
    const uno = t.nuevos.length === 1, cala = c.modo === "calado";
    dice = `<p class="crea-bien" data-sin-traducir>${esc(Tp(
      uno ? (cala ? "1 calado de {t} mm. Pasó la revisión." : "1 grabado de {t} mm. Pasó la revisión.")
        : (cala ? "{n} calados de {t} mm. Pasaron la revisión." : "{n} grabados de {t} mm. Pasaron la revisión."),
      { n: t.nuevos.length, t: c.tamano }))}</p>`;
  }
  return `${creaDibujo(t)}${dice}
      <div class="pz-pie crea-botones">
        <button type="button" class="pz-boton pz-principal" id="crea-poner"${t.nuevos.length && !t.problemas.length ? "" : " disabled"}>Ponlo en la pieza</button>
        ${t.ya.length ? `<button type="button" class="pz-boton" id="crea-quitar">Quítale los adornos</button>` : ""}
      </div>`;
}
export function creativa() {
  const r = mirando();
  if (!r) return "";
  const Ad = TallaAdornos, c = creaEstado(r), t = creaTentativa(r);
  const piezas = r.piezas.map((p) => {
    const pts = TallaGeo.leerContorno(p.contorno), k = TallaGeo.caja(pts), lleva = (p.adornos || []).length;
    return `<button type="button" class="crea-pieza" data-crea-pieza="${esc(p.id)}" aria-pressed="${p.id === c.pieza}">
        <svg viewBox="${k.x - 2} ${-(k.y + k.alto) - 2} ${k.ancho + 4} ${k.alto + 4}" aria-hidden="true"><path transform="scale(1 -1)" d="${trazo(pts, 1)}"/></svg>
        <span data-sin-traducir>${esc(p.id)}</span>${lleva ? `<small data-sin-traducir>${esc(cuenta(lleva, "1 adorno", "{n} adornos"))}</small>` : ""}</button>`;
  }).join("");
  const motivos = Object.keys(MOTIVO).map((m) => `<button type="button" class="crea-motivo" data-crea-motivo="${m}" aria-pressed="${m === c.motivo}"
      title="${esc(MOTIVO[m])}" aria-label="${esc(MOTIVO[m])}">${iconoMotivo(m, m === c.motivo ? c.n : undefined)}</button>`).join("");
  const arreglos = Ad.ARREGLOS.map((a) => `<button type="button" class="crea-arreglo" data-crea-arreglo="${a}" aria-pressed="${a === c.arreglo}">
      ${iconoArreglo(a)}<span>${ARREGLO[a]}</span></button>`).join("");
  const cuenta1 = (campo, texto) => {
    const [min, max] = creaRango(campo, c), v = c[campo];
    return `<div class="crea-cuenta"><span>${texto}</span>
        <button type="button" class="pz-boton" data-crea-menos="${campo}" aria-label="Menos"${v <= min ? " disabled" : ""}>−</button>
        <output data-sin-traducir>${v}</output>
        <button type="button" class="pz-boton" data-crea-mas="${campo}" aria-label="Más"${v >= max ? " disabled" : ""}>+</button></div>`;
  };
  const perilla = (id, texto, min, max, paso, valor, dice) => `<label class="crea-perilla"><span>${texto}</span>
      <input type="range" id="${id}" min="${min}" max="${max}" step="${paso}" value="${valor}"${max <= min ? " disabled" : ""}>
      <output id="${id}-dice" data-sin-traducir>${esc(dice)}</output></label>`;
  return `<div class="ficha crea">
      <p class="rotulo">Capa creativa</p>
      <h2>Ponle un adorno</h2>
      <p class="suave">Una forma que se cala o se graba en una pieza. No cambia cómo se arma el proyecto, y Talla revisa que la pieza no quede débil y que la fresa pueda hacerla.</p>
      <h3>1 · En qué pieza</h3>
      <div class="crea-piezas" role="group" aria-label="En qué pieza">${piezas}</div>
      <h3>2 · Qué forma</h3>
      <div class="crea-motivos" role="group" aria-label="Qué forma">${motivos}</div>
      <p class="crea-elegido"><strong data-sin-traducir>${esc(T(MOTIVO[c.motivo]))}</strong></p>
      ${PUNTAS[c.motivo] ? cuenta1("n", PUNTAS[c.motivo]) : ""}
      <h3>3 · Cómo</h3>
      <div class="pz-seg" role="group" aria-label="Cómo">
        <button type="button" data-crea-modo="calado" aria-pressed="${c.modo === "calado"}">Calado</button>
        <button type="button" data-crea-modo="grabado" aria-pressed="${c.modo === "grabado"}">Grabado</button></div>
      <p class="suave crea-como" data-sin-traducir>${esc(c.modo === "calado"
      ? Tp("Atraviesa la pieza: se ve de los dos lados y deja pasar la luz. Lo corta la fresa de {d} mm, así que esta forma sale bien desde {min} mm.", { d: t.fresa, min: t.min })
      : T("Se dibuja en la cara de arriba con la punta en V, sin atravesar. Sirve para formas chicas y finas, y no le quita fuerza a la pieza."))}</p>
      <h3>4 · Cuántos y dónde</h3>
      <div class="crea-arreglos" role="group" aria-label="Cuántos y dónde">${arreglos}</div>
      ${CUANTOS[c.arreglo] ? cuenta1("cuantos", c.arreglo === "rejilla" ? "Por fila" : "Cuántos") : ""}
      ${c.arreglo === "rejilla" ? cuenta1("filas", "Filas") : ""}
      ${perilla("crea-tamano", "Tamaño", t.cabe ? t.min : 0, t.cabe ? t.max : 0, 1, c.tamano, Tp("{n} mm", { n: c.tamano }))}
      ${perilla("crea-giro", "Giro", 0, 345, 15, c.giro, `${c.giro}°`)}
      ${perilla("crea-corre-x", "A lo ancho", -100, 100, 5, Math.round(c.corre[0] * 100), "")}
      ${perilla("crea-corre-y", "A lo alto", -100, 100, 5, Math.round(c.corre[1] * 100), "")}
      <div class="crea-resultado" id="crea-resultado">${creaResultado(r)}</div>
      <p class="suave crea-pie">La zona punteada es donde un adorno no toca el borde ni ningún encaje. Lo que pongas queda como propuesta: no se guarda hasta que aprietes «Guárdalo».</p>
    </div>`;
}
/** El 3D con el adorno de prueba puesto: cambia al tiro, sin la animación de llegada. */
export function creaAlVisor() {
  const r = mirando(), v = r && abrirVisor();
  if (!v) return;
  const t = creaTentativa(r);
  if (tentativaEnVisor !== t.receta) {
    tentativaEnVisor = t.receta;
    E.alambre = false;
    v.poner(t.receta);
    v.compilar(1, 0);
    v.aparecer(1, 0);
    if (E.abierta) v.recorrido(1);
  }
  v.pedir();
}
/** Al salir de la capa creativa, el 3D vuelve a lo que se mira de verdad. */
export function creaFuera() {
  if (!tentativaEnVisor) return;
  const r = mirando(), era = tentativaEnVisor;
  tentativaEnVisor = null;
  if (r && era !== r && visor) { visor.poner(paraVisor(r)); visor.compilar(1, 0); visor.aparecer(1, 0); if (E.abierta) visor.recorrido(1); }
}
/** Un clic en la capa creativa. true si era de ella. */
export function creaClic(b) {
  const d = b.dataset, r = mirando();
  if (!r || E.vista !== "creativa") return false;
  const c = creaEstado(r);
  const listo = () => { c.espera = false; pintar(); return true; };
  if (d.creaPieza) { Object.assign(c, { pieza: d.creaPieza, tamano: 0, corre: [0, 0] }); return listo(); }
  if (d.creaMotivo && TallaAdornos.MOTIVOS[d.creaMotivo]) {
    const n = TallaAdornos.MOTIVOS[d.creaMotivo].n;
    Object.assign(c, { motivo: d.creaMotivo, n: n ? n[2] : 0 });
    return listo();
  }
  if (d.creaModo) { c.modo = d.creaModo === "grabado" ? "grabado" : "calado"; return listo(); }
  if (d.creaArreglo && TallaAdornos.ARREGLOS.includes(d.creaArreglo)) {
    const [min, max] = CUANTOS[d.creaArreglo] || [1, 1];
    Object.assign(c, { arreglo: d.creaArreglo, tamano: 0, corre: [0, 0], cuantos: Math.max(min, Math.min(max, c.cuantos)) });
    return listo();
  }
  const campo = d.creaMenos || d.creaMas;
  if (campo === "cuantos" || campo === "filas" || campo === "n") {
    const [min, max] = creaRango(campo, c);
    c[campo] = Math.max(min, Math.min(max, (Number(c[campo]) || min) + (d.creaMas ? 1 : -1)));
    if (campo !== "n") c.tamano = 0;
    return listo();
  }
  if (b.id === "crea-poner" || b.id === "crea-quitar") {
    const t = creaTentativa(r), pone = b.id === "crea-poner";
    if (pone && (!t.nuevos.length || t.problemas.length)) return true;
    const nueva = pone ? t.receta : TallaAdornos.poner(r, c.pieza, []);
    // Igual que un cambio de la IA: queda como propuesta, con su paso atrás, y no toca el disco hasta «Guárdalo».
    E.pila.push({ receta: E.receta, propuesta: E.propuesta, conTengo: E.conTengo });
    deCapa.add(nueva);
    E.propuesta = nueva;
    E.ejemplo = false;
    E.paso = 0;
    E.problemas = []; E.fallo = ""; E.negado = "";
    c.espera = true;
    toast(pone ? "Puesto. Míralo, y guárdalo si te gusta." : "Esa pieza quedó sin adornos.");
    pintar();
    return true;
  }
  return false;
}
