// Talla, la interfaz: el puente con la app, el estado (E), los idiomas, el tema, los avisos y la bienvenida.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { pintar, simular } from "./indice.js";

export const host = PiezaHost.crearHost({ nombre: "talla", global: "Talla", simular: (accion, d, c) => simular(accion, d, c) });
export const NOMBRE = "Talla";
//: La vista previa del navegador no tiene IA ni disco: responde con datos de ejemplo. Se dice antes de apretar, no después.
export const ES_VISTA = host.plataforma === "web";
export const AVISO_VISTA = `<p class="aviso-vista">Esta es la vista previa en el navegador y aquí no hay IA: al apretar llega un diseño de ejemplo, no el tuyo. Para diseñar de verdad, abre la app de Talla.</p>`;
const REPO = "talla-app/talla";
export const ENLACES = { sitio: "https://talla-app.github.io/talla/", codigo: `https://github.com/${REPO}`, comunidad: `https://github.com/${REPO}/discussions`,
  aportar: `https://github.com/${REPO}/blob/main/CONTRIBUTING.md` };
export const E = { config: {}, version: "", ias: [], ajustes: false, iniciada: false,
  recetas: [], elegida: "", receta: null, cargando: false, abierta: false, alambre: false, uso: false, sinGL: false,
  vista: "proyecto",   // la columna de la derecha: "proyecto" (la ficha), "planos", "lista" (qué comprar), "creativa", "corte",
                       // "modelo" (imprimir en 3D) o "precio"
  paso: 0,             // el paso del armado que se está mirando en 3D (1 es el primero; 0, ninguno)
  // Lo de la IA: el pedido escrito, si está trabajando, lo que propuso (todavía sin guardar) y por qué se rechazó.
  // `pila`: lo que se miraba antes de cada cambio de la IA, uno encima del otro. Deshacer es volver a una receta anterior
  // (la receta es la única fuente de verdad, así que no hay nada más que restaurar).
  pedido: "", pensando: false, propuesta: null, pila: [], problemas: [], fallo: "", negado: "", guardando: false, eliminando: false, eliminada: null, vuelve: false,
  // La conversación con la IA sobre el diseño que se mira (ver «Conversar con tu IA»): lo que se le preguntó y todavía no
  // responde ({de, que, desde, base, turno}), o null. `cambia`: la IA está haciendo los cambios que la persona aceptó.
  charlando: null, cambia: false,
  crea: null,          // la capa creativa: qué adorno se está armando ({pieza, motivo, modo, arreglo, cuantos, filas, tamano, n, giro, corre})
  // `nuevo`: la mesa de diseño. Lo elegido para un proyecto desde cero (tipo, estilo, material, grueso, unión), en qué
  // paso va (`paso`), si la madera se compra o es la del taller (`con`) y lo que se está anotando (`agrega`). null = cerrada.
  nuevo: null,
  // Lo que hay en el taller: tablas, barras, tubos, listones. Vive en la config (`tengo`), en este computador y nada más.
  // `conTengo`: la lista con que se pidió el diseño que se está mirando, para volver a revisarlo cuando se corrige.
  tengo: [], conTengo: null, pidioCon: null,
  // `enviado`: el último pedido a la IA, tal como partió. `corrige`: cuántas cosas le devolvió Talla para que corrija
  // (0 si no le ha devuelto nada). Es una sola vuelta: si la corrección tampoco pasa, se muestra por qué.
  enviado: null, corrige: 0, respaldo: null, manual: null, aprendido: {},
  porTipo: {}, compartido: {}, antesDeCompartir: null, comunidad: { estado: "", datos: null },
  cobroDe: "",         // de qué proyecto es el presupuesto que se mandó a guardar
  modeloDe: "",        // y de cuál es el modelo 3D que se mandó a guardar
  // Compartir un proyecto. `publicar`: el diálogo para publicar el que se mira ({id, foto, chica, leyendo, armando, listo…}).
  // `galeria`: los proyectos de la comunidad ({estado, proyectos, bajados, viendo…}); null = cerrada. `fotos`: la foto
  // chica de cada proyecto de la comunidad que ya llegó, en base64 ({id: jpeg}).
  publicar: null, galeria: null, fotos: {},
  // Las tarifas del taller para el presupuesto (el valor de la hora, el nombre, la nota). Viven en la config
  // (`presupuesto`), en este computador. null = todavía no se leen.
  tarifas: null,
  rotulos: true,       // los nombres de las piezas sobre el 3D
  primera: true };
export const raiz = document.getElementById("app");
export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

export const faltantes = new Set();   // las pruebas del navegador (pruebas/interfaz/) revisan que no quede nada sin traducir
export const i18n = PiezaI18n.crear({ faltantes });
// Aquí T y Tp devuelven TEXTO, sin escapar: todo lo que va al HTML pasa por esc() al escribirse, o va a textContent. La T de
// la pieza ya viene escapada, y una comilla escapada dos veces se lee «&#39;» en la pantalla (en inglés, «the other&#39;s slot»).
export const Tp = i18n.Tp, T = i18n.Tp;
let idiomaElegido = null;
export async function cargarIdioma(elegido) {
  // Lo recién elegido > ?idioma= (vista previa y pruebas) > lo guardado > el del sistema.
  if (elegido) idiomaElegido = elegido;
  await i18n.cargar(i18n.elegir({ elegido: idiomaElegido, config: E.config.idioma_ui }));
  document.documentElement.lang = i18n.idioma;
}
// Una cuenta con su palabra, en singular o en plural: las dos frases van enteras a idiomas/en.json.
export const cuenta = (n, una, varias) => (n === 1 ? T(una) : Tp(varias, { n }));
// Los nombres y las descripciones de una receta vienen con sus idiomas adentro ({"es": …, "en": …}).
export const suyo = (textos) => (textos && (textos[i18n.idioma] || textos.es || textos.en)) || "";

export const tema = PiezaTema.crear({ guardar: (v) => { E.config.tema = v; host.enviar("config", { tema: v }); } });
export const ui = PiezaComponentes.crear({
  i18n, host, app: NOMBRE, repo: REPO, version: () => E.version, pintar, mantenerCampos: true,
  cerrar: () => { E.ajustes = false; E.publicar = null; pintar(); },   // Esc, el velo o ✕ sobre un diálogo de la app
  retener: (...a) => bv.retener(...a),               // mientras se elige el idioma, los avisos esperan
  elegirIA: (id) => { E.config.ia = id; host.enviar("config", { ia: id }); },
});
export const toast = (frase, o) => ui.aviso(frase, o);

export const bv = PiezaBienvenida.crear({
  i18n, pintar, mostrarAviso: (...a) => toast(...a),
  guardarIdioma: (c) => { E.config.idioma_ui = c; host.enviar("config", { idioma_ui: c }); },
  cargarIdioma: (c) => cargarIdioma(c),
  terminar: () => { E.config.bienvenida = true; host.enviar("config", { bienvenida: true }); },
});
bv.sumarPaso({ id: "hola", orden: 10, titulo: "Te damos la bienvenida", saltable: false,
  cuerpo: () => `<p><b data-sin-traducir>${esc(NOMBRE)}</b></p>
      <p>Diseña muebles, letreros y cajas, y córtalos en tu CNC sin saber CAD ni código G.</p>
      <p>Elige un proyecto, míralo por todos lados y ábrelo en el aire para ver cómo encaja cada pieza.</p>` });
bv.sumarPaso({ id: "ia", orden: 20, titulo: "Elige tu IA", puede: () => !!E.config.ia,
  cuerpo: () => `<p>Dile a tu IA qué quieres hacer y te lo diseña. Usa la que ya tienes, con tu cuenta.</p>${ui.filasIA({ ias: E.ias, elegida: E.config.ia })}` });

/** La receta que se está mirando: la propuesta de la IA manda sobre la guardada. */
export const mirando = () => E.propuesta || E.receta;
