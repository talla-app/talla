// Talla, la interfaz: el modelo para imprimir en 3D.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { alta, E, esc, fraseMotor, host, i18n, mirando, mm, pintar, T, toast, Tp } from "./indice.js";

// Publicar no manda nada. La app arma un paquete (la receta, la foto y una foto chica) y lo deja en la carpeta del proyecto;
// después abre el formulario de GitHub y muestra el archivo, y la persona lo arrastra y lo envía con su cuenta.
// La foto se vuelve a dibujar aquí en un lienzo: con eso pierde lo que la cámara le guarda adentro (dónde y cuándo se tomó,
// con qué teléfono). Python la limpia otra vez antes de guardarla (bin/foto_formato.py), por si el lienzo dejó algo.
/* ---------- El modelo para imprimir en 3D (pestaña «Imprimir 3D») ---------- */

//: Lo que la persona eligió para el modelo de cada proyecto, mientras la app está abierta: cómo imprimirlo y a qué escala
//: (0 = la que conviene). La medida de la impresora sí se guarda (config `impresora`).
export const modelos = new Map();
function modeloEstado(r) {
  let e = modelos.get(r.id);
  if (!e) {
    e = { que: "armado", escala: 0, guardando: false, guardado: null, fallo: "", problemas: [], vista: false };
    modelos.set(r.id, e);
  }
  return e;
}
/** La cuenta del modelo que se mira: una sola, para lo que se muestra y para lo que se manda a guardar. */
function modeloCuenta(r) {
  const M = TallaModelo, e = modeloEstado(r), anotada = M.cama(E.config.impresora), cama = anotada || M.CAMA;
  const es = M.escalas(r, e.que, cama), n = M.ESCALAS.includes(e.escala) ? e.escala : es.conviene;
  return { e, cama, anotada: !!anotada, es, n, modelo: M.modelo(r, e.que, n, cama) };
}
const lados = (m) => m.map((x) => mm(x)).join(" × ");

function modeloDice(r, c) {
  const e = c.e;
  if (E.propuesta) return `<p class="suave">Guarda primero el proyecto. El modelo se hace de un proyecto guardado.</p>`;
  if (e.guardado) {
    return `<div class="corte-listo"><p class="aviso-bueno">El modelo quedó guardado en tu computador, en STL y en 3MF.</p>
        <p class="corte-ruta"><code data-sin-traducir>${esc(e.guardado.carpeta)}</code></p>
        <ul data-sin-traducir>${e.guardado.archivos.map((a) => `<li>${esc(a.nombre)}.stl · ${esc(a.nombre)}.3mf — ${esc(lados(a.mide))} mm</li>`).join("")}</ul>
        <div class="fila-botones"><button type="button" class="pz-boton pz-principal" id="m3d-carpeta">Abre la carpeta</button></div>
        <p class="suave">Abre uno de los dos archivos en tu programa de impresión. En la carpeta queda una guía con los pasos.</p></div>`;
  }
  if (e.vista) return `<p class="aviso-bueno">Esta es la vista previa en el navegador y aquí no se guardan archivos. En la app instalada, el modelo queda en STL y en 3MF en la carpeta del proyecto.</p>`;
  if (e.fallo) {
    return `<div class="corte-malos"><p data-sin-traducir>${esc(T(e.fallo))}</p>${e.problemas.length
      ? `<ul data-sin-traducir>${e.problemas.map((p) => `<li>${esc(fraseMotor(p))}</li>`).join("")}</ul>` : ""}</div>`;
  }
  return "";
}

/** Lo que dice la pantalla de la impresora que se está usando. */
const impresoraDice = (c) => (c.anotada ? T("La medida de tu impresora queda guardada en este computador.")
  : Tp("Talla usa {medida} mm, la medida más común, hasta que anotes la tuya.", { medida: `${c.cama[0]} × ${c.cama[1]} × ${c.cama[2]}` }));

/** El tamaño y el botón de guardar: lo que cambia con la manera, la escala y la impresora. */
function modeloResto(r, c) {
  const { e, es, n, modelo } = c;
  const fila = (f) => {
    const nota = !f.cabe ? ["malo", T("No cabe")] : f.fino ? ["malo", T("Muy delgado")]
      : f.camas > 1 ? ["", Tp("{n} camas", { n: f.camas })] : f.n === es.conviene ? ["bueno", T("Conviene")] : ["", T("Cabe")];
    return `<button type="button" class="m3d-escala" data-m3d-escala="${f.n}" aria-pressed="${f.n === n}" data-sin-traducir>
        <b>1:${f.n}</b><span class="m3d-mide">${esc(lados(f.mide))} mm</span>
        <span class="m3d-nota ${nota[0]}">${esc(nota[1])}</span></button>`;
  };
  const cuerpos = modelo.camas.reduce((s, x) => s + x.cuerpos.length, 0), elegida = es.filas.find((f) => f.n === n);
  const queda = [];
  if (modelo.camas.length) {
    if (e.que === "armado") {
      queda.push(n === 1 ? Tp("A tamaño real, el proyecto armado mide {medida} mm.", { medida: lados(modelo.camas[0].mide) })
        : Tp("A escala 1:{n}, el proyecto armado mide {medida} mm.", { n, medida: lados(modelo.camas[0].mide) }));
    } else if (elegida && elegida.cabe) {
      queda.push(modelo.camas.length === 1 ? Tp("Las {p} piezas van en 1 cama.", { p: cuerpos })
        : Tp("Las {p} piezas van en {n} camas: sale un archivo por cama.", { p: cuerpos, n: modelo.camas.length }));
    } else {
      queda.push(Tp("Las {p} piezas salen en {n} archivos.", { p: cuerpos, n: modelo.camas.length }));
    }
    if (elegida && elegida.grueso > 0) queda.push(Tp("Las piezas quedan de {g} mm de grueso.", { g: mm(elegida.grueso) }));
  }
  return `<p class="suave">${e.que === "armado" ? "Lo que mide el proyecto armado a cada escala." : "Lo que mide la pieza más grande a cada escala."}</p>
      <div class="m3d-escalas">${es.filas.map(fila).join("")}</div>
      ${queda.length ? `<p class="m3d-queda" data-sin-traducir>${esc(queda.join(" "))}</p>` : ""}
      ${modelo.avisos.map((a) => `<p class="aviso-malo" data-sin-traducir>${esc(alta(fraseMotor(a)))}.</p>`).join("")}
      ${modelo.problemas.length ? `<div class="corte-malos"><p>Este proyecto todavía no se puede guardar como modelo:</p>
        <ul data-sin-traducir>${modelo.problemas.map((p) => `<li>${esc(fraseMotor(p))}</li>`).join("")}</ul></div>` : ""}
      <div class="corte-guardar">
        <button type="button" class="pz-boton pz-principal" id="m3d-guardar"${modelo.problemas.length || E.propuesta || e.guardando ? " disabled" : ""}>${
        e.guardando ? "Armando el modelo…" : "Guarda el modelo 3D"}</button>
        <div id="m3d-dice">${modeloDice(r, c)}</div>
      </div>`;
}

export function imprime3d() {
  const r = mirando();
  if (!r) return "";
  const c = modeloCuenta(r), { e, cama } = c;
  const modo = (id, titulo, dice) => `<button type="button" class="m3d-modo" data-m3d-que="${id}" aria-pressed="${e.que === id}">
        <b>${titulo}</b><span>${dice}</span></button>`;
  // Sin una impresora anotada los casilleros van vacíos, con la medida de fábrica de fondo: se ve cuál se usa y que se puede cambiar.
  const campo = (id, rotulo, k) => `<label class="pz-campo"><span>${rotulo}</span><input id="m3d-${id}" type="text" inputmode="numeric"
      autocomplete="off" maxlength="4" value="${c.anotada ? cama[k] : ""}" placeholder="${TallaModelo.CAMA[k]}" data-sin-traducir></label>`;
  return `<div class="ficha m3d">
      <p class="rotulo">Modelo 3D</p>
      <h2>Imprímelo en 3D</h2>
      <p class="suave">Talla arma el modelo en milímetros y lo deja en STL y en 3MF. El código de tu impresora lo escribe tu programa de impresión (Cura, PrusaSlicer, Bambu Studio u otro), que conoce tu máquina.</p>
      <h3>1 · Cómo lo quieres</h3>
      <div class="m3d-modos">${modo("armado", "Armado", "La maqueta para mirarla: todo en su lugar, de una pieza.")
      + modo("piezas", "Las piezas sueltas", "Cada pieza acostada en la cama, para imprimirlas y armarlo tú.")}</div>
      <h3>2 · Tu impresora, en milímetros</h3>
      <div class="medidas tres">${campo("ancho", "Ancho", 0) + campo("fondo", "Fondo", 1) + campo("alto", "Alto", 2)}</div>
      <p class="suave" id="m3d-impresora" data-sin-traducir>${esc(impresoraDice(c))}</p>
      <h3>3 · El tamaño</h3>
      <div id="m3d-resto">${modeloResto(r, c)}</div>
      <p class="suave">El modelo lleva la forma de cada pieza, sus huecos y sus calados. Las cajeras y los grabados que no atraviesan la pieza no van.</p>
      <p class="aviso-malo">Nadie ha impreso todavía un modelo de Talla. Mira la vista previa por capas de tu programa de impresión antes de imprimir.</p>
    </div>`;
}

export function modeloClic(b) {
  const r = mirando();
  if (!r || E.vista !== "modelo") return false;
  const e = modeloEstado(r), limpia = () => Object.assign(e, { guardado: null, fallo: "", problemas: [], vista: false });
  if (b.dataset.m3dQue) {
    if (TallaModelo.MODOS.includes(b.dataset.m3dQue) && !e.guardando) { e.que = b.dataset.m3dQue; e.escala = 0; limpia(); pintar(); }
    return true;
  }
  if (b.dataset.m3dEscala) {
    const n = Number(b.dataset.m3dEscala);
    if (TallaModelo.ESCALAS.includes(n) && !e.guardando) { e.escala = n; limpia(); pintar(); }
    return true;
  }
  if (b.id === "m3d-carpeta") {
    host.enviar("carpetaAbrir", { id: r.id, que: "modelo" });
    return true;
  }
  if (b.id !== "m3d-guardar") return false;
  const c = modeloCuenta(r);
  if (e.guardando || E.propuesta || c.modelo.problemas.length) return true;
  limpia();
  const texto = TallaModelo.texto(c.modelo);
  if (!texto) {
    e.fallo = "El modelo de este proyecto es demasiado grande para guardarlo.";
    pintar();
    return true;
  }
  e.guardando = true;
  E.modeloDe = r.id;
  pintar();
  host.enviar("modeloGuardar", { id: r.id, modelo: texto });
  return true;
}
/**
 * La medida de la impresora: se guarda cuando los tres lados sirven. Con los tres vacíos vuelve a la de fábrica.
 * No repinta los casilleros: quien pasa de uno al siguiente no pierde el foco ni lo que está escribiendo.
 */
export function modeloEscribe() {
  const r = mirando();
  const v = ["m3d-ancho", "m3d-fondo", "m3d-alto"].map((id) => ((document.getElementById(id) || {}).value || "").trim());
  const vacia = v.every((x) => x === "");
  if (!r || (v.some((x) => x === "") && !vacia)) return;                    // falta alguna: se espera
  const texto = vacia ? "" : TallaModelo.camaTexto(v.map(Number));
  if (!texto && !vacia) return toast("Esa medida no puede ser: cada lado de la impresora va entre 50 y 2000 mm.", { error: true });
  const nueva = texto === TallaModelo.CAMA.join("x") && !E.config.impresora ? "" : texto;   // la de fábrica sin tocar no es una medida anotada
  if (nueva === (E.config.impresora || "")) return;
  E.config.impresora = nueva;
  host.enviar("config", { impresora: nueva });
  for (const e of modelos.values()) Object.assign(e, { escala: 0, guardado: null, fallo: "", problemas: [], vista: false });
  const c = modeloCuenta(r), caja = document.getElementById("m3d-resto"), dice = document.getElementById("m3d-impresora");
  if (caja) { caja.innerHTML = modeloResto(r, c); i18n.traducirDOM(caja); }
  if (dice) dice.textContent = impresoraDice(c);
}
