// Talla, la interfaz: la vista previa en el navegador: datos ficticios de demo.json y lo que responde cada acción.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { host, M, T, Tp } from "./indice.js";

let DEMO = null;
const COMUNES = PiezaHost.simulacionesComunes();
//: Lo último que se le pidió a la IA en la vista previa: las pruebas de interfaz lo leen para saber qué salió de verdad.
export let ultimoPedido = null;
//: Y los últimos pedidos, uno por etapa: la prueba revisa a cuáles va la foto de referencia.
export const pedidosHechos = [];
//: Lo último que se mandó a la conversación (una pregunta o los cambios aceptados), como salió.
export let ultimaCharla = null;
//: Otro módulo no puede asignar lo que importa: desde afuera, «ultimaCharla» se cambia con esto.
export function ponUltimaCharla(v) { return (ultimaCharla = v); }
//: Y lo último que se mandó a preguntar antes de diseñar.
export let ultimasPreguntas = null;
export let ultimaMirada = null;
export let ultimaBusqueda = null;
//: Y lo último que se mandó a guardar como presupuesto y a abrir como carpeta, para lo mismo.
export let ultimoCobro = null, ultimaCarpeta = null;
//: Y el último PDF del proyecto: la prueba se lo pasa a bin/hojas.py como lo pasa la app.
export let ultimasHojas = null;
//: Y el último código G que se mandó a guardar: la prueba revisa que esté escrito para el control elegido en Ajustes.
export let ultimoCodigo = null;
//: Y el último modelo para imprimir que se mandó a guardar: la prueba se lo pasa a bin/modelo.py como lo pasa la app.
export let ultimoModelo = null;
//: Y los últimos DXF y SVG: la prueba se los pasa a bin/vectores.py como los pasa la app.
export let ultimosVectores = null;
//: Lo último que se mandó a compartir con la comunidad: la prueba revisa que sea lo que la pantalla decía.
export let ultimoAporte = null;
//: El aprendizaje de la comunidad en la vista previa: números inventados, con la forma de bin/aprendizaje_formato.py.
const COMUNIDAD_DE_EJEMPLO = { formato: 1, id: "reglas", aportes: 14,
  reglas: { "caja-sin-espiga": 9, "fresa-no-entra": 7, "hueco-borde": 5, "no-aguanta": 5, "pieza-grande": 4, "armado": 1 },
  tipos: { repisa: { "caja-sin-espiga": 5, "no-aguanta": 2 }, "lampara-techo": { "fresa-no-entra": 6, "hueco-borde": 2 }, banco: { "no-aguanta": 3 } } };
//: Lo último que se mandó a armar como paquete para publicar: la prueba revisa que la foto vaya limpia y achicada.
export let ultimoPaquete = null;
//: La galería de la vista previa: los ejemplos de Talla, como si los hubieran publicado dos personas que no existen.
const GENTE_DE_EJEMPLO = [["ana-perez", "Ana"], ["matias-soto", "Matías"]];
function galeriaDeEjemplo() {
  return Object.values(DEMO.completas || {}).filter((r) => (DEMO.recetas || []).some((x) => x.id === r.id && x.origen === "ejemplo"))
    .slice(0, 6).map((r, i) => {
      const [autor, nombre] = GENTE_DE_EJEMPLO[i % GENTE_DE_EJEMPLO.length];
      return { ...r, id: `${r.id}-de-${autor.split("-")[0]}`.slice(0, 60), autor,
        nombre: { es: `${(r.nombre || {}).es || ""} de ${nombre}`, en: `${(r.nombre || {}).en || ""} by ${nombre}` } };
    });
}
export function simular(accion, d, c) {
  if (!DEMO) return;
  switch (accion) {
    case "listo": return c.responder("estado", DEMO);
    case "config": Object.assign(DEMO.config, d); return;
    case "recetasListar": return c.luego(150, () => c.responder("recetasListas", { ok: true, recetas: DEMO.recetas || [], rotas: [] }));
    case "recetaLeer": {
      const r = (DEMO.completas || {})[String(d.id || "")];
      const en = (DEMO.recetas || []).find((x) => x.id === d.id);
      return c.luego(150, () => c.responder("recetaLista", r ? { ok: true, origen: (en && en.origen) || "ejemplo", receta: r }
        : { ok: false, error: "No encontré esa receta." }));
    }
    case "recetaPedir": {
      // Aquí no hay IA: la vista previa responde una receta que ya existe, para poder recorrer el flujo entero. Con «lo que
      // tengo» responde la repisa con barra, que sale de la tabla y del fierro del taller de la demo; si no, el ejemplo del
      // mismo tipo de objeto, o la caja. Va marcada como ejemplo y la interfaz lo dice: no es lo que se pidió.
      const todas = DEMO.completas || {};
      ultimoPedido = d;
      pedidosHechos.push(d);
      if (pedidosHechos.length > 20) pedidosHechos.shift();
      const r = (d.tengo && todas["repisa-con-barra"]) || Object.values(todas).find((x) => x.categoria === d.tipo)
        || todas["caja-sin-tornillos"];
      // Un diseño nuevo va por etapas: cada una responde el mismo ejemplo, y la pantalla las recorre igual que en la app.
      const etapa = d.etapa ? { etapa: d.etapa, ...(d.etapa === "idea" ? { idea: { piezas: [] } } : {}) } : {};
      // Una réplica queda marcada, como la marca bin/receta.py (_marcar): con lo que copia y las medidas que se revisaron.
      const replica = d.replicaDe ? { replica: { de: d.replicaDe, medidas: Object.fromEntries(String(d.replicaMedidas || "").split(";")
        .filter(Boolean).map((x) => x.split("=")).map(([k, v]) => [k, Number(v)])) } } : {};
      // Un dibujo calcado: en la app, la IA dice en qué pieza va, dónde y de qué tamaño. Aquí va en la zona libre más
      // grande del ejemplo, sin su dibujo, igual que llega de la IA: el dibujo lo pone la interfaz.
      const conCalco = (x) => {
        const m = /^(\d{1,4})x(\d{1,4}):(grabado|calado)$/.exec(String(d.calco || ""));
        if (!m || d.etapa === "idea") return x;
        let mejor = null;
        for (const p of x.piezas) {
          const z = TallaAdornos.zona(p);
          if (z && (!mejor || z.ancho * z.alto > mejor.z.ancho * mejor.z.alto)) mejor = { p, z };
        }
        if (!mejor) return x;
        const a = Number(m[1]), b = Number(m[2]), z = mejor.z;
        const tamano = Math.min(800, Math.round(0.8 * (a >= b ? Math.min(z.ancho, (z.alto * a) / b) : Math.min(z.alto, (z.ancho * b) / a))));
        if (!(tamano >= 10)) return x;
        const calco = { x: Math.round(z.x + z.ancho / 2), y: Math.round(z.y + z.alto / 2), tamano, modo: m[3] };
        return { ...x, piezas: x.piezas.map((p) => (p === mejor.p ? { ...p, calcos: [calco] } : p)) };
      };
      return c.luego(d.etapa ? 600 : 1200, () => c.responder("recetaPedida", r
        ? { ok: true, vueltas: 1, ejemplo: true, ...etapa,
            receta: conCalco({ ...r, id: "lo-que-pediste", nombre: { es: "Diseño de ejemplo", en: "Sample design" }, ...replica }) }
        : { ok: false, error: "En la vista previa no hay IA.", ...etapa }));
    }
    // La conversación: aquí no hay IA. Responde un ejemplo que propone quitar una copia de una pieza (la elegida, si tiene
    // más de una), y al aceptarlo la quita de verdad: así se recorre el camino entero. La respuesta lo dice.
    // Las preguntas antes de diseñar: aquí no hay IA. Responde dos de ejemplo, con la respuesta marcada como ejemplo.
    case "recetaInvestigar":
      ultimaBusqueda = d;
      // Las medidas de ejemplo son el medio de las usuales de ese tipo de objeto (su ficha), no las de una silla.
      return c.luego(800, () => c.responder("recetaInvestigada", { ok: true, ejemplo: true, vueltas: 1, segundos: 0,
        producto: T("Un producto de ejemplo"), fuentes: [], medidas: Object.fromEntries(Object.entries((M.PERFILES[d.tipo] || {}).medidas
          || { alto: [700, 900], ancho: [400, 500] }).map(([k, v]) => [k, Math.round((v[0] + v[1]) / 20) * 10])) }));
    // Mirar el dibujo: aquí no hay IA. Responde que se ve bien, marcado como ejemplo. Solo las pruebas llegan aquí.
    case "recetaMirar":
      ultimaMirada = { accion, ...d };
      return c.luego(400, () => c.responder("recetaMirada", { ok: true, ejemplo: true, vueltas: 1, segundos: 0,
        veo: T("Aquí no hay IA: esta mirada es de ejemplo."), cambios: [] }));
    case "recetaPreguntas": {
      ultimasPreguntas = { accion, ...d };
      return c.luego(500, () => c.responder("recetaPreguntadas", { ok: true, ejemplo: true, vueltas: 1, segundos: 0, preguntas: [
        { pregunta: T("¿Cómo se para: sobre una base, sobre patas o colgado?"), opciones: [T("Sobre una base"), T("Sobre patas"), T("Colgado de la pared")] },
        { pregunta: T("¿Hay algo que tenga que sostener o guardar?"), opciones: [] }] }));
    }
    case "recetaConversar": {
      ultimaCharla = { accion, ...d };
      let r = null;
      try { r = JSON.parse(d.receta); } catch { r = null; }
      const ps = (r && r.piezas) || [];
      let pedidas = [];
      try { pedidas = d.piezas ? JSON.parse(d.piezas).map((x) => x.pieza) : []; } catch { pedidas = []; }
      const sobre = ps.filter((p) => pedidas.includes(p.id));
      const quita = sobre.find((p) => p.cantidad > 1) || ps.find((p) => p.cantidad > 1);
      return c.luego(500, () => c.responder("recetaConversada", r ? { ok: true, ejemplo: true, vueltas: 1, segundos: 0,
        respuesta: Tp("Aquí no hay IA: esta respuesta es de ejemplo. En la app, tu IA te explica {pieza} con sus razones, y te dice si le cambiaría algo.",
          { pieza: sobre.length ? sobre.map((p) => `«${p.id}»`).join(", ") : T("el diseño") }),
        cambios: quita ? [{ dice: Tp("Quitar una copia de «{pieza}»", { pieza: quita.id }), porque: T("Es un ejemplo: en la app, cada cambio trae la razón de tu IA."),
          piezas: [quita.id] }] : [] }
        : { ok: false, error: "No me llegó el diseño del que quieres hablar." }));
    }
    case "recetaCambiar": {
      ultimaCharla = { accion, ...d };
      let r = null, cs = [];
      try { r = JSON.parse(d.receta); cs = JSON.parse(d.cambios); } catch { r = null; }
      const id = r && Array.isArray(cs) && cs[0] && Array.isArray(cs[0].piezas) ? cs[0].piezas[0] : "";
      const p = r && (r.piezas || []).find((x) => x.id === id && x.cantidad > 1);
      if (!p) return c.luego(500, () => c.responder("recetaCambiada", { ok: false, error: "Tu IA no pudo hacer esos cambios tocando solo esas piezas." }));
      const n = p.cantidad - 1;
      const hecha = { ...r, piezas: r.piezas.map((x) => (x === p ? { ...x, cantidad: n } : x)),
        ensamble: r.ensamble.filter((e) => e.pieza !== id || e.copia < n) };
      return c.luego(700, () => c.responder("recetaCambiada", { ok: true, ejemplo: true, vueltas: 1, segundos: 0, receta: hecha, tocadas: [id] }));
    }
    case "recetaGuardar": {
      let r = null;
      try { r = JSON.parse(d.receta); } catch { r = null; }
      // Lo guardado queda en la lista mientras dure la sesión, como «mía»: así se puede abrir y eliminar igual que en la app.
      if (r && r.id) {
        // Como la app: un nombre ocupado no se pisa (sale «-2»), salvo que sea un cambio a un proyecto de la persona.
        const usados = new Set((DEMO.recetas || []).map((x) => x.id));
        const suya = (DEMO.recetas || []).some((x) => x.id === r.id && x.origen === "mia");
        if (usados.has(r.id) && !(d.reemplaza === r.id && suya)) {
          let n = 2;
          while (usados.has(`${r.id}-${n}`)) n++;
          r = { ...r, id: `${r.id}-${n}` };
        }
        DEMO.completas = { ...(DEMO.completas || {}), [r.id]: r };
        DEMO.recetas = (DEMO.recetas || []).filter((x) => x.id !== r.id).concat([{ id: r.id, origen: "mia", nombre: r.nombre || {},
          descripcion: r.descripcion || {}, categoria: r.categoria || "", estilo: r.estilo || "", material: (r.material || {}).tipo || "",
          grueso: (r.material || {}).grueso || 0, union: r.union || "", piezas: (r.piezas || []).length,
          ...(r.materiales ? { materiales: Object.values(r.materiales).map((m) => ({ tipo: m.tipo, grueso: m.grueso })) } : {}),
          cortes: (r.piezas || []).reduce((a, x) => a + (x.cantidad || 0), 0), etiquetas: r.etiquetas || [] }]);
      }
      return c.luego(200, () => c.responder("recetaGuardada", r ? { ok: true, id: r.id, receta: r }
        : { ok: false, error: "Esa receta no se entiende." }));
    }
    case "recetaEliminar": {
      const en = (DEMO.recetas || []).find((x) => x.id === d.id);
      if (!en) return c.luego(150, () => c.responder("recetaEliminada", { ok: false, error: "No encontré esa receta." }));
      if (en.origen !== "mia" && en.origen !== "comunidad") {
        return c.luego(150, () => c.responder("recetaEliminada", { ok: false, error: "Ese proyecto viene con Talla y no se puede eliminar." }));
      }
      DEMO.recetas = DEMO.recetas.filter((x) => x.id !== d.id);
      delete DEMO.completas[d.id];
      return c.luego(150, () => c.responder("recetaEliminada", { ok: true, id: d.id }));
    }
    // En el navegador no hay disco: se dice, y el código igual se puede mirar y simular.
    case "codigoGuardar": ultimoCodigo = d; return c.luego(400, () => c.responder("codigoGuardado", { ok: false, vista: true }));
    case "vectoresGuardar": ultimosVectores = d; return c.luego(400, () => c.responder("vectoresGuardados", { ok: false, vista: true }));
    case "presupuestoGuardar": ultimoCobro = d; return c.luego(400, () => c.responder("presupuestoGuardado", { ok: false, vista: true }));
    case "hojasGuardar": ultimasHojas = d; return c.luego(400, () => c.responder("hojasGuardadas", { ok: false, vista: true }));
    case "modeloGuardar": ultimoModelo = d; return c.luego(400, () => c.responder("modeloGuardado", { ok: false, vista: true }));
    case "carpetaAbrir": ultimaCarpeta = d; return c.responder("carpetaAbierta", { ok: false, vista: true, que: d.que });
    // En el navegador no hay red de la app ni se comparte nada: llegan números de ejemplo, y la pantalla lo dice.
    case "comunidadTraer": return c.luego(300, () => c.responder("comunidadTraida", { ok: true, conectado: true, datos: COMUNIDAD_DE_EJEMPLO }));
    case "comunidadCompartir": ultimoAporte = d; return c.responder("comunidadCompartida", { ok: false, vista: true });
    // Publicar y la galería: en el navegador no se arma ningún paquete ni se baja nada. La galería muestra los ejemplos de
    // Talla como si fueran de la comunidad, sin foto, y la pantalla lo dice.
    case "proyectoPublicar": ultimoPaquete = d; return c.luego(300, () => c.responder("proyectoPublicado", { ok: false, vista: true }));
    case "comunidadPublicar": return c.responder("comunidadPublicada", { ok: false, vista: true });
    case "comunidadProyectos": return c.luego(300, () => c.responder("comunidadProyectosTraidos", { ok: true, conectado: true, ejemplo: true,
      proyectos: galeriaDeEjemplo().map((r) => ({ formato: r.formato, id: r.id, categoria: r.categoria, estilo: r.estilo, nombre: r.nombre,
        descripcion: r.descripcion, material: r.material, union: r.union, autor: r.autor, replica: r.replica })),
      bajados: (DEMO.recetas || []).filter((x) => x.origen === "comunidad").map((x) => x.id) }));
    case "comunidadFotos": return c.responder("comunidadFotosTraidas", { ok: true, fotos: {} });
    case "comunidadBajar": {
      const r = galeriaDeEjemplo().find((x) => x.id === d.id);
      if (!r) return c.luego(200, () => c.responder("comunidadBajado", { ok: false, id: String(d.id || ""), codigo: "no_esta" }));
      DEMO.completas = { ...(DEMO.completas || {}), [r.id]: r };
      DEMO.recetas = (DEMO.recetas || []).filter((x) => x.id !== r.id).concat([{ id: r.id, origen: "comunidad", autor: r.autor, nombre: r.nombre || {},
        descripcion: r.descripcion || {}, categoria: r.categoria || "", estilo: r.estilo || "", material: (r.material || {}).tipo || "",
        grueso: (r.material || {}).grueso || 0, union: r.union || "", piezas: (r.piezas || []).length,
          ...(r.materiales ? { materiales: Object.values(r.materiales).map((m) => ({ tipo: m.tipo, grueso: m.grueso })) } : {}),
        cortes: (r.piezas || []).reduce((a, x) => a + (x.cantidad || 0), 0), etiquetas: r.etiquetas || [] }]);
      return c.luego(300, () => c.responder("comunidadBajado", { ok: true, id: r.id }));
    }
    case "listaIA": return c.responder("iaLista", { ias: DEMO.ias, elegida: DEMO.config.ia });
    default: return COMUNES[accion] ? COMUNES[accion](d, c) : undefined;
  }
}

export async function iniciar() {
  if (host.plataforma === "web") {
    try { DEMO = await (await fetch("demo.json")).json(); } catch { DEMO = { config: {} }; }
    // ?bienvenida: el primer uso, desde el idioma.
    if (new URLSearchParams(location.search).has("bienvenida")) DEMO.config.idioma_ui = "";
  }
  host.enviar("listo");
}
