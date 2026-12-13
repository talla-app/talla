// Talla, la interfaz: la mesa de diseño, lo elegido: el material, la fresa, lo que Talla sugiere y la frase que se va escribiendo.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { aprendido, baja, CON_UNION, cuenta, decimal, E, esc, ESTILO, fraseMotor, MATERIAL, mm, replicaFalta, T, Tp,
  UN, UNION } from "./indice.js";

// Lo que se elige acá NO es decoración: el tipo dice cuánto peso tiene que aguantar, el material decide qué fresa sirve y
// el estilo trae sus propiedades de medida. La fresa no se elige: la elige el motor para ese material y para esta máquina.
//
// Cada opción es una tarjeta con su dibujo, y los dibujos no son imágenes pegadas: son geometría de verdad
// (ui/motor/muestras.js) pasada por el mismo motor que dibuja los proyectos. La muestra de una unión es un encaje que pasa la
// revisión de armado, en el material y el grueso que la persona eligió.
// El estilo va antes que el material: de las dos cosas juntas (para qué es y cómo se ve) sale el material que se sugiere.
export const PASOS = ["tipo", "estilo", "material", "union", "pedido"];
export const PREGUNTA = { tipo: "¿Qué vas a hacer?", estilo: "¿Con qué estilo?", material: "¿De qué lo hacemos?",
  union: "¿Cómo se unen las piezas?", pedido: "¿Algo más que tu IA deba saber?" };
export const M = TallaMuestras, Cu = TallaCuerpos;
export const COLORES = {}, ALFA = {};
for (const [k, v] of Object.entries(TallaVisor.MATERIALES)) { COLORES[k] = v.color; ALFA[k] = v.alfa; }

/** El dibujo en líneas de una muestra, hecho una vez: el color lo pone el CSS, así que sirve en claro y en oscuro. */
export const dibujos = new Map();
export function dibujo(clave, hacer, opc) {
  if (!dibujos.has(clave)) {
    let svg = "";
    try {
      const r = hacer();
      svg = r ? TallaDibujo.svg(Cu.de(r), { abre: 1, fijo: true, ...opc }) : "";
    } catch {
      svg = "";
    }
    dibujos.set(clave, svg);
  }
  return dibujos.get(clave);
}

/** Las tablas del taller, juntas por material y grueso: un proyecto es de UN material y UN grueso. La de más madera primero. */
export function gruposTablas() {
  const gs = new Map();
  for (const t of E.tengo) {
    if (t.que !== "tabla") continue;
    const k = t.material + "|" + t.grueso;
    if (!gs.has(k)) gs.set(k, { clave: k, material: t.material, grueso: t.grueso, tablas: [], area: 0 });
    const g = gs.get(k);
    g.tablas.push(t);
    g.area += t.ancho * t.largo * t.cantidad;
  }
  return [...gs.values()].sort((a, b) => b.area - a.area);
}
export const grupoElegido = (n) => { const gs = gruposTablas(); return gs.find((g) => g.clave === n.grupo) || gs[0] || null; };
/** Con qué se va a trabajar: el material y el grueso de tus tablas si usas lo que tienes, o los que elegiste. */
export function conQue(n) {
  const g = n.con === "tengo" ? grupoElegido(n) : null;
  return g ? { material: g.material, grueso: g.grueso, grupo: g, union: n.union }
    : { material: n.material, grueso: Number(n.grueso) > 0 ? Number(n.grueso) : 15, grupo: null, union: n.union };
}
/** Lo que se le cuenta a la IA y lo que después se revisa: las tablas del grupo elegido y todo lo demás que hay. */
export function tengoParaPedir(n) {
  if (n.con !== "tengo") return null;
  const g = grupoElegido(n);
  // Las tablas del material de arriba y las de cada otro material: cada pieza se revisa contra las de su material.
  const otros = otrosDe(n).flatMap((o) => (gruposTablas().find((x) => x.material === o.material && Number(x.grueso) === o.grueso) || { tablas: [] }).tablas);
  const l = [...(g ? g.tablas : []), ...otros, ...E.tengo.filter((x) => x.que === "extra")];
  return l.length ? l : null;
}
// La fresa del proyecto la elige el motor para ese material, ese grueso y esa unión: con un material delgado y una unión
// de encaje, la fresa tiene que entrar en encajes del grueso del material (ui/motor/fresas.js: F.paraProyecto).
export const fresaDe = (q) => TallaFresas.paraProyecto(q.material, q.grueso, q.union);
//: Los materiales de más que lleva un proyecto, aparte del de arriba: el mismo tope de receta_formato.MAX_MATERIALES.
export const MATERIALES_MAX = 3;
//: Lo más que se escribe de para qué es cada uno («la pantalla»): el mismo tope de LARGO_PARA en bin/receta.py.
export const PARA_MATERIAL = 60;
/** «acrílico de 5 mm»: un material en el medio de una frase. */
export const materialEnFrase = (tipo, grueso) => Tp("{material} de {g} mm", { material: baja(T(MATERIAL[tipo] || tipo)), g: mm(grueso) });
/**
 * Los otros materiales que eligió la persona en la mesa (una lámpara con la base de madera y la pantalla de acrílico),
 * los que cuentan: uno igual al de arriba o repetido no se suma, y con lo que hay en el taller, solo los que están entre
 * sus tablas.
 */
export function otrosDe(n) {
  const q = conQue(n), tengo = n.con === "tengo", vistos = new Set([`${q.material}|${q.grueso}`]), out = [];
  for (const o of n.otros || []) {
    const g = Number(o.grueso) || 0, llave = `${o.material}|${g}`;
    if (!MATERIAL[o.material] || !(g > 0) || vistos.has(llave)) continue;
    if (tengo && !gruposTablas().some((x) => x.material === o.material && Number(x.grueso) === g)) continue;
    vistos.add(llave);
    out.push({ material: o.material, grueso: g, para: String(o.para || "").trim() });
  }
  return out.slice(0, MATERIALES_MAX);
}
/**
 * Los materiales del proyecto como van al pedido. La fresa de cada uno la elige el motor con los gruesos que entran en
 * sus encajes (F.paraProyecto), y los pares que no se pueden encajar salen de F.entra: la IA recibe los mismos números
 * con que después se revisa el diseño. `texto` es el campo «materiales» de bin/receta.py (_materiales_de), "" con uno solo.
 */
export function materialesParaPedir(q, otros, union) {
  const todos = [{ tipo: q.material, grueso: q.grueso }, ...otros.map((o) => ({ tipo: o.material, grueso: o.grueso }))];
  const gruesos = todos.map((m) => m.grueso);
  const fresa = TallaFresas.paraProyecto(q.material, q.grueso, union, gruesos);
  if (!otros.length) return { fresa, texto: "", sinFresa: [] };
  const numero = (x) => Number(String(x).replace(",", "."));
  const noEntran = [];
  if (TallaFresas.ENCAJAN.includes(union)) {
    for (const h of todos) {
      for (const e of todos) {
        if (h === e) continue;
        const r = TallaFresas.entra(h, e);
        if (!r.fresa) noEntran.push({ entra: e.tipo, ge: e.grueso, hospeda: h.tipo, gh: h.grueso,
          ...(r.valores && r.valores.d ? { d: numero(r.valores.d), l: numero(r.valores.l) } : {}) });
      }
    }
  }
  const sinFresa = [];
  const lista = otros.map((o) => {
    const f = TallaFresas.paraProyecto(o.material, o.grueso, union, gruesos);
    if (!f) sinFresa.push(o);
    return { material: o.material, grueso: o.grueso, para: o.para || "", ...(f ? { fresa: f.id, pasada: f.corte.pasada } : {}) };
  });
  return { fresa, texto: JSON.stringify({ otros: lista, noEntran }), sinFresa };
}
/** Los otros materiales de una receta, como los elige la persona: así una corrección los mantiene. */
export const otrosDeReceta = (r) => TallaGeo.materiales(r).slice(1).map((m) => ({ material: m.tipo, grueso: m.grueso, para: "" }));
/** Una frase de muestras.js → ENTRE en el idioma de la pantalla: los materiales con su nombre y las medidas en mm. */
function entreEnPalabras(p) {
  const v = { ...p.valores };
  for (const k of ["entra", "hospeda", "a", "b", "madera", "plastico", "otro", "material"]) if (MATERIAL[v[k]]) v[k] = baja(T(MATERIAL[v[k]]));
  // Los gruesos como en el resto de la mesa; el diámetro de la fresa con la coma del idioma, como en «Corte».
  for (const k of ["ge", "gh", "g", "ga", "gb", "d", "l", "min"]) {
    const x = Number(String(v[k]).replace(",", "."));
    if (v[k] != null && Number.isFinite(x)) v[k] = k === "d" ? decimal(x) : mm(x);
  }
  if (UNION[v.union]) v.union = baja(T(UNION[v.union]));
  // Las frases del motor van en minúscula y sin punto, para ir dentro de otra; aquí van solas.
  const s = Tp(p.frase, v);
  return s.charAt(0).toUpperCase() + s.slice(1) + ".";
}
/** Lo que pasa entre cada par de materiales del proyecto con esta unión (ui/motor/muestras.js → ENTRE), sin repetir. */
export function entreDe(todos, union) {
  const out = [], vistas = new Set();
  for (let i = 0; i < todos.length; i++) {
    for (let j = i + 1; j < todos.length; j++) {
      for (const p of M.ENTRE({ tipo: todos[i].material, grueso: todos[i].grueso }, { tipo: todos[j].material, grueso: todos[j].grueso }, union)) {
        const texto = entreEnPalabras(p);
        if (!vistas.has(texto)) { vistas.add(texto); out.push({ gravedad: p.gravedad, texto, noEntra: /no entra en una caja/.test(p.frase) }); }
      }
    }
  }
  return out;
}
/**
 * Lo que no deja pedir el diseño, en una frase, o "". Un material sin fresa no se puede cortar, y la cola de milano une
 * piezas del mismo grueso (el formato no deja otra cosa). Un par que no se puede encajar sí se pide: la IA lo sabe.
 */
export function mesaFalta(n) {
  return fresaFalta(n) || colaFalta(n) || replicaFalta(n);
}
/** Un material sin fresa: el paso del material lo dice ahí mismo, y no se sigue hasta cambiarlo. */
export function fresaFalta(n) {
  const q = conQue(n), m = materialesParaPedir(q, otrosDe(n), n.union);
  if (!m.fresa) return T("No tengo una fresa para cortar ese grueso en ese material. Cambia el material o el grueso para poder diseñarlo.");
  if (m.sinFresa.length) return Tp("No tengo una fresa para cortar {material}. Cambia ese material o su grueso.", { material: materialEnFrase(m.sinFresa[0].material, m.sinFresa[0].grueso) });
  return "";
}
/** La cola de milano entre dos gruesos: lo dicen el paso del material, el de la unión y el pedido. Se sigue igual: se
 *  arregla cambiando la unión o un grueso, y la persona tiene que poder ir a cualquiera de los dos. */
export function colaFalta(n) {
  const q = conQue(n);
  return n.union === "cola-de-milano" && otrosDe(n).some((o) => o.grueso !== q.grueso)
    ? T("La cola de milano une piezas del mismo grueso. Elige otra unión, o el mismo grueso para todo.") : "";
}
/** Si por la unión va una fresa más fina que la de siempre para ese material, la frase que lo explica. Si no, "". */
/**
 * Con cuántas fresas se corta lo que atraviesa. Importa solo cuando un encaje pide una fresa más fina que la de siempre:
 * o va todo con la fina (un programa por paño y la fresa no se cambia), o las piezas sin nada fino van con la gruesa
 * (más rápido, pero hay que cambiar la fresa y volver a poner el cero de Z). Por omisión, una sola: cada cambio de
 * fresa es un lugar más donde equivocarse. Lo aplica ui/motor/arregla.js cuando llega un diseño.
 */
export function cuantasFresas() {
  const varias = E.config.fresas === "varias";
  return `<div class="cuantas-fresas"><div class="pz-seg" role="group" aria-label="Con cuántas fresas cortas">
        <button type="button" data-fresas="una" aria-pressed="${!varias}">Una sola fresa</button>
        <button type="button" data-fresas="varias" aria-pressed="${varias}">Varias fresas</button></div>
      <p class="suave">${varias
      ? "Las piezas que no llevan nada fino se cortan con la fresa gruesa, que es más rápida. Salen más programas: entre uno y otro cambias la fresa y vuelves a poner el cero de Z."
      : "Todo se corta con la misma fresa: un programa por paño y la fresa no se cambia. Si un encaje pide una fina, todo va con la fina y demora más."}</p></div>`;
}
/** El control de la máquina: el que la persona eligió en Ajustes, o Mach3 si no eligió (ui/motor/codigo.js). */
export const controlDe = () => TallaCodigo.control(E.config.control);
/**
 * Para qué control se escribe el código G. Los recorridos son los mismos en todos: cambia cómo se escribe el archivo
 * (el preámbulo, la espera del husillo, el fin y la extensión). Mach3 es el de la máquina con que se hizo Talla; los
 * demás salen de la documentación de cada control y nadie los ha corrido en una máquina: se dice aquí y en el LEEME.
 */
export function controlAjustes() {
  const K = TallaCodigo, id = controlDe(), c = K.CONTROLES[id];
  const botones = Object.keys(K.CONTROLES).map((x) =>
    `<button type="button" data-control="${x}" aria-pressed="${x === id}" data-sin-traducir>${esc(K.CONTROLES[x].nombre)}</button>`).join("");
  return `<div class="el-control"><div class="pz-seg" role="group" aria-label="El control de tu máquina">${botones}</div>
      <p class="suave" data-sin-traducir>${esc(c.nuevo
      ? Tp("Sin probar en máquina: nadie ha corrido todavía un archivo de Talla en una máquina con {control}. Las órdenes salen de la documentación de {control} y las revisa el mismo revisor. Los archivos terminan en {ext}.", { control: c.nombre, ext: c.extension })
      : Tp("Talla escribe el código para {control}, el control de la máquina con que se hizo. Los archivos terminan en {ext}.", { control: c.nombre, ext: c.extension }))}</p>
      <p class="suave">Un archivo sirve solo para el control para el que se escribió. Si cambias de control, vuelve a guardar el código de tus proyectos.</p></div>`;
}
export function porQueFina(q, f, otros) {
  const deSiempre = TallaFresas.elegir(q.material, "contorno", { profundidad: q.grueso, grueso: q.grueso });
  if (!f || !deSiempre || !(f.diametro < deSiempre.diametro)) return "";
  // Con varios materiales, la caja más angosta es la del material más delgado que entra en este.
  const fino = Math.min(q.grueso, ...(otros || []).map((o) => o.grueso));
  if (fino < q.grueso) {
    return Tp("Va una fresa de {d} mm y no la de {era}: con esta unión, el encaje más angosto mide {g} mm, lo que el material más delgado, y la fresa tiene que entrar en él.",
      { d: decimal(f.diametro), era: decimal(deSiempre.diametro), g: mm(fino) });
  }
  return Tp("Va una fresa de {d} mm y no la de {era}: con esta unión los encajes miden lo que el material, {g} mm, y la fresa tiene que entrar en ellos.",
    { d: decimal(f.diametro), era: decimal(deSiempre.diametro), g: mm(q.grueso) });
}
/**
 * El material y el grueso que Talla sugiere para lo elegido: sale de la ficha del tipo (para qué es) y del estilo (cómo se
 * ve), en ui/motor/muestras.js. De los materiales que sirven, primero el que ya se usa en este taller.
 */
export function sugerencia(n) {
  const s = M.sugiere(n.tipo, n.estilo);
  if (!s) return null;
  const a = aprendido();
  const material = !a.nuevo && s.materiales.includes(a.material) ? a.material : s.material;
  return { ...s, material, grueso: M.gruesoPara(n.tipo, n.estilo, material) };
}
/**
 * Pone lo sugerido como material y grueso. Sin `forzar`, solo mientras la persona no haya elegido los suyos en este
 * diseño: cambiar de tipo o de estilo no le pisa una decisión.
 */
export function aplicarSugerido(n, forzar) {
  if (n.suyo && !forzar) return;
  const s = sugerencia(n);
  if (!s || !s.grueso) return;
  n.material = s.material;
  n.grueso = s.grueso;
  n.suyo = false;
}
/** Por qué se sugiere eso, en una frase: primero manda para qué es el objeto, después cómo se ve. */
export function porQueSugiere(n, s) {
  const p = M.PERFILES[n.tipo];
  const uso = p.cuelga ? T("Cuelga, así que tiene que pesar poco.") : TallaResiste.CARGAS[n.tipo] ? T("Recibe peso, así que no va en lo más delgado.")
    : p.intemperie ? T("Vive afuera, así que va en algo que aguante el agua.") : "";
  if (s.calza === false) {
    return Tp("El estilo {estilo} suele ir en {lista}, y ninguno es lo usual para {un}: aquí manda para qué es.",
      { estilo: baja(T(ESTILO[n.estilo])), lista: M.ESTILOS[n.estilo].materiales.map((x) => baja(T(MATERIAL[x]))).join(", "), un: T(UN[n.tipo]) })
      + (uso ? " " + uso : "");
  }
  return uso;
}
//: Lo que hay que saber de un material y un grueso para este tipo de objeto (ui/motor/muestras.js → avisos). No bloquean.
const AVISO_MATERIAL = {
  intemperie: "El MDF se hincha con el agua. Para algo que vive afuera va mejor {lista}.",
  material: "{material} no es lo usual para {un}. Lo usual es {lista}.",
  delgado: "{g} mm es delgado para {un}: lo usual es de {a} a {b} mm.",
  pesa: "{g} mm pesa más de lo que conviene colgar: lo usual es de {a} a {b} mm.",
  grueso: "{g} mm es más grueso de lo usual para {un}, que es de {a} a {b} mm. Sirve, pero pesa y cuesta más.",
};
/** Los avisos de lo elegido, ya en frases. */
export function avisosMaterial(n) {
  const q = conQue(n), p = M.PERFILES[n.tipo];
  if (!p) return [];
  return M.avisos(n.tipo, q.material, q.grueso).map((k) => Tp(AVISO_MATERIAL[k], {
    material: T(MATERIAL[q.material] || q.material), un: T(UN[n.tipo]), g: mm(q.grueso), a: mm(p.grueso[0]), b: mm(p.grueso[1]),
    lista: p.materiales.map((x) => baja(T(MATERIAL[x]))).join(", ") }));
}
//: Lo que un estilo le hace a cualquier objeto (ui/motor/muestras.js → rasgos), dicho para quien va a elegir.
export const FORMA_ESTILO = { curvas: "Curvas: lo que puede ser redondo, va redondo.", rectas: "Líneas rectas, con la esquina apenas suavizada.",
  vivas: "Esquinas vivas, sin redondear.", chaflan: "Esquinas cortadas en diagonal.", escalon: "Esquinas en escalones, siempre simétricas.",
  circulos: "Círculos, medios círculos y rectas: lo redondo es un círculo entero, y lo recto queda vivo.",
  libre: "Curvas libres y continuas en todo borde que se ve, sin esquinas marcadas.",
  costillas: "Costillas planas y paralelas, cruzadas en rejilla con otras, con aire entre ellas.",
  "sin-puntas": "Todo redondeado: ninguna punta ni esquina viva, tampoco en las aberturas.",
  angulos: "Ángulos marcados y biseles grandes, sin curvas." };
export const PESO_ESTILO = { liviano: "Liviano: piezas finas y aire entre ellas.", medio: "Ni fino ni macizo: proporciones tranquilas.",
  macizo: "Macizo: piezas gruesas, con el peso a la vista." };
//: Lo mismo en una o dos palabras, para las etiquetas que se leen de un vistazo, sin bajar.
export const FORMA_CORTA = { curvas: "Curvas", rectas: "Líneas rectas", vivas: "Esquinas vivas", chaflan: "Esquinas en diagonal", escalon: "Escalones",
  circulos: "Círculos y rectas", libre: "Curvas libres", costillas: "Costillas en cruz", "sin-puntas": "Sin puntas", angulos: "Ángulos y biseles" };
export const PESO_CORTO = { liviano: "Liviano", medio: "Peso medio", macizo: "Macizo" };
//: Hacia dónde saca la viruta cada fresa (el dato es de ui/motor/fresas.js). Es lo que decide qué cara queda limpia.
const VIRUTA = { arriba: "la viruta sale hacia arriba", abajo: "la viruta sale hacia abajo", "las-dos": "la viruta queda apretada al medio" };
/**
 * Una fresa con su dibujo. Un nombre solo («espiral descendente de 6 mm») no sirve para encontrarla en el cajón: el dibujo
 * muestra cómo es, y las señas dicen lo que hay que mirar en la fresa de verdad. `f` trae {id, nombre} y, si se quiere,
 * {forma, porque, corte}; `rotulo` va arriba del nombre.
 */
/** Una fresa en palabras: su nombre, sus señas, qué forma corta, por qué es esa y sus números. Sin HTML. */
export function fresaEnPalabras(f) {
  const leida = TallaFresas.leer(f.id);
  return {
    leida, nombre: fraseMotor(f.nombre),
    senas: leida.familia ? [cuenta(leida.filos, "1 filo", "{n} filos"), VIRUTA[leida.viruta] ? T(VIRUTA[leida.viruta]) : ""].filter(Boolean).join(" · ") : "",
    forma: f.forma ? fraseMotor(f.forma) : "",
    porque: f.porque ? fraseMotor(f.porque) : "",
    numeros: f.corte ? Tp("{rpm} rpm · {avance} mm/min · baja {pasada} mm por vuelta", { rpm: f.corte.rpm, avance: f.corte.avance, pasada: decimal(f.corte.pasada) })
      + (f.corte.limitado ? " · " + T("al tope de la máquina") : "") : "",
  };
}
export function fresaFicha(f, rotulo) {
  const w = fresaEnPalabras(f);
  return `<div class="fresa-ficha" data-fresa="${esc(f.id)}">${TallaDibujo.fresa(w.leida, { titulo: w.nombre })}
      <div class="fresa-texto">${rotulo ? `<p class="rotulo">${rotulo}</p>` : ""}
        <strong data-sin-traducir>${esc(w.nombre)}</strong>
        ${w.senas ? `<span class="senas" data-sin-traducir>${esc(w.senas)}</span>` : ""}
        ${w.forma ? `<span data-sin-traducir>${esc(w.forma)}</span>` : ""}
        ${w.porque ? `<span class="suave" data-sin-traducir>${esc(w.porque)}</span>` : ""}
        ${w.numeros ? `<span class="numeros" data-sin-traducir>${esc(w.numeros)}</span>` : ""}
      </div></div>`;
}
export const SIN_FRESA = `<p class="aviso-malo">No tengo una fresa para cortar ese grueso en ese material.</p>`;
/** Lo elegido en un paso: es lo que la explicación muestra cuando el puntero no está sobre otra tarjeta. */
export const elegidoDe = (paso) => {
  const n = E.nuevo;
  if (paso === "material") return n.con === "tengo" ? "@tengo" : n.material;
  return paso === "pedido" ? "" : n[paso] || "";
};

/** Una frase traducida con botones adentro: se traduce y se escapa la frase, y recién ahí entran los botones. */
function conHuecos(frase, huecos) {
  const marcas = {};
  for (const k of Object.keys(huecos)) marcas[k] = `\u0001${k}\u0002`;
  return esc(Tp(frase, marcas)).replace(/\u0001(\w+)\u0002/g, (_, k) => huecos[k]);
}
/** Lo elegido en la mesa, en palabras: las cuatro partes de la frase. */
function partesFrase() {
  const n = E.nuevo, q = conQue(n);
  return {
    que: T(UN[n.tipo] || n.tipo),
    material: q.grupo
      ? Tp("mis tablas de {material} de {g} mm", { material: baja(T(MATERIAL[q.material] || q.material)), g: mm(q.grueso) })
      : Tp("{material} de {g} mm", { material: baja(T(MATERIAL[q.material] || q.material)), g: mm(q.grueso) }),
    union: T(CON_UNION[n.union] || n.union),
    estilo: n.estilo ? Tp("de estilo {estilo}", { estilo: baja(T(ESTILO[n.estilo])) }) : T("sin un estilo fijo"),
  };
}
const FRASE = "Quiero {que} {estilo}, de {material}, {union}.";
/** Cada material de más va en su propia oración, con para qué es si la persona lo dijo. */
function frasesOtros() {
  const n = E.nuevo, tengo = n.con === "tengo";
  return otrosDe(n).map((o) => {
    const material = tengo ? Tp("mis tablas de {material} de {g} mm", { material: baja(T(MATERIAL[o.material] || o.material)), g: mm(o.grueso) })
      : materialEnFrase(o.material, o.grueso);
    return { material, para: o.para, frase: o.para ? "Lleva también {material} para {para}." : "Lleva también {material}." };
  });
}
/**
 * La misma frase sin botones. Es el pedido cuando la persona no escribe nada más: lo que eligió ya dice qué quiere, y
 * obligarla a escribir algo extra era un botón apagado que no explicaba por qué.
 */
export const frasePlana = () => [Tp(FRASE, partesFrase()), ...frasesOtros().map((o) => Tp(o.frase, o))].join(" ");
/** La frase de la mesa: dice lo elegido hasta ahora, y cada parte subrayada lleva a su paso. */
export function fraseMesa() {
  const n = E.nuevo, p = partesFrase();
  // Un <span> con rol de botón y no un <button>: el botón es una caja, no se parte en dos líneas y suelta la coma que lo sigue.
  const hueco = (paso, texto) => `<span role="button" tabindex="0" class="hueco" data-ir="${paso}"${
    n.paso === paso ? ' aria-current="step"' : ""}>${esc(texto)}</span>`;
  return [conHuecos(FRASE, { que: hueco("tipo", p.que), estilo: hueco("estilo", p.estilo),
    material: hueco("material", p.material), union: hueco("union", p.union) }),
    ...frasesOtros().map((o) => conHuecos(o.frase, { material: hueco("material", o.material), para: esc(o.para) }))].join(" ");
}

export function opcion(id, nombre, pie, svg, elegido, dato) {
  return `<button type="button" class="opcion" ${dato || "data-op"}="${esc(id)}" aria-pressed="${elegido}">
      <span class="opcion-dibujo" aria-hidden="true">${svg || ""}</span>
      <span class="opcion-nombre" data-sin-traducir>${esc(nombre)}</span>
      ${pie || ""}</button>`;
}
export const pieTexto = (t) => `<span class="opcion-pie" data-sin-traducir>${esc(t)}</span>`;
/** Tres barritas: cuánto aguanta una unión, de 1 a 3. Las barras son un dibujo; el número va escrito para quien no las ve. */
export const barras = (n) => `<span class="barras" aria-hidden="true">${[1, 2, 3].map((i) => `<i${i <= n ? ' class="si"' : ""}></i>`).join("")}</span>`;
