// Talla, la interfaz: que tu IA mire el dibujo de lo que diseñó (ui/motor/vistas.js).
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { aLaVista, BASE64, COLORES, cuenta, E, ES_VISTA, esc, etapaPedir, FOTO_GRANDE, host, marcarEspera, paraIA,
  pesoB64, pintar, ponRelojIA, relojIA, seguirEtapas, T, VISTAZO, vistoDe } from "./indice.js";

//: En la vista previa del navegador no hay IA, y ahí no se mira nada. Las pruebas lo prenden para recorrer el camino.
let miraEnVista = false;
//: Otro módulo no puede asignar lo que importa: desde afuera, «miraEnVista» se cambia con esto.
export function ponMiraEnVista(v) { return (miraEnVista = v); }
//: Cuántas miradas van en camino. Con más de una (la persona pidió otro diseño mientras la IA miraba el anterior), una
//: respuesta no dice de cuál es: esa no se usa.
export let mirandoAhora = 0;
//: Otro módulo no puede asignar lo que importa: desde afuera, «mirandoAhora» se cambia con esto.
export function ponMirandoAhora(v) { return (mirandoAhora = v); }

// La IA diseña con números y no ve el resultado. Con las formas listas, Talla dibuja el diseño armado en cuatro vistas
// (ui/motor/vistas.js) y se lo muestra, con el pedido y las fotos de referencia. La IA responde lo que ve y, si algo
// está mal, qué corregir y por qué (recetaMirar: de ahí no sale ninguna receta). Con eso, la etapa que corresponde se
// repite una vez: las formas, o la idea si hay que mover, agregar o quitar piezas. Va una sola mirada por diseño, la
// persona puede seguir sin ella, y si la mirada o su corrección no llegan, el diseño sigue como estaba.

/** La hoja de vistas de un diseño, como JPEG en base64 dentro de los topes de una foto. null si no se pudo dibujar. */
function hojaDeVistas(r) {
  try {
    const lugar = (TallaUso.LUGAR || {})[r.categoria];
    const h = TallaVistas.hoja(r, { colores: COLORES, suelo: lugar === "suelo" || lugar === "mesa" });
    if (!h) return null;
    const tela = document.createElement("canvas");
    tela.width = h.ancho;
    tela.height = h.alto;
    const c = tela.getContext("2d");
    if (!c) return null;
    TallaVistas.pintar(c, h);
    for (const calidad of [0.86, 0.76, 0.66, 0.56]) {
      const t = tela.toDataURL("image/jpeg", calidad).split(",")[1] || "";
      if (BASE64.test(t) && pesoB64(t) <= FOTO_GRANDE.peso) return t;
    }
  } catch { /* sin dibujo no hay mirada: el diseño sigue igual */ }
  return null;
}
/** ¿Hay una IA que pueda mirar? La vista previa no tiene ninguna, y Gemini no mira imágenes. */
function puedeMirar() {
  if (ES_VISTA && !miraEnVista) return false;
  const ia = (E.ias || []).find((x) => x.id === E.config.ia);
  return !(ia && ia.ve === false);
}
/** Le muestra a la IA el dibujo de las formas que acaba de hacer. false si no hay qué mirar o ya se miró: el diseño sigue. */
export function mirarElDibujo() {
  const et = E.etapas, h = et && et.hechas[1];
  if (!h || et.ejemplo || et.vio || !puedeMirar()) return false;
  // El dibujo que calcó la persona no viaja hacia la IA, tampoco dibujado: la hoja sale de la receta sin él.
  const hoja = hojaDeVistas(TallaAdornos.sinDibujo(h.receta));
  if (!hoja) return false;
  const r = h.receta, d = et.datos;
  const fotos = typeof d.fotos === "string" && d.fotos ? d.fotos.split(",").slice(0, VISTAZO.fotos).join(",") : "";
  et.vio = { estado: "mira", desde: Date.now(), veo: "", cambios: [], corrigio: false, vuelve: false, hoja, s: 0, antes: null, conservo: 0 };
  et.desde = Date.now();
  E.pensando = true;
  clearInterval(relojIA);
  ponRelojIA(setInterval(marcarEspera, 1000));
  mirandoAhora++;
  const texto = (s) => (typeof s === "string" ? s : "");
  // Lo elegido se lee del diseño, que es lo que se dibujó; lo que el diseño no dice, de lo que mandó la mesa.
  const elegido = { tipo: texto(r.categoria || d.tipo), estilo: texto(r.estilo || d.estilo),
    material: texto((r.material || {}).tipo || d.material), grueso: String((r.material || {}).grueso || d.grueso || ""),
    union: texto(r.union || d.union) };
  host.enviar("recetaMirar", { texto: d.texto, ...Object.fromEntries(Object.entries(elegido).filter(([, v]) => v)),
    ...(d.materiales ? { materiales: d.materiales } : {}), ...(d.para ? { para: d.para } : {}),
    ...(d.ajuste ? { ajuste: d.ajuste, ...(d.holgura ? { holgura: d.holgura } : {}) } : {}),
    receta: paraIA(r), vistas: hoja, ...(fotos ? { fotos } : {}) });
  pintar();
  aLaVista(".trabajando, .etapas-caja");
  return true;
}
/** Lo que respondió la IA al mirar, con los topes de VISTAZO. Lo que no tiene esa forma se bota. null si no dijo nada. */
export function miradaLeida(x) {
  const linea = (t, n) => (typeof t === "string" ? t.replace(/\s+/g, " ").trim().slice(0, n) : "");
  const veo = linea(x.veo, VISTAZO.veo);
  if (!veo) return null;
  const cambios = (Array.isArray(x.cambios) ? x.cambios : []).slice(0, VISTAZO.cambios).map((c) => {
    if (!c || typeof c !== "object") return null;
    const dice = linea(c.dice, VISTAZO.dice), porque = linea(c.porque, VISTAZO.porque), todo = c.todo === true;
    const piezas = [...new Set((Array.isArray(c.piezas) ? c.piezas : []).filter((p) => typeof p === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(p)))];
    return dice && porque && (todo || piezas.length) ? { dice, porque, piezas, ...(todo ? { todo: true } : {}) } : null;
  }).filter(Boolean);
  return { veo, cambios };
}
/** Lo que vio, como va en el pedido de la etapa que lo corrige: un texto JSON dentro de su tope. Lo que no cabe, lo último, no va. */
export function vistazoDe(cambios) {
  const pesa = (t) => new TextEncoder().encode(t).length;
  let lista = cambios.slice(0, VISTAZO.cambios);
  while (lista.length > 1 && pesa(JSON.stringify(lista)) > VISTAZO.largo) lista = lista.slice(0, -1);
  return JSON.stringify(lista);
}
/**
 * Lo que la IA vio se corrige en la etapa que lo dibuja, una vez. Si todo es de la forma de unas piezas, se repiten las
 * formas y la IA manda solo esas piezas. Si algo es de la idea (mover, agregar o quitar piezas), se vuelve a la idea, y
 * las formas se hacen de nuevo con lo demás a la vista.
 */
export function corregirLoVisto() {
  const et = E.etapas, v = et.vio, vistazo = vistazoDe(v.cambios);
  v.vuelve = v.cambios.some((c) => c.todo);
  if (v.vuelve) {
    const hechas = et.hechas.slice();
    et.intento = { i: 0, hecha: hechas[0], visto: true, resto: hechas.slice(1) };
    et.porVer = v.cambios.filter((c) => !c.todo);
    // Las formas que ya tenía el diseño: con la idea corregida, las piezas que siguen igual las conservan (etapaPedir).
    v.antes = { idea: hechas[0].idea, formas: hechas[1].receta };
    v.conservo = 0;
    return etapaPedir(0, { idea: JSON.stringify(hechas[0].idea), vistazo }, { ia: true });
  }
  et.intento = { i: 1, hecha: et.hechas[1], visto: true };
  return etapaPedir(1, { rechazada: paraIA(et.hechas[1].receta), vistazo }, { ia: true });
}
/** «Sigue sin que lo mire»: el diseño sigue con los encajes. Si la mirada llega después, no se usa. */
export function saltarMirada() {
  const et = E.etapas, v = et && et.vio;
  if (!v || v.estado !== "mira") return;
  v.estado = "saltada";
  E.pensando = false;
  clearInterval(relojIA);
  seguirEtapas();
}
/** Lo que dice la línea de las formas sobre la mirada, cuando ya pasó. */
export function vioDice(v, deTalla) {
  if (!v || v.estado !== "lista") return "";
  if (v.fallo) return T("No alcanzó a mirar el dibujo.");
  const n = v.cambios.length;
  if (!n) return T("Después miró el dibujo y no le cambió nada.");
  // Las formas que quedaron las conservó Talla: la mirada y su corrección fueron antes, en la idea.
  if (deTalla && v.corrigio) return cuenta(n, "Antes, tu IA miró el dibujo y corrigió 1 cosa.", "Antes, tu IA miró el dibujo y corrigió {n} cosas.");
  return v.corrigio ? cuenta(n, "Después miró el dibujo y corrigió 1 cosa.", "Después miró el dibujo y corrigió {n} cosas.")
    : cuenta(n, "Después miró el dibujo y vio 1 cosa, pero la corrección no llegó mejor: quedó como estaba.",
      "Después miró el dibujo y vio {n} cosas, pero la corrección no llegó mejor: quedó como estaba.");
}
/** En la propuesta: lo que tu IA dijo al mirar el dibujo, lo que corrigió y el dibujo que miró. */
export function loQueVio() {
  const v = E.propuesta ? vistoDe.get(E.propuesta) : null;
  if (!v || v.estado !== "lista" || v.fallo || !v.veo) return "";
  const n = v.cambios.length;
  const titulo = !n ? T("Tu IA miró el dibujo de este diseño y no le cambió nada")
    : v.corrigio ? cuenta(n, "Tu IA miró el dibujo de este diseño y corrigió 1 cosa", "Tu IA miró el dibujo de este diseño y corrigió {n} cosas")
    : cuenta(n, "Tu IA miró el dibujo de este diseño y vio 1 cosa que no quedó corregida", "Tu IA miró el dibujo de este diseño y vio {n} cosas que no quedaron corregidas");
  return `<details class="arreglado vistazo"><summary data-sin-traducir>${esc(titulo)}</summary>
        <p class="suave">Lo que dijo al mirarlo:</p>
        <p data-sin-traducir>${esc(v.veo)}</p>
        ${n ? `<p class="suave">${v.corrigio ? "Lo que corrigió, y por qué:" : "Lo que vio, y por qué:"}</p>
        <ul>${v.cambios.map((c) => `<li data-sin-traducir>${esc(c.dice)} <span class="suave">${esc(c.porque)}</span></li>`).join("")}</ul>` : ""}
        ${v.corrigio && v.conservo ? `<p class="suave" data-sin-traducir>${esc(cuenta(v.conservo, "Al corregir, Talla conservó la forma de 1 pieza que ya estaba bien: tu IA no la dibujó de nuevo.",
        "Al corregir, Talla conservó la forma de {n} piezas que ya estaban bien: tu IA no las dibujó de nuevo."))}</p>` : ""}
        <p class="suave">${n && v.corrigio ? "El dibujo que miró, antes de corregirlo:" : "El dibujo que miró:"}</p>
        <img class="vistazo-hoja" alt="El diseño dibujado en cuatro vistas: en perspectiva, de frente, de lado y desde arriba" src="data:image/jpeg;base64,${esc(v.hoja)}">
      </details>`;
}
