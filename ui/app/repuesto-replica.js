// Talla, la interfaz: la mesa de diseño: lo que se anota de un repuesto y de una réplica (con la búsqueda de sus medidas).
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { AJUSTE, AJUSTE_DICE, AJUSTE_ES, baja, BASADO_EN, E, esc, HOLGURA, host, limpioReplica, M, MEDIDA_REPLICA,
  mm, PARA, PARA_ES, pintar, PREGUNTAS, REGLA_REPUESTO, reloj, REPLICA, T, Tp } from "./indice.js";

/** Lo que hay que saber de un repuesto ANTES de elegir el tipo: qué sale de una tabla y qué no hace Talla. */
export function reglaRepuesto() {
  return `<div class="regla-repuesto" role="note">
        <p class="rotulo">Antes de empezar</p>
        <p>Un repuesto de Talla sale de una tabla: una pieza plana, o varias capas planas una sobre otra. Sirve para un soporte, una escuadra, una tapa, un espaciador, una perilla, una manilla o una bandeja. Una pieza de forma libre en 3D no sale de una tabla.</p>
        <p class="aviso-ojo" data-sin-traducir>${esc(T("Talla no hace esto:") + " " + T(REGLA_REPUESTO))}</p>
        <p class="suave">Si le pides a tu IA una de esas piezas, no la diseña y te dice por qué. Lo que salga no es una pieza original: se usa bajo la responsabilidad de quien lo corta.</p>
      </div>`;
}
/** Lo que la persona anotó de un repuesto, limpio y dentro de sus topes: para qué es y cómo calza. */
function repuestoDe(n) {
  if (!n || n.tipo !== "repuesto") return null;
  const para = {};
  for (const k of Object.keys(PARA)) {
    const v = String((n.para || {})[k] || "").replace(/[<>{}\\`\u0000-\u001f\u007f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, PARA[k]);
    if (v) para[k] = v;
  }
  const ajuste = AJUSTE[n.ajuste] != null ? n.ajuste : "justo";
  const h = Number(String(n.holgura == null ? "" : n.holgura).replace(",", "."));
  const holgura = n.holgura !== "" && n.holgura != null && h >= HOLGURA[0] && h <= HOLGURA[1] ? Math.round(h * 100) / 100 : AJUSTE[ajuste];
  return { para, ajuste, holgura };
}
/** Lo mismo, como va en el pedido: textos cortos con patrón (app.json), nunca una ruta ni un argumento. */
export function repuestoParaPedir(n) {
  const x = repuestoDe(n);
  if (!x) return {};
  return { ajuste: x.ajuste, holgura: String(x.holgura), ...(Object.keys(x.para).length ? { para: JSON.stringify(x.para) } : {}) };
}
/** Los campos de un repuesto, en el último paso de la mesa. Son opcionales, y lo escrito es de la persona. */
export function camposRepuesto(n) {
  const x = repuestoDe(n), apagado = E.pensando ? " disabled" : "";
  const campo = (k) => `<label class="pz-campo"><span>${PARA_ES[k]}</span>
        <input type="text" data-para="${k}" maxlength="${PARA[k]}" data-sin-traducir autocomplete="off" value="${esc((n.para || {})[k] || "")}"${apagado}></label>`;
  return `<fieldset class="repuesto"><legend>Para qué es este repuesto</legend>
        <p class="suave">Es opcional. Sirve para que tu IA sepa con qué tiene que calzar. La marca se nombra solo como compatibilidad: la pieza no lleva su logo ni su nombre.</p>
        <div class="repuesto-datos">${Object.keys(PARA).map(campo).join("")}</div>
        <p class="rotulo" id="ajuste-titulo">Cómo tiene que calzar</p>
        <div class="pz-chips" role="group" aria-labelledby="ajuste-titulo">${Object.keys(AJUSTE).map((k) =>
        `<button type="button" class="pz-chip" data-ajuste="${k}" aria-pressed="${k === x.ajuste}"${apagado}>${AJUSTE_ES[k]}</button>`).join("")}</div>
        <p class="suave" data-sin-traducir>${esc(T(AJUSTE_DICE[x.ajuste]))}</p>
        <label class="pz-campo repuesto-holgura"><span>Holgura, en mm</span>
          <input type="number" id="holgura" min="${HOLGURA[0]}" max="${HOLGURA[1]}" step="0.05" inputmode="decimal" value="${esc(String(x.holgura))}"${apagado}></label>
        <p class="suave">Es lo que se deja de más en un agujero, o de menos en un eje, para que calce con la pieza original. Mídela con un pie de metro: Talla no la puede medir.</p>
      </fieldset>`;
}
/** Lo que la persona anotó de una réplica, limpio y dentro de sus topes; null si no es una réplica o le falta el nombre. */
function replicaDe(n) {
  const x = n && n.replica;
  if (!x || !x.si || n.tipo === "repuesto") return null;
  const de = limpioReplica(x.de, REPLICA.de), medidas = {};
  for (const k of REPLICA.medidas) {
    const v = Number(String((x.medidas || {})[k] == null ? "" : x.medidas[k]).replace(",", "."));
    if (String((x.medidas || {})[k] || "").trim() && v >= REPLICA.rango[0] && v <= REPLICA.rango[1]) medidas[k] = Math.round(v * 10) / 10;
  }
  return de ? { de, medidas } : null;
}
/** Lo mismo, como va en el pedido: el nombre, y las medidas como «alto=780;ancho=450» (el patrón de app.json). */
export function replicaParaPedir(n) {
  const x = replicaDe(n);
  if (!x) return {};
  const m = Object.entries(x.medidas).map(([k, v]) => `${k}=${v}`).join(";");
  return { replicaDe: x.de, ...(m ? { replicaMedidas: m } : {}) };
}
/** Mientras tu IA busca las medidas, no se diseña: el diseño saldría sin ellas. */
export function replicaFalta(n) {
  const x = n && n.replica;
  return x && x.si && x.busca && n.tipo !== "repuesto"
    ? T("Tu IA está buscando las medidas del original. Espera a que termine, o deja de esperar.") : "";
}
/**
 * Una réplica sin el nombre de lo que copia: se dice en su campo al apretar «Diséñalo», y no se diseña. No va en
 * mesaFalta: el nombre se escribe sin repintar, y el botón quedaría apagado con el nombre ya escrito.
 */
export function replicaSinNombre(n) {
  const x = n && n.replica;
  if (!x || !x.si || n.tipo === "repuesto" || replicaDe(n)) return false;
  x.fallo = { texto: "Escribe qué copias, con su nombre y su marca. O quita la marca «Es una réplica»." };
  pintar();
  const campo = document.getElementById("replica-de");
  if (campo) campo.focus();
  return true;
}
/** Las medidas que se anotan: las de la ficha de ese tipo de objeto, más las que ya tienen un valor. */
function medidasReplica(n) {
  const p = M.PERFILES[n.tipo], deLaFicha = Object.keys((p && p.medidas) || {}), m = (n.replica && n.replica.medidas) || {};
  const ks = REPLICA.medidas.filter((k) => deLaFicha.includes(k) || String(m[k] || "").trim());
  return ks.length ? ks : ["alto", "ancho", "fondo"];
}
/**
 * Una réplica, en el último paso de la mesa: algo que existe y que la persona quiere hacer a su manera. Lo que copia, las
 * medidas del original y, si la persona lo pide, la búsqueda de esas medidas en internet (`recetaInvestigar`). Es la única
 * vez que la IA usa una herramienta, y solo la de buscar. Lo que vuelve llena los campos vacíos, y la persona lo revisa
 * antes de diseñar. El nombre y las fuentes son texto de afuera: van con esc() y data-sin-traducir, y una fuente no es
 * un enlace.
 */
export function camposReplica(n) {
  const x = n.replica || {}, apagado = E.pensando || x.busca ? " disabled" : "";
  const si = `<label class="replica-si"><input type="checkbox" id="replica-si"${x.si ? " checked" : ""}${apagado}>
        <span>Es una réplica: quiero mi versión de algo que existe</span></label>`;
  if (!x.si) return `<section class="replica">${si}</section>`;
  const ia = (E.ias || []).find((y) => y.id === E.config.ia), noBusca = !!(ia && ia.busca === false), h = x.hallado;
  const medida = (k) => `<label class="pz-campo"><span data-sin-traducir>${esc(Tp("{medida}, en mm", { medida: T(MEDIDA_REPLICA[k]) }))}</span>
        <input type="number" data-replica-medida="${k}" min="${REPLICA.rango[0]}" max="${REPLICA.rango[1]}" step="0.5" inputmode="decimal"
          value="${esc(String((x.medidas || {})[k] || ""))}" data-sin-traducir${apagado}></label>`;
  const lleva = x.busca ? reloj(Math.round((Date.now() - x.busca.desde) / 1000)) : "";
  return `<section class="replica" aria-labelledby="replica-titulo">${si}
      <h3 class="rotulo" id="replica-titulo">Lo que copias</h3>
      <p class="suave">Haces tu versión de algo que existe. Si la publicas en la comunidad, va con el aviso «Basado en…» y lo que escribas aquí: el diseño original es de otra persona o de una marca. Tu IA no copia el nombre ni el logo en las piezas.</p>
      <label class="pz-campo"><span>Qué es: el nombre y la marca</span>
        <input type="text" id="replica-de" maxlength="${REPLICA.de}" autocomplete="off" data-sin-traducir value="${esc(x.de || "")}"${apagado}
          placeholder="${esc(T("Por ejemplo, la silla de comedor de la tienda X, modelo Y"))}"></label>
      <p class="rotulo">Las medidas del original</p>
      <div class="replica-medidas">${medidasReplica(n).map(medida).join("")}</div>
      <p class="suave">Tu diseño va a medir eso, con un 5% de diferencia como mucho. Lo que no anotes lo decide tu IA. Lo que no se puede cortar igual (una curva en 3D, un tapiz, un herraje), tu IA lo cambia por lo más parecido y te dice qué cambió.</p>
      ${noBusca ? `<p class="aviso-ojo" data-sin-traducir>${esc(Tp("{ia} no puede buscar en internet. Claude y ChatGPT (Codex) sí pueden.", { ia: ia.nombre }))} ${
      esc(T("Anota las medidas tú, o elige otra IA en Ajustes."))}</p>`
      : `<p class="suave">Tu IA puede buscar estas medidas en internet, en la ficha del fabricante o de una tienda. Busca con el nombre que escribiste, tu pedido y tus fotos, y nada más de tu computador. Solo sale a buscar si aprietas el botón.</p>`}
      ${x.busca ? `<p class="suave" id="replica-lleva" aria-live="polite" data-sin-traducir>${esc(Tp("Tu IA está buscando. Lleva {t}", { t: lleva }))}</p>
        <div class="pz-pie"><button type="button" class="pz-boton" id="replica-deja">Deja de esperar</button></div>`
      : noBusca ? "" : `<div class="pz-pie"><button type="button" class="pz-boton" id="replica-busca"${E.pensando || n.fotoLee ? " disabled" : ""}>Busca las medidas en internet</button></div>`}
      ${x.fallo ? `<p class="aviso-malo" role="alert" data-sin-traducir>${esc(Tp(x.fallo.texto, x.fallo.valores || {}))}</p>` : ""}
      ${h ? `<div class="replica-hallado" role="status">
        ${h.ejemplo ? `<p class="aviso-vista">Aquí no hay IA: estas medidas son de ejemplo. En la app, tu IA las busca en internet.</p>` : ""}
        ${h.producto ? `<p data-sin-traducir>${esc(Tp("Lo que encontró tu IA: {producto}.", { producto: h.producto }))}</p>` : ""}
        <p data-sin-traducir>${esc(h.encontradas.length
        ? Tp("Las medidas: {lista}. Quedaron en los campos que estaban vacíos. Revísalas antes de diseñar: una página puede estar equivocada.",
          { lista: h.encontradas.map(([k, v]) => `${baja(T(MEDIDA_REPLICA[k]))} ${mm(v)} mm`).join(", ") })
        : T("No encontró ninguna medida en una fuente. Anótalas tú: mide el original, o búscalas en la ficha del fabricante."))}</p>
        ${h.fuentes.length ? `<p class="rotulo">De dónde las sacó</p>
          <ul class="replica-fuentes">${h.fuentes.map((f) => `<li data-sin-traducir>${f.titulo ? `${esc(f.titulo)}<br>` : ""}<span class="url">${esc(f.url)}</span></li>`).join("")}</ul>` : ""}
      </div>` : ""}
    </section>`;
}
/**
 * «Busca las medidas en internet»: la IA de la persona busca las medidas del original (bin/receta.py → investigar). Va
 * lo que copia, su pedido, el tipo de objeto y sus fotos. Nada más, y solo con este botón.
 */
export let relojBusca = 0;
export function investigar() {
  const n = E.nuevo, x = n && n.replica;
  if (!x || !x.si || x.busca || E.pensando || n.fotoLee) return;
  const de = limpioReplica(x.de, REPLICA.de);
  if (de.length < 3) {
    x.fallo = { texto: "Escribe primero qué copias, con su nombre y su marca." };
    pintar();
    const campo = document.getElementById("replica-de");
    return campo && campo.focus();
  }
  const escrito = E.pedido.trim();
  x.busca = { desde: Date.now() };
  x.fallo = null;
  x.hallado = null;
  clearInterval(relojBusca);
  relojBusca = setInterval(marcarBusca, 1000);
  host.enviar("recetaInvestigar", { texto: (escrito ? `${de}\n\n${escrito}` : de).slice(0, PREGUNTAS.pedido), tipo: n.tipo,
    ...(n.fotos && n.fotos.length ? { fotos: n.fotos.map((f) => f.datos).join(",") } : {}) });
  pintar();
}
function marcarBusca() {
  const x = E.nuevo && E.nuevo.replica, el = document.getElementById("replica-lleva");
  if (!x || !x.busca) return clearInterval(relojBusca);
  if (el) el.textContent = Tp("Tu IA está buscando. Lleva {t}", { t: reloj(Math.round((Date.now() - x.busca.desde) / 1000)) });
}
/** El aviso de una réplica, con lo que copia (texto de la persona: va con esc() y data-sin-traducir). */
export const basadoEn = (r) => Tp(BASADO_EN, { de: String((r.replica && r.replica.de) || "") });
/** En la ficha de una réplica: de qué es, las medidas del original y qué cambió (lo cuenta la IA: texto de afuera). */
export function replicaFicha(r) {
  const x = r.replica, a = Array.isArray(r.adaptaciones) ? r.adaptaciones : [];
  const medidas = Object.entries(x.medidas || {}).filter(([k]) => MEDIDA_REPLICA[k])
    .map(([k, v]) => `${baja(T(MEDIDA_REPLICA[k]))} ${mm(v)} mm`).join(", ");
  return `<div class="replica-ficha">
      <p class="aviso-ojo" data-sin-traducir>${esc(basadoEn(r))}</p>
      ${medidas ? `<p class="suave" data-sin-traducir>${esc(Tp("Las medidas del original: {lista}.", { lista: medidas }))}</p>` : ""}
      ${a.length ? `<h3>Qué cambió del original</h3>
        <ul class="adaptaciones">${a.map((y) => `<li data-sin-traducir><p>${esc(Tp("En el original: {a}", { a: y.original }))}</p>
          <p>${esc(Tp("Aquí: {a}", { a: y.queda }))}</p><p class="suave">${esc(y.porque)}</p></li>`).join("")}</ul>` : ""}
    </div>`;
}
