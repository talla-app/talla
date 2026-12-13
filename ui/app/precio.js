// Talla, la interfaz: el presupuesto: cuánto cobrar, y la hoja para el cliente.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { alta, baja, cuenta, E, esc, ESTILO, fraseMotor, host, i18n, MATERIAL, materialEnFrase, mirando, pintar,
  planDe, suyo, T, Tp, UNION, UNO } from "./indice.js";

//
// La cuenta la saca ui/motor/presupuesto.js con el material y el tiempo del plan de corte y con los valores del taller.
// El PDF lo escribe la app (bin/presupuesto.py), que vuelve a sumar antes de escribir nada. Las tarifas quedan en la
// config de este computador. Lo de cada proyecto (cliente, minutos, otros) vive solo mientras la app está abierta, y en el PDF.
export const cobros = new Map();
//: Lo más que pesa lo que se manda a guardar. Si el dibujo de un proyecto enorme no cabe, el PDF sale con un dibujo menos.
const COBRO_MAX = 3800000;
export const tarifas = () => E.tarifas || (E.tarifas = TallaPresupuesto.leer(E.config.presupuesto || ""));
const plata = (n) => TallaPresupuesto.plata(n, tarifas().moneda, i18n.idioma);
function duraTexto(min) {
  const d = TallaPresupuesto.duracion(min);
  return d.horas && d.minutos ? Tp("{h} h {m} min", { h: d.horas, m: d.minutos }) : d.horas ? Tp("{h} h", { h: d.horas }) : Tp("{n} min", { n: d.minutos });
}
function cobroEstado(r) {
  let e = cobros.get(r.id);
  if (!e) {
    // `planchas` y `minMaquina` en null siguen lo que calcula Talla; con algo escrito, vale lo escrito.
    e = { planchas: null, minMaquina: null, minMano: "", otros: "", otrosTexto: "", cliente: "", guardando: false, guardado: null, fallo: "", vista: false };
    cobros.set(r.id, e);
  }
  const plan = planDe(r).plan;
  e.tiempo = TallaPresupuesto.tiempo(plan);
  e.sugiere = { planchas: TallaPresupuesto.planchas(plan), minMaquina: e.tiempo.sugerido, materiales: TallaPresupuesto.porMaterial(plan) };
  e.planchasDe = e.planchasDe || {};
  return e;
}
/**
 * Con varios materiales, una línea por material: las planchas del plan de corte (o las que escribió la persona) y el
 * valor de cada una, que se recuerda por material y grueso. Con uno solo, null: va la línea de siempre.
 */
function cobroMateriales(r, e, tf) {
  if (!TallaGeo.variosMateriales(r)) return null;
  const P = TallaPresupuesto;
  return TallaGeo.materiales(r).slice(0, P.MATERIALES).map((m) => {
    const clave = P.clavePlancha(m.tipo, m.grueso), s = e.sugiere.materiales.find((x) => P.clavePlancha(x.tipo, x.grueso) === clave);
    const sugiere = s ? s.planchas : 0;
    return { tipo: m.tipo, grueso: m.grueso, clave, sugiere, planchas: e.planchasDe[clave] == null ? sugiere : e.planchasDe[clave],
      valorPlancha: tf.planchas[clave] || 0 };
  });
}
function cobroCuenta(r) {
  const e = cobroEstado(r), tf = tarifas(), ms = cobroMateriales(r, e, tf);
  return TallaPresupuesto.calcular({ ...(ms ? { materiales: ms } : {}),
    planchas: e.planchas == null ? e.sugiere.planchas : e.planchas,
    valorPlancha: tf.planchas[TallaPresupuesto.clavePlancha(r.material.tipo, r.material.grueso)] || 0,
    minMaquina: e.minMaquina == null ? e.sugiere.minMaquina : e.minMaquina, horaMaquina: tf.horaMaquina,
    minMano: e.minMano, horaMano: tf.horaMano, otros: e.otros });
}
/** Lo que el proyecto lleva y no es plancha: herrajes, barras, pegamento. Para no olvidarlo al cobrar, y para el PDF. */
const cobroLleva = (r) => TallaLista.de(r).compra.filter((x) => x.cuanto > 0 && x.unidad !== "plancha").map((x) => `${x.cuanto} × ${baja(fraseMotor(x.que))}`);
/** Lo que se dice bajo el botón: dónde quedó el PDF, por qué no se pudo o qué falta. */
function cobroDice(r) {
  const e = cobroEstado(r);
  if (E.propuesta) return `<p class="suave">Guarda primero el proyecto. El presupuesto se hace de un proyecto guardado.</p>`;
  if (e.guardado) {
    const barra = e.guardado.carpeta.includes("\\") ? "\\" : "/";
    return `<div class="corte-listo"><p class="aviso-bueno">El presupuesto quedó guardado en PDF en tu computador.</p>
        <p class="corte-ruta"><code data-sin-traducir>${esc(e.guardado.carpeta + barra + e.guardado.archivo)}</code></p>
        <div class="fila-botones"><button type="button" class="pz-boton pz-principal" id="cobro-abrir">Abre el PDF</button>
          <button type="button" class="pz-boton" id="cobro-carpeta">Abre la carpeta</button></div></div>`;
  }
  if (e.vista) return `<p class="aviso-bueno">Esta es la vista previa en el navegador y aquí no se guardan archivos. En la app instalada, el presupuesto queda en PDF en la carpeta del proyecto, listo para mandarlo.</p>`;
  if (e.fallo) return `<div class="corte-malos"><p data-sin-traducir>${esc(T(e.fallo))}</p></div>`;
  return cobroCuenta(r).total ? "" : `<p class="suave">Anota al menos un valor para sacar la cuenta.</p>`;
}
export function cobro() {
  const r = mirando();
  if (!r) return "";
  const P = TallaPresupuesto, e = cobroEstado(r), tf = tarifas(), m = r.material, cu = cobroCuenta(r), ms = cobroMateriales(r, e, tf);
  const monto = (k, de) => {
    const l = cu.lineas.find((x) => x.clave === k && (!de || (x.tipo === de.tipo && x.grueso === de.grueso)));
    return esc(l ? plata(l.monto) : "—");
  };
  const campo = (id, rotulo, valor, modo, max) => `<label class="pz-campo"><span>${rotulo}</span><input id="cobro-${id}" type="text"
      inputmode="${modo || "decimal"}" autocomplete="off" maxlength="${max || 14}" value="${esc(String(valor ?? ""))}" data-sin-traducir></label>`;
  const numero = (n) => (n ? String(n) : "");
  const linea = (clave, titulo, dice, campos, de, i) => `<div class="cobro-linea">
        <div class="cobro-cabeza"><strong>${titulo}</strong><output class="cobro-monto" id="cobro-monto-${clave}${de ? "-" + i : ""}" data-sin-traducir>${monto(clave, de)}</output></div>
        <p class="cobro-dice" data-sin-traducir>${esc(dice)}</p>
        <div class="cobro-campos">${campos}</div></div>`;
  const deMaterial = `${T(MATERIAL[m.tipo] || m.tipo)} ${Tp("de {n} mm", { n: m.grueso })}. `
    + (e.sugiere.planchas ? cuenta(e.sugiere.planchas, "El plan de corte ocupa 1 plancha.", "El plan de corte ocupa {n} planchas.")
      : T("Talla todavía no puede acomodar las piezas de este proyecto. Anota tú las planchas."));
  const t = e.tiempo, noPasa = planDe(r).plan.problemas.some((p) => p.gravedad === "bloquea" && p.clave !== "superficie");
  const deMaquina = (!t.programas ? T("Talla todavía no puede calcular el corte de este proyecto. Anota tú los minutos.")
    : t.programas === 1 ? Tp("Talla calcula {t} de corte en 1 programa y suma {p} min para sujetar el paño, poner la fresa y el cero.", { t: duraTexto(t.corte), p: P.PREPARA })
      : Tp("Talla calcula {t} de corte en {n} programas y suma {p} min por programa para sujetar el paño, poner la fresa y el cero.", { t: duraTexto(t.corte), n: t.programas, p: P.PREPARA }))
    + (t.programas && noPasa ? " " + T("Este proyecto todavía no se puede pasar a código: ese tiempo puede cambiar.") : "");
  const lleva = cobroLleva(r);
  const deOtros = lleva.length ? Tp("Herrajes, pintura, despacho. Este proyecto lleva: {cosas}.", { cosas: lleva.join("; ") }) : T("Herrajes, pintura, despacho o lo que falte.");
  return `<div class="ficha cobro">
      <p class="rotulo">Presupuesto</p>
      <h2>Cuánto cobrar por esto</h2>
      <p class="suave">Talla pone el material y el tiempo de máquina. Los valores los pones tú y quedan guardados en este computador.</p>
      <h3>1 · La cuenta</h3>
      ${ms ? ms.map((x, i) => linea("material", `<span data-sin-traducir>${esc(Tp("Material: {material}", { material: materialEnFrase(x.tipo, x.grueso) }))}</span>`,
        x.sugiere ? cuenta(x.sugiere, "El plan de corte ocupa 1 plancha.", "El plan de corte ocupa {n} planchas.")
          : T("Talla todavía no puede acomodar las piezas de este proyecto. Anota tú las planchas."),
        campo("planchas-" + i, "Planchas", e.planchasDe[x.clave] == null ? numero(x.sugiere) : e.planchasDe[x.clave])
        + campo("valorPlancha-" + i, "Valor de cada una", numero(x.valorPlancha)), x, i)).join("")
      : linea("material", "Material", deMaterial, campo("planchas", "Planchas", e.planchas == null ? numero(e.sugiere.planchas) : e.planchas)
      + campo("valorPlancha", "Valor de cada una", numero(tf.planchas[P.clavePlancha(m.tipo, m.grueso)])))}
      ${linea("maquina", "Máquina", deMaquina, campo("minMaquina", "Minutos", e.minMaquina == null ? numero(e.sugiere.minMaquina) : e.minMaquina, "numeric")
      + campo("horaMaquina", "Valor por hora", numero(tf.horaMaquina)))}
      ${linea("mano", "Trabajo a mano", T("Armar, lijar y terminar. Talla no lo calcula: anota lo que demoras."), campo("minMano", "Minutos", e.minMano, "numeric")
      + campo("horaMano", "Valor por hora", numero(tf.horaMano)))}
      ${linea("otros", "Otros", deOtros, campo("otrosTexto", "Qué es", e.otrosTexto, "text", P.LARGOS.otros) + campo("otros", "Monto", e.otros))}
      <div class="cobro-total"><span>Total</span><output id="cobro-total" data-sin-traducir>${esc(plata(cu.total))}</output></div>
      <p class="aviso-malo">El tiempo de máquina es un cálculo de Talla, no una medición: nadie ha cortado todavía este proyecto. Deja un margen hasta que lo cortes una vez.</p>
      <h3>2 · La hoja para tu cliente</h3>
      <div class="medidas dos">${campo("cliente", "Para quién (opcional)", e.cliente, "text", P.LARGOS.cliente)
      + campo("taller", "Tu taller (opcional)", tf.taller, "text", P.LARGOS.taller)
      + campo("validez", "Vale por (días)", String(tf.validez), "numeric", 3) + campo("moneda", "Signo de la moneda", tf.moneda, "text", P.LARGOS.moneda)}</div>
      <label class="pz-campo"><span>Nota al pie (opcional)</span><textarea id="cobro-nota" maxlength="${P.LARGOS.nota}" rows="2" data-sin-traducir>${esc(tf.nota)}</textarea></label>
      <label class="cobro-marca"><input type="checkbox" id="cobro-detalle"${tf.detalle ? " checked" : ""}>
        <span>Muestra la cuenta línea por línea. Sin esto, tu cliente ve solo el total.</span></label>
      <p class="suave">El PDF lleva el dibujo del proyecto armado y abierto, sus medidas, el material, las piezas y el total. El nombre de tu cliente no se guarda: va solo al PDF.</p>
      <div class="corte-guardar">
        <button type="button" class="pz-boton pz-principal" id="cobro-guardar"${!cu.total || E.propuesta || e.guardando ? " disabled" : ""}>${
        e.guardando ? "Armando el PDF…" : "Guarda el presupuesto en PDF"}</button>
        <div id="cobro-dice">${cobroDice(r)}</div>
      </div>
    </div>`;
}
/** La cuenta al día (cada monto, el total, el botón y lo que se dice debajo), sin repintar: al teclear se perdería el foco. */
function cobroMarca() {
  const r = mirando();
  if (!r || E.vista !== "precio") return;
  const cu = cobroCuenta(r), e = cobroEstado(r);
  for (const k of ["material", "maquina", "mano", "otros"]) {
    const el = document.getElementById("cobro-monto-" + k), l = cu.lineas.find((x) => x.clave === k);
    if (el) el.textContent = l ? plata(l.monto) : "—";
  }
  (cobroMateriales(r, e, tarifas()) || []).forEach((x, i) => {
    const el = document.getElementById("cobro-monto-material-" + i);
    const l = cu.lineas.find((y) => y.clave === "material" && y.tipo === x.tipo && y.grueso === x.grueso);
    if (el) el.textContent = l ? plata(l.monto) : "—";
  });
  const total = document.getElementById("cobro-total"), boton = document.getElementById("cobro-guardar"), dice = document.getElementById("cobro-dice");
  if (total) total.textContent = plata(cu.total);
  if (boton) boton.disabled = !cu.total || !!E.propuesta || e.guardando;
  if (dice) { dice.innerHTML = cobroDice(r); i18n.traducirDOM(dice); }
}
/** Algo se escribió en un casillero del presupuesto. `alSoltar`: ya salió del casillero, y ahí se guardan las tarifas. */
export function cobroEscribe(el, alSoltar) {
  const r = mirando();
  if (!r || E.vista !== "precio") return;
  const P = TallaPresupuesto, e = cobroEstado(r), tf = tarifas(), k = el.id.slice(6), v = el.value;
  // Con varios materiales, «planchas-1» y «valorPlancha-1» son los del segundo material.
  const mi = /^(planchas|valorPlancha)-(\d+)$/.exec(k), mx = mi ? (cobroMateriales(r, e, tf) || [])[Number(mi[2])] : null;
  if (mi && !mx) return;
  let esTarifa = true, vacio = false;
  if (mi && mi[1] === "planchas") { e.planchasDe[mx.clave] = v.trim() === "" ? null : v; esTarifa = false; vacio = v.trim() === ""; }
  else if (mi) {
    const n = P.numero(v);
    delete tf.planchas[mx.clave];        // se vuelve a poner al final: se recuerdan los últimos que se usaron
    if (n) tf.planchas[mx.clave] = n;
  } else if (k === "planchas" || k === "minMaquina") { e[k] = v.trim() === "" ? null : v; esTarifa = false; }
  else if (k === "minMano" || k === "otros" || k === "otrosTexto" || k === "cliente") { e[k] = v; esTarifa = false; }
  else if (k === "valorPlancha") {
    const clave = P.clavePlancha(r.material.tipo, r.material.grueso), n = P.numero(v);
    delete tf.planchas[clave];            // se vuelve a poner al final: se recuerdan los últimos que se usaron
    if (n) tf.planchas[clave] = n;
  } else if (k === "horaMaquina" || k === "horaMano") tf[k] = P.numero(v);
  else if (k === "taller" || k === "nota") tf[k] = v.slice(0, P.LARGOS[k]);
  else if (k === "moneda") tf.moneda = v.trim().slice(0, P.LARGOS.moneda);
  else if (k === "validez") tf.validez = Math.min(P.DIAS, Math.round(P.numero(v, P.DIAS)));
  else if (k === "detalle") tf.detalle = !!el.checked;
  else return;
  // Lo guardado ya no es lo que está en pantalla: se deja de anunciar.
  if (e.guardado || e.fallo || e.vista) Object.assign(e, { guardado: null, fallo: "", vista: false });
  cobroMarca();
  if (!alSoltar) return;
  if (esTarifa) {
    E.tarifas = P.leer(P.escribir(tf));       // limpias, como van a quedar guardadas
    E.config.presupuesto = P.escribir(E.tarifas);
    host.enviar("config", { presupuesto: E.config.presupuesto });
  }
  // Un casillero que quedó vacío vuelve a lo que calcula Talla, y la moneda vacía a su signo de siempre.
  if ((!esTarifa && (mi ? vacio : e[k] == null)) || (k === "moneda" && !v.trim())) pintar();
}
/** Lo que va al PDF, ya en palabras y en el idioma de la interfaz. La app lo revisa todo de nuevo antes de escribir. */
function cobroDatos(r) {
  const P = TallaPresupuesto, e = cobroEstado(r), tf = tarifas(), m = r.material, cu = cobroCuenta(r);
  const cuerpos = TallaCuerpos.de(r);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const c of cuerpos) {
    const k = TallaCuerpos.caja(c);
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], k.min[i]); max[i] = Math.max(max[i], k.max[i]); }
  }
  const material = TallaGeo.materiales(r).map((x, i) => (i ? materialEnFrase(x.tipo, x.grueso)
    : `${T(MATERIAL[x.tipo] || x.tipo)} ${Tp("de {n} mm", { n: x.grueso })}`)).join(", ");
  const dice = {
    // «MDF» sigue en mayúsculas y «Terciado» baja: se mira el nombre del material, no la frase entera. Con varios
    // materiales, cada línea dice el suyo.
    material: (l) => Tp("Material: {material}", { material: l && l.tipo ? materialEnFrase(l.tipo, l.grueso)
      : `${baja(T(MATERIAL[m.tipo] || m.tipo))} ${Tp("de {n} mm", { n: m.grueso })}` }),
    maquina: (l) => Tp("Corte en la CNC: {tiempo}", { tiempo: duraTexto(l.cantidad) }),
    mano: (l) => Tp("Trabajo a mano: {tiempo}", { tiempo: duraTexto(l.cantidad) }),
    otros: () => P.texto(e.otrosTexto, P.LARGOS.otros) || T("Otros"),
  };
  const datos = {
    nombre: suyo(r.nombre) || r.id, cliente: P.texto(e.cliente, P.LARGOS.cliente), taller: tf.taller, nota: tf.nota, moneda: tf.moneda,
    validez: tf.validez, detalle: tf.detalle,
    hechos: [
      [T("Qué es"), T(UNO[r.categoria] || r.categoria)],
      ...(max.every(Number.isFinite) ? [[T("Medidas"), Tp("{a} × {b} × {c} mm de ancho, fondo y alto",
        { a: Math.round(max[0] - min[0]), b: Math.round(max[1] - min[1]), c: Math.round(max[2] - min[2]) })]] : []),
      [T("Material"), material], [T("Unión"), T(UNION[r.union] || r.union)],
      [T("Piezas"), cuenta(r.piezas.reduce((a, p) => a + p.cantidad, 0), "1 pieza", "{n} piezas")],
      ...(r.estilo ? [[T("Estilo"), T(ESTILO[r.estilo] || r.estilo)]] : []),
    ],
    lineas: cu.lineas.map((l) => ({ texto: dice[l.clave](l), monto: l.monto })), total: cu.total,
    piezas: r.piezas.map((p) => {
      const k = TallaGeo.caja(TallaGeo.leerContorno(p.contorno));
      // El id de la pieza es lo único que la receta trae de nombre: «lateral-izquierdo» se lee «Lateral izquierdo».
      return { nombre: alta(String(p.id).replace(/-/g, " ")), cantidad: p.cantidad, ancho: Math.round(k.ancho * 10) / 10, alto: Math.round(k.alto * 10) / 10, grueso: m.grueso };
    }),
    lleva: cobroLleva(r),
  };
  const figuras = [TallaDibujo.figura(cuerpos, {}), TallaDibujo.figura(cuerpos, { abre: 1 })].filter(Boolean);
  let texto = JSON.stringify({ ...datos, figuras });
  while (texto.length > COBRO_MAX && figuras.length) { figuras.pop(); texto = JSON.stringify({ ...datos, figuras }); }
  return texto;
}
/** Un clic en la pestaña del presupuesto. true si era de ella. */
export function cobroClic(b) {
  const r = mirando();
  if (!r || E.vista !== "precio") return false;
  if (b.id === "cobro-abrir" || b.id === "cobro-carpeta") {
    host.enviar("carpetaAbrir", { id: r.id, que: b.id === "cobro-abrir" ? "presupuesto" : "carpeta" });
    return true;
  }
  if (b.id !== "cobro-guardar") return false;
  const e = cobroEstado(r);
  if (e.guardando || E.propuesta || !cobroCuenta(r).total) return true;
  Object.assign(e, { guardando: true, guardado: null, fallo: "", vista: false });
  E.cobroDe = r.id;
  pintar();
  host.enviar("presupuestoGuardar", { id: r.id, datos: cobroDatos(r) });
  return true;
}
