// Talla, la interfaz: lo que tienes en el taller: tablas, barras, tubos y listones.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { ALFA, baja, COLORES, Cu, dibujo, dibujos, E, esc, FORMA, FORMA_DICE, grupoElegido, gruposTablas, host,
  MATERIAL, MATERIAL_EXTRA, MEDIDA, MEDIDAS_TIPICAS, mm, NO_CNC, NO_CNC_FORMA, opcion, pieTexto, T, Tp } from "./indice.js";

/** Una tabla o una barra del taller, dibujada. Una barra larga se dibuja corta: lo que hay que reconocer es su forma. */
function dibujoTengo(x) {
  if (x.que === "tabla") {
    return dibujo(`tabla:${x.material}:${x.grueso}:${x.ancho}:${x.largo}`, () => ({ cuerpos: [{ id: "t", contorno: Cu.rect(x.ancho, x.largo),
      grueso: x.grueso, pos: [0, 0, 0], material: x.material, clase: "pieza" }] }), { colores: COLORES, alfa: ALFA });
  }
  const s = Cu.seccion(x.forma, x.medidas);
  const lado = Math.max(...Cu.anchoSeccion(x.forma, x.medidas));
  return dibujo(`extra:${x.forma}:${x.material}:${x.medidas.join("x")}`, () => (s ? { cuerpos: [{ id: "x", contorno: s.contorno,
    huecos: s.huecos, grueso: Math.min(x.largo, lado * 5), pos: [0, 0, 0], rot: [-90, 0, 0], material: x.material,
    clase: "extra" }] } : null), { colores: COLORES, alfa: ALFA });
}
function filaTengo(x, i) {
  const texto = x.que === "tabla"
    ? Tp("{n} × {material} de {g} mm, de {a} × {b} mm", { n: x.cantidad, material: baja(T(MATERIAL[x.material] || x.material)),
      g: mm(x.grueso), a: mm(x.ancho), b: mm(x.largo) })
    : Tp("{n} × {forma} de {material}, de {medidas} mm y {largo} mm de largo", { n: x.cantidad, forma: baja(T(FORMA[x.forma])),
      material: baja(T(MATERIAL_EXTRA[x.material])), medidas: x.medidas.map(mm).join(" × "), largo: mm(x.largo) });
  const como = x.que === "extra" ? (x.corte === "mano" ? "Lo cortas a mano." : "No lo puedes cortar: va entero.")
    : TallaAlcanza.cabeEnMesa(x) ? "" : "Es más grande que la superficie de corte: hay que trozarla antes.";
  return `<li class="tengo-fila"><span class="tengo-dibujo" aria-hidden="true">${dibujoTengo(x)}</span>
      <span class="tengo-texto"><span data-sin-traducir>${esc(texto)}</span>${como ? `<span class="suave">${como}</span>` : ""}</span>
      <button type="button" class="pz-boton pz-plano" data-quita="${i}">Quítalo</button></li>`;
}

/**
 * Lo que hay en el taller, y cómo anotar algo más. Una tabla lleva material, grueso, ancho y largo. Lo demás (una barra, un
 * tubo, un listón) lleva su forma, de qué es, sus medidas, y CÓMO SE PUEDE CORTAR: a mano, o no se puede y va entero. La
 * tercera respuesta, «con la CNC», está a la vista y apagada, con el porqué: esta máquina no corta fierro.
 */
export function inventario() {
  const n = E.nuevo, ag = n.agrega;
  const filas = (que) => E.tengo.map((x, i) => (x.que === que ? filaTengo(x, i) : "")).join("");
  const grupos = gruposTablas(), elegido = grupoElegido(n);
  const cual = grupos.length > 1 ? `<p class="rotulo">¿Con cuáles trabajamos?</p>
      <div class="pz-chips">${grupos.map((g) => `<button type="button" class="pz-chip" data-grupo="${esc(g.clave)}"
        aria-pressed="${g === elegido}" data-sin-traducir>${esc(Tp("{material} de {g} mm", { material: T(MATERIAL[g.material] || g.material),
        g: mm(g.grueso) }))}</button>`).join("")}</div>
      <p class="suave">Si el proyecto lleva otro material, súmalo abajo, en «Otros materiales».</p>` : "";
  const lista = `<h3 class="rotulo">Tablas y retazos de plancha</h3>
      ${filas("tabla") ? `<ul class="tengo">${filas("tabla")}</ul>${cual}`
      : `<p class="suave">No anotaste ninguna tabla. La plancha se compra: es la de «Compro la plancha».</p>`}
      <h3 class="rotulo">Barras, tubos y listones</h3>
      ${filas("extra") ? `<ul class="tengo">${filas("extra")}</ul>`
      : `<p class="suave">Un fierro, un tubo, un palo de escoba. Si lo tienes, tu IA puede diseñar con eso.</p>`}`;
  if (!ag) {
    return `${lista}<div class="pz-pie agregar">
        <button type="button" class="pz-boton" id="ag-tabla"${E.tengo.length >= 12 ? " disabled" : ""}>Anota una tabla</button>
        <button type="button" class="pz-boton" id="ag-extra"${E.tengo.length >= 12 ? " disabled" : ""}>Anota una barra, un tubo o un listón</button></div>`;
  }
  const campo = (clave, texto, pista) => `<label class="pz-campo"><span>${texto}</span><input data-ag="${clave}" type="number"
      inputmode="decimal" min="0" step="any" value="${esc(String(ag[clave] ?? ""))}" placeholder="${esc(pista || "")}" data-sin-traducir></label>`;
  if (ag.que === "tabla") {
    return `${lista}<div class="agrega">
        <h3>Una tabla o un retazo de plancha</h3>
        <p class="rotulo">De qué es</p>
        <div class="pz-chips">${Object.keys(MATERIAL).map((id) => `<button type="button" class="pz-chip" data-ag-material="${id}"
          aria-pressed="${ag.material === id}">${MATERIAL[id]}</button>`).join("")}</div>
        <div class="medidas">${campo("grueso", "Grueso (mm)", "18") + campo("ancho", "Ancho (mm)", "300")
        + campo("largo", "Largo (mm)", "1200") + campo("cantidad", "Cuántas", "1")}</div>
        <p class="suave">Mide el ancho y el largo con huincha. El grueso, con pie de metro si tienes: una tabla «de 18» puede medir 17.</p>
        <div class="pz-pie"><button type="button" class="pz-boton pz-principal" id="ag-listo">Anótala</button>
          <button type="button" class="pz-boton" id="ag-fuera">Déjalo</button></div></div>`;
  }
  const formas = Object.keys(FORMA).map((id) => opcion(id, T(FORMA[id]), pieTexto(T(FORMA_DICE[id])),
    dibujo("forma:" + id, () => { const s = Cu.seccion(id, MEDIDAS_TIPICAS[id]); return { cuerpos: [{ id: "x", contorno: s.contorno,
      huecos: s.huecos, grueso: 110, pos: [0, 0, 0], rot: [-90, 0, 0], material: "acero", clase: "herraje" }] }; }),
    ag.forma === id, "data-ag-forma")).join("");
  const deQue = Object.keys(MATERIAL_EXTRA).filter((m) => Cu.MATERIALES[m].includes(ag.forma));
  const medidas = Cu.FORMAS[ag.forma].map((m, i) => campo("m" + i, MEDIDA[m], String(MEDIDAS_TIPICAS[ag.forma][i]))).join("");
  return `${lista}<div class="agrega">
      <h3>Una barra, un tubo o un listón</h3>
      <p class="rotulo">Qué forma tiene</p>
      <div class="opciones chicas">${formas}</div>
      <p class="rotulo">De qué es</p>
      <div class="pz-chips">${deQue.map((id) => `<button type="button" class="pz-chip" data-ag-material="${id}"
        aria-pressed="${ag.material === id}">${MATERIAL_EXTRA[id]}</button>`).join("")}</div>
      <div class="medidas">${medidas + campo("largo", "Largo (mm)", "1000") + campo("cantidad", "Cuántos", "1")}</div>
      <p class="rotulo">¿Cómo lo puedes cortar?</p>
      <div class="cortes" role="group" aria-label="¿Cómo lo puedes cortar?">
        <button type="button" class="corte" data-ag-corte="mano" aria-pressed="${ag.corte === "mano"}"><b>A mano</b>
          <span>Con sierra de arco, esmeril o serrucho. Talla te dice a qué largo va cada trozo.</span></button>
        <button type="button" class="corte" data-ag-corte="entero" aria-pressed="${ag.corte === "entero"}"><b>No lo puedo cortar</b>
          <span>Va entero, del largo que tiene. El diseño se adapta a ese largo.</span></button>
        <button type="button" class="corte" disabled><b>Con la CNC</b>
          <span>${NO_CNC_FORMA[ag.forma] || NO_CNC[ag.material] || NO_CNC.acero}</span></button>
      </div>
      <div class="pz-pie"><button type="button" class="pz-boton pz-principal" id="ag-listo">Anótalo</button>
        <button type="button" class="pz-boton" id="ag-fuera">Déjalo</button></div></div>`;
}
/** Lo que se está anotando, ya como una cosa del taller, o null si le falta algo o algo está fuera de rango. */
export function anotado(ag) {
  const num = (x) => (String(x ?? "").trim() === "" ? NaN : Number(String(x).replace(",", ".")));
  const cantidad = num(ag.cantidad || "1");
  const x = ag.que === "tabla"
    ? { que: "tabla", material: ag.material, grueso: num(ag.grueso), ancho: num(ag.ancho), largo: num(ag.largo), cantidad }
    : { que: "extra", forma: ag.forma, material: ag.material, medidas: Cu.FORMAS[ag.forma].map((_, i) => num(ag["m" + i])),
      largo: num(ag.largo), cantidad, corte: ag.corte };
  const limpio = TallaAlcanza.leer([x]);
  return limpio.tablas[0] || limpio.extras[0] || null;
}
export function guardarTengo() {
  const texto = JSON.stringify(E.tengo);
  E.config.tengo = texto;
  host.enviar("config", { tengo: texto });
  dibujos.forEach((_, k) => { if (k.startsWith("union:")) dibujos.delete(k); });   // el material de trabajo pudo cambiar
}

/** Lo que hay en el taller, puesto en el suelo: las tablas apiladas y las barras al lado. Es la muestra de «lo que tengo». */
export function escenaTengo() {
  const cs = [];
  let x = 0;
  for (const t of E.tengo) {
    if (t.que === "tabla") {
      const contorno = Cu.rect(t.ancho, t.largo);
      for (let i = 0; i < Math.min(t.cantidad, 6); i++) {
        cs.push({ id: "tabla", contorno, grueso: t.grueso, pos: [x, 0, i * (t.grueso + 8)], material: t.material, clase: "pieza" });
      }
      x += t.ancho + 70;
    } else {
      const s = Cu.seccion(t.forma, t.medidas);
      if (!s) continue;
      const [a, b] = Cu.anchoSeccion(t.forma, t.medidas);
      for (let i = 0; i < Math.min(t.cantidad, 6); i++) {
        cs.push({ id: "extra", contorno: s.contorno, huecos: s.huecos, grueso: t.largo, pos: [x + a / 2, 0, b / 2],
          rot: [-90, 0, 0], material: t.material, clase: "extra" });
        x += a + 30;
      }
      x += 40;
    }
  }
  return cs.length ? { material: { tipo: "pino", grueso: 18 }, cuerpos: cs } : null;
}
