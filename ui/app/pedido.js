// Talla, la interfaz: pedirle un diseño a tu IA: la espera, mirar un paso del armado y deshacer.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { calcoListo, calcoParaPedir, conQue, E, empezarEtapas, frasePlana, host, materialesParaPedir, mesaFalta,
  mirada, mirando, mostrarReceta, otrosDe, paraIA, pintar, PREGUNTAS, reloj, replicaParaPedir, replicaSinNombre,
  repuestoParaPedir, tengoParaPedir, toast, Tp, visor } from "./indice.js";

/**
 * Cuánto lleva la IA. Un diseño de verdad demora varios minutos (casi 6 la vez que se midió), y una pantalla quieta hace dudar de si el pedido
 * partió: el reloj a la vista lo contesta. Se escribe sin repintar, una vez por segundo.
 */
export let relojIA = 0;
//: Otro módulo no puede asignar lo que importa: desde afuera, «relojIA» se cambia con esto.
export function ponRelojIA(v) { return (relojIA = v); }
export function marcarEspera() {
  if (!E.pensando) return;
  const s = Math.max(0, Math.round((Date.now() - (E.desde || Date.now())) / 1000));
  const t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const el = document.getElementById("lleva"), barra = document.getElementById("lleva-barra");
  if (el) el.textContent = Tp("Lleva {t}", { t });
  if (barra) barra.textContent = t;
  const etapa = document.getElementById("lleva-etapa");
  if (etapa && E.etapas) etapa.textContent = reloj(Math.max(0, Math.round((Date.now() - E.etapas.desde) / 1000)));
}
/** Sale de la mesa y vuelve al taller, con el proyecto que se estaba mirando otra vez en la escena. */
export function cerrarMesa() {
  E.nuevo = null;
  E.problemas = []; E.fallo = ""; E.negado = "";
  mirada.clave = "";
  clearTimeout(mirada.reloj);
  pintar();
  const r = mirando();
  if (r) mostrarReceta(r);
  else if (visor) visor.poner(null);
}

/** La superficie de corte como va en la config y en el pedido: «600x900». */
export const superficie = () => TallaFresas.MAQUINA.area.map((v) => Math.round(v)).join("x");
/** Lleva a la vista lo que acaba de pasar: en una pantalla chica puede quedar debajo de lo que se estaba mirando. */
export function aLaVista(selector) {
  const el = document.querySelector(selector);
  if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
}
export function pedirDisenio(respuestas) {
  // Con las fotos a medio leer, o el dibujo a medio calcar, el pedido saldría sin ellos.
  if (E.pensando || (E.nuevo && (E.nuevo.fotoLee || E.nuevo.calcoLee))) return;
  E.etapas = null;          // un pedido nuevo parte de cero: lo que quedó detenido se deja
  const escrito = E.pedido.trim();
  if (E.nuevo && mesaFalta(E.nuevo)) return toast(mesaFalta(E.nuevo), { error: true });
  if (E.nuevo && replicaSinNombre(E.nuevo)) return;
  // En el taller no hay nada elegido: sin texto no hay qué pedir. Se dice, y el cursor queda donde hay que escribir.
  if (!E.nuevo && escrito.length < 3) {
    toast(mirando() ? "Escribe primero qué le cambiarías." : "Escribe primero qué quieres hacer.", { error: true });
    const campo = document.getElementById("pedido");
    if (campo) campo.focus();
    return;
  }
  // En la mesa, lo elegido ya es un pedido completo: si la persona no escribe nada más, va la frase que tiene a la vista.
  const pedido = escrito.length >= 3 ? escrito : frasePlana();
  // Lo que la persona respondió a las preguntas de su IA va con su pedido, con sus palabras y dentro del mismo tope.
  const texto = respuestas ? `${pedido}\n\n${respuestas}`.slice(0, PREGUNTAS.pedido) : pedido;
  E.pensando = true;
  E.desde = Date.now();
  E.problemas = []; E.fallo = ""; E.negado = "";
  E.corrige = 0;
  // Lo que parte se recuerda: si el diseño no pasa una revisión, vuelve a la IA con este mismo pedido y el porqué.
  const manda = (datos) => { E.enviado = datos; host.enviar("recetaPedir", datos); };
  clearInterval(relojIA);
  relojIA = setInterval(marcarEspera, 1000);
  pintar();
  aLaVista(".trabajando, .pensando");
  // Un proyecto nuevo manda lo que la persona eligió; con un proyecto a la vista, el pedido es una corrección sobre él.
  if (E.nuevo) {
    const n = E.nuevo, q = conQue(n);
    // La fresa la elige el motor, no la persona y menos la IA: depende del material, de la operación y de esta máquina.
    // Con varios materiales, una por material, con los gruesos que entran en sus encajes.
    const { fresa, texto: mats } = materialesParaPedir(q, otrosDe(n), n.union);
    // «tengo»: lo que hay en el taller. Va como datos (enums y números), y es lo mismo que después se revisa aquí.
    E.pidioCon = tengoParaPedir(n);
    empezarEtapas({
      texto, tipo: n.tipo, estilo: n.estilo || "", material: q.material, union: n.union,
      grueso: String(q.grueso),
      ...(fresa ? { fresa: fresa.id, pasada: String(fresa.corte.pasada) } : {}),
      ...(mats ? { materiales: mats } : {}),
      ...repuestoParaPedir(n),
      ...replicaParaPedir(n),
      ...(E.pidioCon ? { tengo: JSON.stringify(E.pidioCon) } : {}),
      ...(n.fotos && n.fotos.length ? { fotos: n.fotos.map((f) => f.datos).join(",") } : {}),
      ...calcoParaPedir(n),
      superficie: superficie(), margen: String(TallaFresas.MAQUINA.margen), aprendido: TallaLecciones.escribir(E.aprendido),
    }, calcoListo(n) ? { contornos: n.calco.calco.contornos, modo: n.calco.modo } : null);
    return;
  }
  const base = mirando();
  // Corregir un diseño hecho con lo que hay en el taller sigue siendo con lo que hay: va la misma lista y se revisa de nuevo.
  E.pidioCon = base ? E.conTengo : null;
  const datos = { texto, ...(base ? { base: paraIA(base) } : {}),
    ...(E.pidioCon ? { tengo: JSON.stringify(E.pidioCon) } : {}), superficie: superficie(), margen: String(TallaFresas.MAQUINA.margen),
    aprendido: TallaLecciones.escribir(E.aprendido) };
  // Con un proyecto a la vista es una corrección: va entera, con la receta a la vista demora menos de un minuto. Sin nada a
  // la vista es un diseño nuevo, y va por etapas.
  if (base) manda(datos);
  else empezarEtapas(datos);
}
/**
 * Mirar un paso del armado en 3D: las piezas de ese paso salen al aire, las de los pasos anteriores ya están puestas y las
 * que faltan quedan de fantasma. Tocar el mismo paso otra vez lo apaga y vuelve el proyecto armado.
 * Un paso que no nombra ninguna pieza (pegar, lijar, atornillar a la pared) muestra el proyecto entero armado: no hay nada
 * que sacar del conjunto para ese paso.
 */
export function mirarPaso(n) {
  const r = mirando();
  const armado = (r && r.armado) || [];
  const a = armado[n - 1];
  if (!a) return;
  if (E.paso === n) {                 // tocarlo de nuevo: se apaga
    E.paso = 0;
    E.abierta = false;
    if (visor) visor.explotar(0, 600);
    return pintar();
  }
  E.paso = n;
  E.abierta = false;
  const ahora = a.piezas || [];
  const previas = armado.slice(0, n - 1).flatMap((x) => x.piezas || []);
  const todas = r.piezas.map((p) => p.id);
  if (visor) visor.paso(ahora, ahora.length ? previas : todas, 600);
  pintar();
}

/** Un paso atrás: deshace el último cambio de la IA y vuelve a lo que se miraba antes de pedirlo.
 *
 * Nada se pierde al deshacer, porque todavía no hay controles para cambiar una receta a mano: lo único que la cambia es la
 * IA, y cada cambio suyo está en la pila. Cuando existan los controles (deslizadores, material, unión), hay que avisar antes
 * de botar lo que la persona cambió después del cambio de la IA. */
export function deshacer() {
  if (!E.propuesta) return;
  const antes = E.pila.pop() || { receta: null, propuesta: null, conTengo: null };
  E.paso = 0;
  E.receta = antes.receta;
  E.propuesta = antes.propuesta;
  E.conTengo = antes.conTengo || null;
  E.problemas = []; E.fallo = ""; E.negado = "";
  pintar();
  const r = mirando();
  if (r) mostrarReceta(r);
  if (E.sinGL) pintar();
}
