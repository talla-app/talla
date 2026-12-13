// Talla, la interfaz: el PDF del proyecto: lo que se lleva al taller, sin precios.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { agrupar, alta, avisoEmpalme, baja, cuenta, decimal, E, esc, ESTILO, fraseJunta, fraseMotor,
  fresaEnPalabras, host, i18n, MATERIAL, mirando, pendientes, pintar, planoTextos, suyo, T, tarifas, toast, Tp,
  UNION, UNO } from "./indice.js";

// La interfaz dibuja el proyecto, cada plano y cada paso con el motor de la pantalla (ui/motor/hojas.js), y pone los textos
// en el idioma de la pantalla. bin/hojas.py no le cree: vuelve a medir cada plano contra la receta y recién ahí escribe
// el PDF en la carpeta del proyecto. Se hace de un proyecto guardado, no de una propuesta. El presupuesto va aparte.
export const hojasDe = new Map();
//: Lo que se manda a lo más, en letras y en números: los topes de bin/hojas.py (MAXIMO y MAX_NUMEROS), con margen.
const HOJAS_MAX = 3800000, HOJAS_NUMEROS = 950000;
function hojasEstado(r) {
  let e = hojasDe.get(r.id);
  if (!e) { e = { guardando: false, guardado: null, fallo: "", vista: false }; hojasDe.set(r.id, e); }
  return e;
}
/** Cuántos números lleva algo (un dibujo, un plano). bin/hojas.py los cuenta y les pone tope. */
function numerosDe(x) {
  if (typeof x === "number") return 1;
  let n = 0;
  if (Array.isArray(x)) for (const v of x) n += typeof v === "number" ? 1 : numerosDe(v);
  else if (x && typeof x === "object") for (const v of Object.values(x)) n += numerosDe(v);
  return n;
}
/** Lo que va al PDF del proyecto, ya en palabras y en el idioma de la interfaz. La app lo revisa todo de nuevo. */
function hojasDatos(r) {
  const l = TallaLista.de(r), cuerpos = TallaCuerpos.de(r), M = TallaFresas.MAQUINA, aguanta = TallaResiste.calculo(r);
  // El id de la pieza es lo único que la receta trae de nombre: «lateral-izquierdo» se lee «Lateral izquierdo».
  const nombre = (p) => alta(String(p.id).replace(/-/g, " "));
  const material = (m, abajo) => `${abajo ? baja(T(MATERIAL[m.tipo] || m.tipo)) : T(MATERIAL[m.tipo] || m.tipo)} ${Tp("de {n} mm", { n: m.grueso })}`;
  const varios = TallaGeo.variosMateriales(r);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const c of cuerpos) {
    const k = TallaCuerpos.caja(c);
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], k.min[i]); max[i] = Math.max(max[i], k.max[i]); }
  }
  const medidas = r.piezas.map((p) => TallaPlano.medidas(r, p));
  const datos = {
    nombre: suyo(r.nombre) || r.id, descripcion: suyo(r.descripcion), taller: tarifas().taller,
    hechos: [
      [T("Qué es"), T(UNO[r.categoria] || r.categoria)],
      ...(max.every(Number.isFinite) ? [[T("Medidas"), Tp("{a} × {b} × {c} mm de ancho, fondo y alto",
        { a: Math.round(max[0] - min[0]), b: Math.round(max[1] - min[1]), c: Math.round(max[2] - min[2]) })]] : []),
      [T("Material"), TallaGeo.materiales(r).map((m, i) => material(m, i > 0)).join(", ")],
      [T("Unión"), T(UNION[r.union] || r.union)],
      [T("Piezas"), cuenta(r.piezas.reduce((a, p) => a + p.cantidad, 0), "1 pieza", "{n} piezas")],
      ...(r.estilo ? [[T("Estilo"), T(ESTILO[r.estilo] || r.estilo)]] : []),
      ...(l.planchas ? [[T("Cortando"), Tp("{n} min", { n: l.tiempo.minutos })]] : []),
    ],
    // Un borrador lo dice en la primera hoja, con lo que le falta: el PDF no hace pasar por bueno lo que no se puede cortar.
    borrador: pendientes(r).juntos.map(fraseJunta),
    compra: l.compra.filter((x) => x.cuanto > 0).map((x) => [x.cuanto, fraseMotor(x.que)]),
    piezas: r.piezas.map((p, i) => ({ nombre: nombre(p), cantidad: p.cantidad, ancho: medidas[i].ancho, alto: medidas[i].alto,
      grueso: TallaGeo.materialDe(r, p).grueso, material: varios ? material(TallaGeo.materialDe(r, p)) : "" })),
    fresas: l.fresas.map((f) => { const w = fresaEnPalabras(f); return { nombre: alta(w.nombre), senas: w.senas, forma: w.forma, porque: w.porque, numeros: w.numeros }; }),
    tiempo: l.planchas ? [[T("Cortando"), Tp("{n} min", { n: l.tiempo.minutos })], [T("Recorrido"), Tp("{n} m", { n: decimal(l.corte.largo / 1000) })],
      [T("Piezas"), cuenta(l.corte.piezas, "1 pieza", "{n} piezas")]] : [],
    alcortar: agrupar([...TallaFresas.revisar(r).filter((p) => p.gravedad !== "bloquea"), ...TallaAdornos.revisar(r).filter((p) => p.gravedad === "aviso")]).map(fraseJunta),
    // Lo que Talla no ha medido, dicho como lo dice la pantalla.
    notas: [
      [T("Las medidas"), T("Las medidas del plano salen de la misma receta que dibuja el 3D. Mídelas en la pieza antes de cortar la segunda.")],
      [T("La escala"), T("Imprime los planos al 100 %, sin ajustar a la página. Cada plano trae una raya de 50 mm: mídela antes de usarlo.")],
      [T("Las fresas"), Tp("Las fresas, las vueltas y el avance los elige Talla para este material y para una {maquina}: tuerca de hasta {d} mm y hasta {a} mm/min. Son valores de partida conservadores, no medidos en tu máquina: el primer corte va en un retazo.",
        { maquina: T(M.nombre), d: String(M.diametroMax).replace(".", i18n.idioma === "en" ? "." : ","), a: M.avanceMax })],
      [T("La superficie de corte"), M.areaMedida
        ? Tp("Superficie de corte: {x} × {y} mm, medida por ti. Una plancha más grande se troza en paños de ese tamaño antes de cortar.", { x: M.area[0], y: M.area[1] })
        : Tp("Superficie de corte: {x} × {y} mm, la nominal de una 6090 y sin medir. Mídela en Ajustes: una plancha más grande se troza en paños de ese tamaño antes de cortar.", { x: M.area[0], y: M.area[1] })],
      [T("El tiempo y las planchas"), T("El tiempo es un cálculo, no una medición en tu máquina. Las planchas se cuentan por área con un 35% de pérdida, porque todavía no acomodamos las piezas en la plancha.")],
      ...(aguanta.carga && aguanta.tableros.length ? [[T("Si aguanta"), T("Esto es una viga apoyada en dos puntos con la carga al medio, con valores de manual del material y un factor de seguridad de cuatro. Es para frenar una barbaridad, no un cálculo de ingeniería firmado.")]] : []),
      ...(avisoEmpalme(r) ? [[T("Las piezas partidas"), avisoEmpalme(r)]] : []),
      [T("El primer corte"), T("Estos números salen de tablas y nadie los ha probado en tu máquina. Si la fresa chilla o quema, para y baja el avance.")
        + " " + T("La primera vez, corre el programa en el aire: con el cero de Z 30 mm sobre el material.")],
    ],
    planos: r.piezas.map((p, i) => {
      const t = planoTextos(r, p, medidas[i]);
      return { ...TallaHojas.plano(r, p), textos: { pieza: nombre(p), material: t.material, huecos: t.huecos } };
    }),
    pasos: TallaHojas.pasos(r).map((x, i) => ({ paso: x.paso, texto: suyo(r.armado[i].texto), figura: x.figura })),
  };
  // El proyecto armado siempre; abierto, solo si sus piezas se juntan (TallaHojas.abrirSirve).
  const figuras = [TallaDibujo.figura(cuerpos, {}), ...(TallaHojas.abrirSirve(cuerpos) ? [TallaDibujo.figura(cuerpos, { abre: 1 })] : [])].filter(Boolean);
  // Si no cabe, primero se quedan sin dibujo los pasos, después el proyecto abierto. Los planos van siempre.
  const cabe = () => { const t = JSON.stringify({ ...datos, figuras }); return t.length <= HOJAS_MAX && numerosDe(datos.planos) + numerosDe(datos.pasos) + numerosDe(figuras) <= HOJAS_NUMEROS ? t : ""; };
  let texto = cabe();
  if (!texto) { for (const x of datos.pasos) x.figura = null; texto = cabe(); }
  while (!texto && figuras.length > 1) { figuras.pop(); texto = cabe(); }
  return texto || JSON.stringify({ ...datos, figuras });
}
/** El PDF del proyecto en la ficha: el botón, y debajo dónde quedó o por qué no se pudo. Una propuesta no lo trae. */
export function hojasZona(r) {
  if (E.propuesta) return "";
  const e = hojasEstado(r);
  let dice = "";
  if (e.guardado) {
    const barra = e.guardado.carpeta.includes("\\") ? "\\" : "/";
    dice = `<p class="aviso-bueno">El PDF del proyecto quedó guardado en tu computador.</p>
        <p class="corte-ruta"><code data-sin-traducir>${esc(e.guardado.carpeta + barra + e.guardado.archivo)}</code></p>
        <div class="fila-botones"><button type="button" class="pz-boton pz-principal" id="hojas-abrir">Abre el PDF</button>
          <button type="button" class="pz-boton" id="hojas-carpeta">Abre la carpeta</button></div>`;
  } else if (e.vista) {
    dice = `<p class="aviso-bueno">Esta es la vista previa en el navegador y aquí no se guardan archivos. En la app instalada, el PDF queda en la carpeta del proyecto, listo para imprimirlo.</p>`;
  } else if (e.fallo) {
    // Los rechazos de bin/hojas.py traen el nombre de una pieza: la frase se traduce por su patrón de en.json, como el aviso.
    dice = `<div class="corte-malos"><p data-sin-traducir>${esc(i18n.tr(e.fallo))}</p></div>`;
  }
  return `<div class="zona-hojas no-impreso">
      <h3>Para el taller</h3>
      <p class="suave">Un PDF con el dibujo del proyecto, el plano de cada pieza a tamaño real, qué comprar, las fresas y los pasos del armado. No lleva precios: el presupuesto va aparte, en la pestaña «Precio».</p>
      ${pendientes(r).juntos.length ? `<p class="suave">Es un borrador: la primera hoja dice lo que le falta para poder cortarse.</p>` : ""}
      <div class="corte-guardar">
        <button type="button" class="pz-boton" id="hojas-guardar"${e.guardando ? " disabled" : ""}>${e.guardando ? "Armando el PDF…" : "Guarda el proyecto en PDF"}</button>
        <div id="hojas-dice">${dice}</div>
      </div></div>`;
}
/** Un clic en el PDF del proyecto. true si era de él. */
export function hojasClic(b) {
  const r = mirando();
  if (!r || !["hojas-guardar", "hojas-abrir", "hojas-carpeta"].includes(b.id)) return false;
  if (b.id !== "hojas-guardar") {
    host.enviar("carpetaAbrir", { id: r.id, que: b.id === "hojas-abrir" ? "proyecto" : "carpeta" });
    return true;
  }
  const e = hojasEstado(r);
  if (e.guardando || E.propuesta) return true;
  Object.assign(e, { guardando: true, guardado: null, fallo: "", vista: false });
  E.hojasDe = r.id;
  pintar();
  // Dibujar cada paso demora: primero se ve «Armando el PDF…».
  setTimeout(() => {
    let datos = "";
    try { datos = hojasDatos(r); } catch { /* lo dice la respuesta de abajo */ }
    if (datos) return host.enviar("hojasGuardar", { id: r.id, receta: JSON.stringify(r), datos });
    Object.assign(e, { guardando: false, fallo: "No pude armar el PDF de este proyecto." });
    toast(e.fallo, { error: true });
    pintar();
  }, 30);
  return true;
}
