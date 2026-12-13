// Talla, la interfaz: la mesa de diseño: las fotos de referencia y el calco de un dibujo.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { comoJpeg, cuenta, E, enKB, esc, FOTO_ENTRA, FOTO_GRANDE, FOTO_TIPOS, FOTOS_MAX, leerImagen, pintar, T, Tp } from "./indice.js";

/**
 * Las fotos de referencia, en el último paso de la mesa: algo que a la persona le gusta, para que su IA se acerque a esa
 * forma. Son opcionales, hasta FOTOS_MAX (el mismo de bin/receta.py): el mismo objeto desde otros lados, o un detalle.
 * Talla vuelve a dibujar cada una (sin lo que la cámara guarda adentro) y bin/receta.py las limpia otra vez. Van a la IA
 * solo en la idea y en las formas (FOTO_ETAPAS), y no se guardan en el proyecto. Si la IA elegida no puede mirar fotos
 * (la pieza «ia» lo dice en «ve»), se dice antes de pedir, con la misma frase de la pieza.
 */
export function fotoReferencia(n) {
  const ia = (E.ias || []).find((x) => x.id === E.config.ia), noVe = !!(ia && ia.ve === false), fotos = n.fotos || [];
  const ocupado = n.fotoLee || E.pensando, lleno = fotos.length >= FOTOS_MAX;
  const pesan = fotos.reduce((s, f) => s + f.pesa, 0);
  const elegir = n.fotoLee ? "Leyendo las fotos…" : fotos.length ? "Suma otra foto" : "Elige una o más fotos";
  return `<section class="foto-referencia" aria-labelledby="foto-ref-titulo">
      <h3 class="rotulo" id="foto-ref-titulo">Fotos de referencia. Son opcionales.</h3>
      <p class="suave" data-sin-traducir>${esc(Tp("Si tienes fotos de algo que te gusta, súmalas: tu IA las mira para acercarse a esa forma. Sirve el mismo objeto desde otros lados, o un detalle. Hasta {n} fotos. Las medidas, el material y la unión siguen siendo los que elegiste, y Talla revisa el diseño igual que siempre.", { n: FOTOS_MAX }))}</p>
      ${noVe ? `<p class="aviso-ojo" data-sin-traducir>${esc(Tp("{ia} no puede mirar fotos. Claude y ChatGPT (Codex) sí pueden.", { ia: ia.nombre }))} ${
      esc(T("Para usar una foto, elige otra IA en Ajustes."))}</p>` : ""}
      ${fotos.length ? `<ul class="fotos-vista">${fotos.map((f, i) => `<li><figure class="foto-vista" data-sin-traducir>
          <img alt="${esc(Tp("Foto de referencia {n}", { n: i + 1 }))}" src="data:image/jpeg;base64,${esc(f.datos)}">
          <figcaption>${esc(`${f.ancho} × ${f.alto} px, ${enKB(f.pesa)} KB`)}</figcaption></figure>
          <button type="button" class="pz-boton pz-plano" data-foto-quita="${i}" data-sin-traducir aria-label="${esc(Tp("Quita la foto {n}", { n: i + 1 }))}"${
          ocupado ? " disabled" : ""}>${esc(T("Quita"))}</button></li>`).join("")}</ul>
        <p class="suave" data-sin-traducir>${esc(Tp("Van así a tu IA: {n} de {max} fotos, {kb} KB en total, sin dónde ni cuándo se tomaron ni con qué teléfono. No se guardan en el proyecto.",
        { n: fotos.length, max: FOTOS_MAX, kb: enKB(pesan) }))}</p>` : ""}
      ${lleno ? "" : `<div class="pz-pie foto-botones">
        <label class="pz-boton foto-elegir"><input type="file" id="foto-referencia" multiple accept="${FOTO_TIPOS.join(",")}"${
        ocupado || (noVe && !fotos.length) ? " disabled" : ""}><span>${elegir}</span></label>
      </div>`}
      ${n.fotoFallo ? `<p class="aviso-malo" role="alert" data-sin-traducir>${esc(Tp(n.fotoFallo.texto, n.fotoFallo.valores || {}))}</p>` : ""}
    </section>`;
}
/**
 * La persona eligió fotos de referencia: se lee cada una, se achica y se vuelve a dibujar. Todavía no salen a ningún lado.
 * Entran hasta completar FOTOS_MAX. De lo que no entra se dice lo primero que falló, y las que sirven quedan igual.
 */
export async function elegirFotosReferencia(archivos) {
  const n = E.nuevo;
  if (!n || !archivos.length || n.fotoLee || E.pensando) return;
  n.fotos = n.fotos || [];
  n.fotoFallo = null;
  const caben = FOTOS_MAX - n.fotos.length;
  const falla = (texto, valores) => { if (!n.fotoFallo) n.fotoFallo = { texto, valores }; };
  if (archivos.length > caben) falla("Van hasta {n} fotos: sumé las primeras que caben.", { n: FOTOS_MAX });
  n.fotoLee = true;
  pintar();
  const nuevas = [];
  for (const archivo of archivos.slice(0, Math.max(caben, 0))) {
    if (!FOTO_TIPOS.includes(archivo.type)) { falla("Esa no es una foto que pueda leer. Usa una en JPG, PNG o WebP."); continue; }
    if (archivo.size > FOTO_ENTRA) { falla("Esa foto pesa demasiado. Usa una de menos de 40 MB."); continue; }
    let foto = null;
    try {
      const im = await leerImagen(archivo);
      foto = comoJpeg(im, FOTO_GRANDE);
      if (im.close) im.close();
    } catch {
      foto = null;
    }
    if (!foto) falla("No pude usar esa foto. Prueba con otra, en JPG o PNG, que no sea muy alargada.");
    else if ([...n.fotos, ...nuevas].some((f) => f.datos === foto.datos)) falla("Esa foto ya estaba.");
    else nuevas.push(foto);
  }
  if (E.nuevo !== n) return;               // la mesa se cerró mientras se leía
  n.fotoLee = false;
  n.fotos = [...n.fotos, ...nuevas].slice(0, FOTOS_MAX);
  pintar();
}

//: El calco: un dibujo exacto (un logo, una silueta) que Talla calca de una imagen (ui/motor/calco.js). La IA no lo dibuja
//: ni lo ve: le llegan su proporción y si va grabado o calado, y dice en qué pieza va, dónde y de qué tamaño. El dibujo
//: lo pone la app en cada receta que llega (TallaAdornos.ponerCalco, en arreglarLlegada).
const CALCO_LADO_MIN = 16;                 // una imagen más chica que esto, en puntos, no trae nada que calcar
const CALCO_DETALLES = [[1, "Poco"], [3, "Medio"], [5, "Mucho"]];
//: El dibujo que se calcó para cada diseño que llegó: {contornos, modo, exige}. Con `exige`, el diseño se pidió con ese
//: dibujo y tiene que llevarlo en alguna pieza (revisarDisenio).
export const calcoDe = new WeakMap();
/** ¿Hay un dibujo calcado listo en la mesa? */
export const calcoListo = (n) => !!(n && n.calco && n.calco.calco && n.calco.calco.contornos.length);
/**
 * Una receta como texto, para un pedido a la IA: sin el dibujo de sus calcos. El dibujo no sale de la interfaz hacia la IA
 * (bin/receta.py lo quita otra vez si llega). Para guardar, o para escribir el código, la receta va entera.
 */
export const paraIA = (receta) => JSON.stringify(TallaAdornos.sinDibujo(receta));
/** Lo que se le dice al pedido del calco de la mesa: su proporción y cómo va. El dibujo no viaja. */
export function calcoParaPedir(n) {
  if (!calcoListo(n)) return {};
  const c = n.calco.calco, lado = (x) => Math.max(1, Math.round(x));
  return { calco: `${lado(c.ancho)}x${lado(c.alto)}:${n.calco.modo}` };
}
/** Calca de nuevo la imagen de la mesa con lo que hay marcado. Un dibujo con partes cerradas por dentro no se cala. */
function recalcar(k) {
  k.calco = TallaCalco.calcar(k.imagen, { detalle: k.detalle, ...(k.invertir ? { invertir: true } : {}),
    ...(k.umbral !== null ? { umbral: k.umbral } : {}) });
  if (k.calco.islas) k.modo = "grabado";
}
/**
 * El calco, en el último paso de la mesa, debajo de las fotos de referencia. Es opcional. Se ve la imagen y, al lado, lo
 * que Talla calcó, como va a quedar: con líneas si se graba y lleno si se cala.
 */
export function calcoBloque(n) {
  const k = n.calco, ocupado = !!(n.calcoLee || E.pensando), c = k && k.calco, hay = calcoListo(n);
  const apagado = ocupado ? " disabled" : "";
  const borde = hay ? Math.max(c.ancho, c.alto) * 0.03 : 0;
  const vista = !k ? "" : `<div class="calco-vista">
        <figure class="foto-vista"><img class="calco-imagen" alt="La imagen que elegiste" src="${esc(k.vista)}">
          <figcaption>La imagen que elegiste</figcaption></figure>
        <figure class="foto-vista">${hay
        ? `<svg class="calco-trazo ${k.modo === "calado" ? "calado" : "grabado"}" role="img" aria-label="${esc(T("Lo que Talla calcó"))}"
              viewBox="${-borde} ${-borde} ${c.ancho + 2 * borde} ${c.alto + 2 * borde}"><path fill-rule="evenodd" d="${esc(TallaCalco.trazo(c))}"/></svg>`
        : `<div class="calco-trazo vacio"></div>`}
          <figcaption data-sin-traducir>${esc(hay
          ? cuenta(c.contornos.length, "Lo que Talla calcó: 1 forma.", "Lo que Talla calcó: {n} formas.")
          : T("Talla no encontró un dibujo en esa imagen. Prueba con una de fondo liso o transparente."))}</figcaption></figure>
      </div>`;
  const ajustes = !k ? "" : `<div class="calco-ajustes">
        ${hay ? `<fieldset class="calco-modo"><legend>Cómo va en la pieza</legend>
          <label><input type="radio" name="calco-modo" value="grabado"${k.modo === "grabado" ? " checked" : ""}${apagado}>
            <span>Grabado: la fresa marca las líneas en la superficie.</span></label>
          <label><input type="radio" name="calco-modo" value="calado"${k.modo === "calado" ? " checked" : ""}${ocupado || c.islas ? " disabled" : ""}>
            <span>Calado: la fresa atraviesa la pieza.</span></label>
          ${c.islas ? `<p class="suave">Este dibujo tiene partes cerradas por dentro, como el centro de una «O». Caladas, se caen. Por eso va grabado.</p>` : ""}
        </fieldset>` : ""}
        <label class="pz-campo"><span>Detalle del calco</span><select id="calco-detalle"${apagado}>${CALCO_DETALLES.map(([v, nombre]) =>
        `<option value="${v}"${k.detalle === v ? " selected" : ""}>${nombre}</option>`).join("")}</select></label>
        ${c && c.porAlfa ? "" : `<label class="pz-campo"><span>Dónde termina el dibujo y empieza el fondo</span>
          <input type="range" id="calco-umbral" min="1" max="254" step="1" value="${c ? c.umbral : 128}"${apagado}></label>`}
        <label class="replica-si"><input type="checkbox" id="calco-invertir"${k.invertir ? " checked" : ""}${apagado}>
          <span>Talla calcó el fondo en vez del dibujo: calca lo otro.</span></label>
      </div>`;
  return `<section class="calco" aria-labelledby="calco-titulo">
      <h3 class="rotulo" id="calco-titulo">Un dibujo exacto: un logo, una silueta. Es opcional.</h3>
      <p class="suave">Si tu proyecto lleva un logo o un dibujo, Talla lo calca línea por línea desde una imagen. Tu IA no lo dibuja a ojo: solo decide en qué pieza va y de qué tamaño. Sirve una imagen de fondo liso o transparente.</p>
      ${vista}${ajustes}
      ${hay ? `<p class="suave">El dibujo queda dentro del proyecto y no sale de tu computador: a tu IA le llegan solo su proporción y cómo va. Si después publicas el proyecto, el dibujo se publica con él.</p>` : ""}
      <div class="pz-pie foto-botones">
        <label class="pz-boton foto-elegir"><input type="file" id="calco-imagen" accept="${FOTO_TIPOS.join(",")}"${apagado}><span>${
        n.calcoLee ? "Calcando…" : k ? "Elige otra imagen" : "Elige la imagen del dibujo"}</span></label>
        ${k ? `<button type="button" class="pz-boton pz-plano" id="calco-quita"${apagado}>Quita el dibujo</button>` : ""}
      </div>
      ${n.calcoFallo ? `<p class="aviso-malo" role="alert" data-sin-traducir>${esc(T(n.calcoFallo))}</p>` : ""}
    </section>`;
}
/**
 * La persona eligió la imagen de su dibujo. Se lee, se achica a TallaCalco.LIENZO y se calca aquí mismo. La imagen se
 * guarda con su transparencia: un logo blanco sobre fondo transparente se calca por lo que no es transparente. No sale
 * a ningún lado.
 */
export async function elegirCalco(archivo) {
  const n = E.nuevo;
  if (!n || !archivo || n.calcoLee || E.pensando) return;
  n.calcoFallo = "";
  if (!FOTO_TIPOS.includes(archivo.type)) { n.calcoFallo = "Esa no es una imagen que pueda leer. Usa una en JPG, PNG o WebP."; return pintar(); }
  if (archivo.size > FOTO_ENTRA) { n.calcoFallo = "Esa imagen pesa demasiado. Usa una de menos de 40 MB."; return pintar(); }
  n.calcoLee = true;
  pintar();
  let k = null;
  try {
    const im = await leerImagen(archivo);
    const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
    if (w >= CALCO_LADO_MIN && h >= CALCO_LADO_MIN) {
      const u = Math.min(1, TallaCalco.LIENZO / Math.max(w, h));
      const a = Math.max(2, Math.round(w * u)), b = Math.max(2, Math.round(h * u));
      const tela = document.createElement("canvas");
      tela.width = a;
      tela.height = b;
      const ctx = tela.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.clearRect(0, 0, a, b);
        ctx.drawImage(im, 0, 0, a, b);
        k = { imagen: { ancho: a, alto: b, datos: ctx.getImageData(0, 0, a, b).data }, vista: tela.toDataURL("image/png"),
          modo: "grabado", detalle: TallaCalco.DETALLE[2], invertir: false, umbral: null, calco: null };
        recalcar(k);
      }
    }
    if (im.close) im.close();
  } catch {
    k = null;
  }
  if (E.nuevo !== n) return;               // la mesa se cerró mientras se leía
  n.calcoLee = false;
  if (k) n.calco = k;
  else n.calcoFallo = "No pude usar esa imagen. Prueba con otra, en JPG o PNG.";
  pintar();
}
/** Un ajuste del calco cambió: se calca de nuevo y el foco vuelve al control que se tocó. */
export function ajustarCalco(id, cambio) {
  const n = E.nuevo, k = n && n.calco;
  if (!k || n.calcoLee || E.pensando) return;
  cambio(k);
  recalcar(k);
  pintar();
  const el = id === "calco-modo" ? document.querySelector(`[name="calco-modo"][value="${k.modo}"]`) : document.getElementById(id);
  if (el) el.focus();
}
