// Talla, la interfaz: el visor 3D (un solo lienzo para el taller y la mesa), el proyecto «en uso» y lo que la app aprende de lo que eliges.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { charlaDe, E, elegirPieza, esc, ESTILO, host, MATERIAL, mirando, piezasCharla, pintar, ponTentativaEnVisor,
  TIPO, UNION } from "./indice.js";

// El lienzo se crea una sola vez y se muda al DOM después de cada pintado: así el contexto de WebGL no se pierde ni se
// acumulan contextos (el navegador tiene un tope). Si no hay WebGL, la app lo dice y sigue andando.
// Es UN visor para las dos pantallas: en el taller muestra el proyecto y en la mesa, la muestra de lo que se está por elegir.
export const lienzo = document.createElement("canvas");
lienzo.className = "lienzo";
export let visor = null;
export function abrirVisor() {
  if (visor || E.sinGL) return visor;
  visor = TallaVisor.crear(lienzo, {
    alSinGL: () => { E.sinGL = true; visor = null; },
    alDibujar,
    // En la mesa, tocar la muestra la abre y la cierra: es la forma de ver cómo entra una pieza en la otra.
    // En el taller, tocar una pieza la suma a las elegidas para conversar con tu IA (las patas de un banco son varias
    // piezas); tocar otra copia de la misma cambia la copia, y tocar la misma copia otra vez la suelta.
    alTocar: (q) => {
      if (E.nuevo) { if (visor) visor.explotar(visor.estado().t > 0.5 ? 0 : 1); return; }
      const r = mirando(), c = charlaDe(r);
      if (!q || !c || q.clase === "pared" || E.vista === "corte") return;
      elegirPieza(q.pieza, q.copia);
    },
  });
  return visor;
}
/** Después de cada cuadro del 3D: la perilla del recorrido sigue a la animación y los nombres siguen a las piezas. */
function alDibujar() {
  if (!visor || E.nuevo) return;
  const e = visor.estado();
  const perilla = document.getElementById("recorrido");
  if (perilla && document.activeElement !== perilla) perilla.value = String(Math.round(e.t * 1000));
  rotular(e);
}
/**
 * Los nombres de las piezas sobre el 3D, y la línea que une cada pieza con su lugar. El visor dice dónde está cada cuerpo en
 * la pantalla; aquí se decide qué nombre se muestra y dónde, para que no se pisen. Va en un SVG encima del lienzo: sus
 * atributos de posición no son estilos en línea, así que la CSP los deja.
 * Una pieza armada no lleva nombre (armadas se tapan entre sí): el nombre aparece cuando la pieza sale, o cuando el puntero
 * pasa por encima.
 */
function rotular(e) {
  const svg = document.getElementById("rotulos");
  if (!svg) return;
  const w = lienzo.clientWidth, h = lienzo.clientHeight;
  const rs = E.rotulos && w > 40 ? visor.rotulos() : [];
  const n1 = (x) => Math.round(x * 10) / 10;
  let guias = "";
  const porPieza = new Map();
  for (const r of rs) {
    if (r.tono < 0.5) continue;
    const lejos = Math.hypot(r.x - r.x0, r.y - r.y0);
    if (lejos > 8) {
      guias += `<line class="guia" x1="${n1(r.x0)}" y1="${n1(r.y0)}" x2="${n1(r.x)}" y2="${n1(r.y)}" opacity="${n1(Math.min(1, r.abre * 1.4))}"/>`
        + `<circle class="casa" cx="${n1(r.x0)}" cy="${n1(r.y0)}" r="1.6" opacity="${n1(Math.min(1, r.abre * 1.4))}"/>`;
    }
    // De las copias de una pieza, se nombra la que más salió; entre iguales, la que está más cerca.
    const ya = porPieza.get(r.pieza);
    if (!ya || r.abre > ya.r.abre + 0.01 || (Math.abs(r.abre - ya.r.abre) <= 0.01 && r.hondo < ya.r.hondo)) {
      porPieza.set(r.pieza, { r, copias: ya ? ya.copias + 1 : 1 });
    } else ya.copias++;
  }
  const nombres = [];
  for (const [pieza, { r, copias }] of porPieza) {
    const fuerza = e.resalta === pieza ? 1 : Math.max(0, Math.min(1, (r.abre - 0.25) / 0.45));
    if (fuerza <= 0.02 || r.x < -20 || r.x > w + 20 || r.y < -20 || r.y > h + 20) continue;
    const lado = r.x >= w / 2 ? 1 : -1;
    nombres.push({ pieza, copias, r, fuerza, lado, lx: r.x + lado * 30, ly: r.y - 16 });
  }
  // Por cada lado, de arriba hacia abajo, y ninguno a menos de 19 px del anterior.
  let html = "";
  for (const lado of [-1, 1]) {
    const fila = nombres.filter((x) => x.lado === lado).sort((a, b) => a.ly - b.ly);
    let piso = 14;
    for (const x of fila) {
      x.ly = Math.max(x.ly, piso);
      piso = x.ly + 19;
      const lx = Math.max(10, Math.min(w - 10, x.lx)), ly = Math.min(h - 8, x.ly);
      const texto = esc(x.pieza) + (x.copias > 1 ? " ×" + x.copias : "");
      html += `<g class="nombre${x.r.cnc ? "" : " no-cnc"}${e.resalta === x.pieza ? " encima" : ""}" opacity="${n1(x.fuerza)}">`
        + `<path class="tiro" d="M${n1(x.r.x)} ${n1(x.r.y)}L${n1(lx)} ${n1(ly)}h${lado * 6}"/>`
        + `<circle class="ancla" cx="${n1(x.r.x)}" cy="${n1(x.r.y)}" r="2.6"/>`
        + `<text x="${n1(lx + lado * 10)}" y="${n1(ly + 4)}" text-anchor="${lado > 0 ? "start" : "end"}">${texto}</text></g>`;
    }
  }
  svg.setAttribute("viewBox", `0 0 ${Math.max(1, w)} ${Math.max(1, h)}`);
  svg.innerHTML = guias + html;
}
//: Lo que cada proyecto lleva en uso (ui/motor/uso.js). Se calcula una vez por receta: la ficha se pinta muchas veces.
const usos = new WeakMap();
export function usoDe(r) {
  if (!r || typeof r !== "object") return TallaUso.de(null);
  if (!usos.has(r)) usos.set(r, TallaUso.de(r));
  return usos.get(r);
}
/** Lo que se le pasa al 3D: el proyecto solo, o el proyecto en uso. Lo de uso no es de la receta: se arma al dibujar. */
export const paraVisor = (r) => (E.uso && r ? TallaUso.con(r, usoDe(r)) : r);
/** Pone o saca del 3D lo que el proyecto lleva en uso, sin la animación de llegada. El proyecto queda armado. */
export function usoAlVisor() {
  const r = mirando(), v = r && abrirVisor();
  if (!v) return;
  ponTentativaEnVisor(null);
  E.abierta = false;
  E.paso = 0;
  E.alambre = false;
  v.poner(paraVisor(r));
  v.fijar(piezasCharla(r).map((p) => p.id));
  v.compilar(1, 0);
  v.recorrido(0);
  v.aparecer(1, 0);
}
/** Pone un proyecto en la escena. Lo que trae la IA entra como bosquejo, se compila solo y da una vuelta: se presenta. */
export function mostrarReceta(r, { bosquejo = false } = {}) {
  const v = abrirVisor();
  if (!v || !r) return;
  ponTentativaEnVisor(null);      // lo que se mira manda: la prueba de la capa creativa, si la hay, se vuelve a poner sola
  E.abierta = false;
  E.alambre = bosquejo;
  v.poner(paraVisor(r));
  v.fijar(piezasCharla(r).map((p) => p.id));    // las piezas elegidas para conversar siguen encendidas
  v.zoom(1);
  v.compilar(bosquejo ? 0 : 1, 0);
  v.recorrido(0);
  v.aparecer(0, 0);
  v.aparecer(1, 700);
  if (bosquejo) {
    v.girar(0.6, 0.42);
    v.orbitar(true);
    // Primero la forma, después la pieza terminada.
    setTimeout(() => { if (E.alambre && visor && !E.nuevo) { E.alambre = false; visor.compilar(1, 1400); pintar(); } }, 800);
  } else if (E.primera) {
    v.girar(0.1, 0.3);                // el primer proyecto de la sesión llega girando hasta su lugar
    v.mirar(0.6, 0.42, 1300);
  } else v.girar(0.6, 0.42);
  E.primera = false;
}
/**
 * Lo que la app aprendió del taller: con qué material, grueso, unión y estilo se trabaja de verdad aquí. Se escribe solo
 * cuando la persona guarda un proyecto, vive en su computador (la config de la app) y no sale a ninguna parte. No es
 * telemetría ni un perfil: es que el proyecto número diez no empiece pidiendo lo mismo que el primero.
 */
export function aprendido() {
  const c = E.config || {};
  const plancha = String(c.prefiere_plancha || "").split("x").map(Number).filter((n) => n > 0);
  return {
    tipo: TIPO[c.prefiere_tipo] ? c.prefiere_tipo : "repisa",
    estilo: ESTILO[c.prefiere_estilo] ? c.prefiere_estilo : "",
    material: MATERIAL[c.prefiere_material] ? c.prefiere_material : "mdf",
    grueso: Number(c.prefiere_grueso) > 0 ? Number(c.prefiere_grueso) : 15,
    union: UNION[c.prefiere_union] ? c.prefiere_union : "caja-y-espiga",
    plancha: plancha.length === 2 ? plancha : [1520, 2440],
    nuevo: !c.prefiere_material,
  };
}
/** Lo que se acaba de usar pasa a ser lo que la app espera la próxima vez. */
export function aprender(r) {
  if (!r || !r.material) return;
  const c = {
    prefiere_tipo: r.categoria, prefiere_material: r.material.tipo,
    prefiere_grueso: String(r.material.grueso), prefiere_union: r.union,
    prefiere_plancha: (r.material.plancha || []).join("x"),
  };
  if (r.estilo) c.prefiere_estilo = r.estilo;
  Object.assign(E.config, c);
  host.enviar("config", c);
}
