// Talla, la interfaz: la mesa de diseño: los pasos, las tarjetas de cada opción, lo que se explica al mirarlas y las preguntas de la IA.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { abrirVisor, aLaVista, ALFA, alta, AVISO_VISTA, avisosMaterial, baja, barras, calcoBloque, camposReplica,
  camposRepuesto, colaFalta, COLORES, conQue, conversacion, Cu, cuantasFresas, cuenta, DESARMA, dibujo, DONDE_VA, E,
  elegidoDe, enPausa, entreDe, ES_VISTA, esc, escenaTengo, ESTILO, ESTILO_LEMA, ESTILO_OJO, ESTILOS_DICE,
  FORMA_CORTA, FORMA_ESTILO, fotoReferencia, fraseMesa, fraseMotor, frasePlana, fresaDe, fresaFalta, fresaFicha,
  gruposTablas, host, i18n, inventario, M, MATERIAL, materialEnFrase, MATERIALES_MAX, materialesParaPedir,
  MEDIDA_TIPO, mesaFalta, mirando, mm, NOTA_TIPO, opcion, otrosDe, PARA_MATERIAL, PASOS, pedirDisenio, PESO_CORTO,
  PESO_ESTILO, pieTexto, pintar, ponRelojIA, porQueFina, porQueSugiere, PREGUNTA, PREGUNTAS, problemasIA,
  reglaRepuesto, reloj, relojIA, replicaSinNombre, repuestoParaPedir, SECCION, SIN_FRESA, sugerencia, T,
  tengoParaPedir, TIPO_LEMA, Tp, trabajandoPorEtapas, UN, UNION, UNO, visor } from "./indice.js";

function opcionesDe(paso) {
  const n = E.nuevo, q = conQue(n);
  if (paso === "tipo") {
    // Primero la familia y después el tipo: 33 tarjetas juntas no se leen, y «mesa» sola no dice cuál.
    const suya = M.seccion(n.tipo), sec = M.SECCIONES[n.seccion] ? n.seccion : suya || "asientos";
    return `<div class="pz-chips familias" role="group" aria-label="Familia">${Object.keys(M.SECCIONES).map((s) =>
        `<button type="button" class="pz-chip${s === suya ? " con-elegido" : ""}" data-seccion="${s}" aria-pressed="${s === sec}">${SECCION[s]}</button>`).join("")}</div>
        ${sec === "repuestos" ? reglaRepuesto() : ""}
        <div class="opciones" role="group" aria-labelledby="mesa-titulo">${M.SECCIONES[sec].map((id) =>
        opcion(id, T(UNO[id]), pieTexto(T(TIPO_LEMA[id])), dibujo("tipo:" + id, () => M.tipo(id)), n.tipo === id)).join("")}</div>`;
  }
  if (paso === "union") {
    return `<div class="opciones" role="group" aria-labelledby="mesa-titulo">${Object.keys(UNION).map((id) => {
      const u = M.UNIONES[id];
      const pie = `<span class="opcion-pie">${barras(u.firme)}<span data-sin-traducir>${esc(T(DESARMA[u.desarma]))}</span></span>`;
      const entre = otrosDe(n)[0];
      return opcion(id, T(UNION[id]), pie, dibujo(`union:${id}:${q.material}:${q.grueso}:${entre ? entre.material + ":" + entre.grueso : ""}`,
        () => M.union(id, { material: q.material, grueso: q.grueso, ...(entre ? { entre: { material: entre.material, grueso: entre.grueso } } : {}) })), n.union === id);
    }).join("")}</div>
      ${colaFalta(n) ? `<p class="aviso-malo" data-sin-traducir>${esc(colaFalta(n))}</p>` : ""}`;
  }
  if (paso === "estilo") {
    return `<div class="opciones" role="group" aria-labelledby="mesa-titulo">${
      opcion("", T("Sin estilo fijo"), pieTexto(T("Tu IA elige las formas según lo que le pidas.")),
        dibujo("tipo:" + n.tipo, () => M.tipo(n.tipo)), !n.estilo)
      // Cada estilo va dibujado sobre el tipo de objeto elegido y armado: una repisa industrial se ve como repisa.
      + Object.keys(ESTILO).map((id) => opcion(id, T(ESTILO[id]), pieTexto(T(ESTILO_LEMA[id])),
        dibujo(`estilo:${id}:${n.tipo}`, () => M.estilo(id, n.tipo), { abre: 0 }), n.estilo === id)).join("")}</div>`;
  }
  if (paso === "material") return opcionesMaterial();
  const tengo = tengoParaPedir(n), falta = mesaFalta(n);
  return `${problemasIA()}
      ${falta ? `<p class="aviso-malo" data-sin-traducir>${esc(falta)}</p>` : ""}
      ${ES_VISTA ? AVISO_VISTA : ""}
      ${n.tipo === "repuesto" ? camposRepuesto(n) : ""}
      <label class="pz-campo"><span>Para qué es, dónde va y qué medidas importan. Es opcional.</span>
        <textarea id="pedido" rows="4" data-sin-traducir${E.pensando ? " disabled" : ""}
          placeholder="${esc(T("Para la entrada, que me quepan los zapatos de toda la familia"))}">${esc(E.pedido)}</textarea></label>
      <p class="suave">No es obligación escribir: con lo que elegiste, tu IA ya puede proponer un diseño. Después lo corriges con palabras.</p>
      ${tengo ? `<p class="suave">Talla le pasa a tu IA la lista de lo que tienes, y después revisa pieza por pieza que el diseño salga de ahí. Si no sale, no lo acepta.</p>` : ""}
      ${n.tipo === "repuesto" ? "" : camposReplica(n)}
      ${fotoReferencia(n)}
      ${calcoBloque(n)}`;
}

/** El paso del material: o se compra la plancha (tarjetas y gruesos), o se usa lo que hay en el taller (el inventario). */
function opcionesMaterial() {
  const n = E.nuevo;
  const seg = `<div class="pz-seg de-donde" role="group" aria-label="De dónde sale el material">
      <button type="button" data-con="plancha" aria-pressed="${n.con !== "tengo"}">Compro la plancha</button>
      <button type="button" data-con="tengo" aria-pressed="${n.con === "tengo"}">Uso lo que tengo</button></div>`;
  const avisos = avisosMaterial(n).map((x) => `<p class="aviso-ojo" data-sin-traducir>${esc(x)}</p>`).join("");
  const s = sugerencia(n), sirven = s ? [...s.materiales, ...s.otros] : [];
  // Con lo que hay en el taller manda lo que hay, pero la sugerencia igual se dice: así se sabe si lo que hay le va.
  if (n.con === "tengo") return seg + lineaSugerida(n, s) + avisos + inventario() + otrosMateriales(n);
  const g = Number(n.grueso) > 0 ? Number(n.grueso) : 15;
  const gruesos = M.GRUESOS[n.material] || [];
  const suGrueso = M.gruesoPara(n.tipo, n.estilo, n.material);
  // La marca de cada tarjeta: lo sugerido, y lo demás que también sirve para este tipo de objeto.
  const marca = (id) => (!s ? "" : id === s.material ? `<span class="marca si">Sugerido</span>`
    : sirven.includes(id) ? `<span class="marca">También sirve</span>` : "");
  return `${seg}${lineaSugerida(n, s)}<div class="opciones" role="group" aria-labelledby="mesa-titulo">${Object.keys(MATERIAL).map((id) =>
      opcion(id, T(MATERIAL[id]), pieTexto(T(M.MATERIALES[id].sirve)) + marca(id),
        dibujo("material:" + id, () => M.material(id, 15), { colores: COLORES, alfa: ALFA }), n.material === id)).join("")}</div>
      <h3 class="rotulo">Grueso</h3>
      <div class="pz-chips gruesos">${gruesos.map((x) => `<button type="button" class="pz-chip${x === suGrueso ? " sugerido" : ""}" data-grueso="${x}" aria-pressed="${x === g}"
        data-sin-traducir>${esc(x === suGrueso ? Tp("{n} mm · sugerido", { n: mm(x) }) : Tp("{n} mm", { n: mm(x) }))}</button>`).join("")}
        <label class="otro"><span>Otro</span><input id="n-grueso" type="number" min="0.5" max="100" step="0.5" inputmode="decimal"
          value="${gruesos.includes(g) ? "" : esc(String(g))}" placeholder="mm" data-sin-traducir></label></div>
      ${avisos}
      ${materialesParaPedir(conQue(n), otrosDe(n), n.union).fresa ? "" : `<p class="aviso-malo">No tengo una fresa para cortar ese grueso en ese material.</p>`}
      ${otrosMateriales(n)}`;
}
/**
 * Los otros materiales del proyecto: una lámpara con la base de madera y la pantalla de acrílico lleva dos. Se eligen
 * aquí, hasta MATERIALES_MAX, cada uno con para qué es (opcional), y tu IA reparte las piezas entre ellos. Con lo que hay
 * en el taller, cada uno sale de sus tablas. Lo que pasa entre dos materiales (ui/motor/muestras.js → ENTRE) se dice aquí:
 * un encaje que no tiene fresa, o una unión que no les va.
 */
function otrosMateriales(n) {
  const q = conQue(n), tengo = n.con === "tengo", lista = n.otros || [], vale = otrosDe(n);
  const todos = [{ material: q.material, grueso: q.grueso }, ...vale], gruesos = todos.map((m) => m.grueso);
  const filas = lista.map((o, i) => {
    const g = Number(o.grueso) || 0, cuenta = vale.some((v) => v.material === o.material && v.grueso === g);
    const f = cuenta ? TallaFresas.paraProyecto(o.material, g, n.union, gruesos) : null;
    const elige = tengo
      ? `<p class="otro-nombre" data-sin-traducir>${esc(Tp("Tus tablas de {material} de {g} mm", { material: baja(T(MATERIAL[o.material] || o.material)), g: mm(g) }))}</p>`
      : `<label class="pz-campo"><span>Material</span><select data-otro-material="${i}" data-sin-traducir>${Object.keys(MATERIAL).map((id) =>
          `<option value="${id}"${id === o.material ? " selected" : ""}>${esc(T(MATERIAL[id]))}</option>`).join("")}</select></label>
          <label class="pz-campo"><span>Grueso</span><select data-otro-grueso="${i}" data-sin-traducir>${[...new Set([...(M.GRUESOS[o.material] || []), g])].sort((a, b) => a - b).map((x) =>
          `<option value="${x}"${x === g ? " selected" : ""}>${esc(Tp("{n} mm", { n: mm(x) }))}</option>`).join("")}</select></label>`;
    const dice = cuenta ? (f ? `<p class="suave" data-sin-traducir>${esc(Tp("Talla lo corta con una {fresa}.", { fresa: baja(fraseMotor(f.nombre)) }))}</p>`
      : `<p class="aviso-malo">No tengo una fresa para cortar ese grueso en ese material.</p>`)
      : `<p class="aviso-ojo">${tengo && !gruposTablas().some((x) => x.material === o.material && Number(x.grueso) === g)
        ? "No tienes tablas de este material. Con «Uso lo que tengo», cada material sale de tus tablas."
        : "Es el mismo material y el mismo grueso de otro de este proyecto: no se suma."}</p>`;
    return `<li class="otro-material">${elige}
        <label class="pz-campo otro-para"><span>Para qué es. Es opcional.</span><input type="text" data-otro-para="${i}" maxlength="${PARA_MATERIAL}"
          value="${esc(o.para || "")}" placeholder="${esc(T("la pantalla"))}" autocomplete="off" data-sin-traducir></label>
        ${dice}
        <button type="button" class="pz-boton pz-plano" data-otro-quita="${i}">Quítalo</button></li>`;
  }).join("");
  const usados = new Set([`${q.material}|${q.grueso}`, ...lista.map((o) => `${o.material}|${Number(o.grueso) || 0}`)]);
  const grupos = tengo ? gruposTablas().filter((g) => !usados.has(`${g.material}|${Number(g.grueso)}`)) : [];
  const lleno = lista.length >= MATERIALES_MAX;
  const suma = tengo
    ? (grupos.length && !lleno ? `<div class="pz-chips">${grupos.map((g) => `<button type="button" class="pz-chip" data-otro-grupo="${esc(g.clave)}"
          data-sin-traducir>${esc(Tp("Suma tus tablas de {material} de {g} mm", { material: baja(T(MATERIAL[g.material] || g.material)), g: mm(g.grueso) }))}</button>`).join("")}</div>`
      : lista.length ? "" : `<p class="suave">Para sumar otro material, anota arriba sus tablas.</p>`)
    : `<button type="button" class="pz-boton" id="otro-suma"${lleno ? " disabled" : ""}>Suma otro material</button>`;
  const entre = entreDe(todos, n.union);
  return `<section class="otros-materiales" aria-labelledby="otros-titulo">
      <h3 class="rotulo" id="otros-titulo">Otros materiales. Son opcionales.</h3>
      <p class="suave" data-sin-traducir>${esc(Tp("Una lámpara con la base de madera y la pantalla de acrílico lleva dos materiales. Súmalos aquí, hasta {n} más, y tu IA decide qué pieza va en cada uno.", { n: MATERIALES_MAX }))}</p>
      ${filas ? `<ul class="otros">${filas}</ul>` : ""}
      ${suma}
      ${entre.map((x) => `<p class="${x.gravedad === "bloquea" ? "aviso-malo" : "aviso-ojo"}" data-sin-traducir>${esc(x.texto)}</p>`).join("")}
      ${entre.some((x) => x.noEntra) ? `<p class="suave">Tu IA lo sabe, y no va a diseñar ese encaje.</p>` : ""}
    </section>`;
}
/** La sugerencia de material y grueso, arriba de las tarjetas, con su porqué y un botón para tomarla. */
function lineaSugerida(n, s) {
  if (!s || !s.grueso) return "";
  const q = conQue(n), igual = q.material === s.material && q.grueso === s.grueso;
  const valores = { un: T(UN[n.tipo]), estilo: n.estilo ? baja(T(ESTILO[n.estilo])) : "", material: baja(T(MATERIAL[s.material])), g: mm(s.grueso) };
  const texto = n.estilo ? Tp("Para {un} de estilo {estilo}, Talla sugiere {material} de {g} mm.", valores)
    : Tp("Para {un}, Talla sugiere {material} de {g} mm.", valores);
  const porque = porQueSugiere(n, s);
  return `<div class="sugerencia"><div><p class="rotulo">Talla sugiere</p>
        <p data-sin-traducir>${esc(texto)}${porque ? ` <span class="suave">${esc(porque)}</span>` : ""}</p></div>
      ${igual ? `<span class="marca si">Es lo que tienes elegido</span>`
      : `<button type="button" class="pz-boton" id="usar-sugerido">Usa lo sugerido</button>`}</div>`;
}

/** La muestra que va al 3D para lo que se está mirando en la mesa. */
function muestraDe(paso, id) {
  const n = E.nuevo, q = conQue(n);
  if (paso === "tipo") return M.tipo(id);
  if (paso === "material") return id === "@tengo" ? escenaTengo() || M.material(q.material, q.grueso) : M.material(id, q.grueso);
  if (paso === "union") {
    const entre = otrosDe(n)[0];
    return M.union(id, { material: q.material, grueso: q.grueso, ...(entre ? { entre: { material: entre.material, grueso: entre.grueso } } : {}) });
  }
  if (paso === "estilo" && id) return M.estilo(id, n.tipo, { material: q.material });
  // En el último paso se ve lo elegido junto: el tipo con su estilo y en su material, si ya hay estilo.
  if (paso === "pedido" && n.estilo) return M.estilo(n.estilo, n.tipo, { material: q.material });
  return M.tipo(n.tipo);
}

/**
 * La explicación de una opción: qué es, cómo queda, qué pide y qué ojo hay que tener. Se muestra para la tarjeta que se
 * está mirando (con el puntero o con el foco), no solo para la elegida: se entiende ANTES de elegir.
 */
function explica(paso, id) {
  const n = E.nuevo, q = conQue(n);
  const fila = (k, v) => (v ? `<div><dt>${k}</dt><dd data-sin-traducir>${esc(v)}</dd></div>` : "");
  const cabeza = (rotulo, nombre) => `<p class="rotulo">${rotulo}</p><h3 data-sin-traducir>${esc(nombre)}</h3>`;
  if (paso === "tipo") {
    const c = TallaResiste.CARGAS[id];
    const peso = !c ? T("No recibe peso de uso, así que Talla no calcula si aguanta.")
      : c.punto ? Tp("Talla lo calcula con {kg} kg al medio: {que}.", { kg: c.punto / 10, que: T(c.que) })
        : Tp("Talla lo calcula con {kg} kg por cada metro: {que}.", { kg: c.metro / 10, que: T(c.que) });
    // La ficha del tipo (ui/motor/muestras.js → PERFILES): lo que mide normalmente, dónde va y en qué se hace bien.
    const p = M.PERFILES[id] || { medidas: {}, materiales: [], grueso: [0, 0], cuelga: "", intemperie: false };
    const medidas = Object.entries(p.medidas).map(([k, v]) => Tp(MEDIDA_TIPO[k], { a: mm(v[0]), b: mm(v[1]) })).join(" · ");
    const vaBien = p.materiales.length ? Tp("{lista}, de {a} a {b} mm de grueso", { lista: alta(p.materiales.map((x) => baja(T(MATERIAL[x]))).join(", ")),
      a: mm(p.grueso[0]), b: mm(p.grueso[1]) }) : "";
    return `${cabeza("Tipo de objeto", T(UNO[id] || id))}
        <dl class="porque">${fila("Qué es", TIPO_LEMA[id] ? T(TIPO_LEMA[id]) + "." : "")}${fila("Medidas usuales", alta(medidas))}
          ${fila("Dónde va", p.cuelga ? T(DONDE_VA[p.cuelga]) : p.intemperie ? T(DONDE_VA.intemperie) : "")}
          ${fila("Va bien en", vaBien)}${fila("Cuánto aguanta", peso)}${fila("Ojo", NOTA_TIPO[id] ? T(NOTA_TIPO[id]) : "")}</dl>
        <p class="suave">El tipo no es una etiqueta: de ahí salen las medidas usuales que recibe tu IA, el material que Talla sugiere y el peso con que revisa el diseño.</p>`;
  }
  if (paso === "material" && id === "@tengo") {
    const g = q.grupo;
    return `${cabeza("Material", T("Lo que tienes en el taller"))}
        <dl class="porque">
          ${fila("Con qué se trabaja", g ? Tp("Con tus tablas de {material} de {g} mm.", { material: baja(T(MATERIAL[g.material] || g.material)), g: mm(g.grueso) })
          : Tp("Con una plancha comprada de {material} de {g} mm, más lo que anotaste.", { material: baja(T(MATERIAL[q.material] || q.material)), g: mm(q.grueso) }))}
          ${fila("Qué hace Talla", T("Le pasa la lista a tu IA y después acomoda cada pieza en tus tablas, una por una. Un diseño que no sale de ahí no se acepta."))}
          ${fila("Ojo", TallaFresas.MAQUINA.areaMedida
          ? Tp("Tu superficie de corte es de {a} × {b} mm. Una tabla más grande hay que trozarla antes de ponerla.", { a: TallaAlcanza.MESA[0], b: TallaAlcanza.MESA[1] })
          : Tp("La superficie de corte se cuenta de {a} × {b} mm, la nominal de una 6090. No está medida en tu máquina: mídela en Ajustes.", { a: TallaAlcanza.MESA[0], b: TallaAlcanza.MESA[1] }))}
        </dl>`;
  }
  if (paso === "material") {
    const m = M.MATERIALES[id] || {};
    const f = fresaDe({ material: id, grueso: q.grueso, union: n.union });
    return `${cabeza("Material", `${T(MATERIAL[id] || id)} ${Tp("de {n} mm", { n: mm(q.grueso) })}`)}
        <dl class="porque">${fila("Qué es", T(m.es || ""))}${fila("Para qué sirve", T(m.sirve || ""))}${fila("Ojo", T(m.ojo || ""))}
        </dl>
        ${f ? fresaFicha(f, "Talla lo corta con") : SIN_FRESA}
        <p class="suave">La fresa no la eliges tú ni tu IA: la elige Talla para este material y para esta máquina.</p>`;
  }
  if (paso === "union") {
    const u = M.UNIONES[id] || {};
    return `${cabeza("Unión", T(UNION[id] || id))}
        <p class="medidor">${barras(u.firme)}<span data-sin-traducir>${esc(Tp("Firmeza {n} de 3", { n: u.firme }))}</span>
          <span class="punto" aria-hidden="true">·</span><span data-sin-traducir>${esc(T(DESARMA[u.desarma] || ""))}</span></p>
        <dl class="porque">${fila("Qué es", T(u.es || ""))}${fila("Cómo queda", T(u.queda || ""))}
          ${fila("Qué necesitas", T(u.pide || ""))}${fila("Ojo", T(u.ojo || ""))}</dl>
        <p class="suave pista-muestra">${E.sinGL ? "" : "Toca la muestra para armarla y abrirla."}</p>`;
  }
  if (paso === "estilo") {
    if (!id || !M.ESTILOS[id]) return `${cabeza("Estilo", T("Sin estilo fijo"))}
        <dl class="porque">${fila("Qué es", T("Tu IA elige las formas según lo que le pidas."))}</dl>`;
    const e = M.ESTILOS[id], familia = M.familia(n.tipo), rasgos = M.rasgos(id);
    // Las patas del estilo solo se nombran donde hay algo que apoyar: en un reloj o una lámpara no dicen nada.
    const apoyo = familia === "mueble" ? "Patas" : familia === "pared" || familia === "caja" ? "Patas o apoyos" : "";
    // Con este estilo, qué material le va a ESTE tipo de objeto: lo mismo que después sugiere el paso del material.
    const s = M.sugiere(n.tipo, id);
    const sugiere = s && s.grueso ? alta(Tp("{material} de {g} mm.", { material: baja(T(MATERIAL[s.material])), g: mm(s.grueso) }))
      + (porQueSugiere({ ...n, estilo: id }, s) ? " " + porQueSugiere({ ...n, estilo: id }, s) : "") : "";
    // Arriba, lo que se lee de un vistazo: los rasgos en etiquetas y el material que le va. El detalle queda abajo.
    const rasgosCortos = [T(FORMA_CORTA[rasgos.forma]), T(PESO_CORTO[rasgos.peso]),
      Tp("Esquinas de {a} a {b} mm", { a: mm(e.radio[0]), b: mm(e.radio[1]) }), Tp("Canto {canto}", { canto: T(e.canto) }),
      T(e.junta ? "Encaje a la vista" : "Encaje escondido")];
    return `${cabeza("Estilo", T(ESTILO[id]))}
        <ul class="rasgos" aria-label="Rasgos del estilo">${rasgosCortos.map((x) => `<li data-sin-traducir>${esc(x)}</li>`).join("")}</ul>
        ${sugiere ? `<p class="sugiere-linea"><span class="rotulo">Talla sugiere</span> <span data-sin-traducir>${esc(sugiere)}</span></p>` : ""}
        <p class="dice" data-sin-traducir>${esc(T(ESTILOS_DICE[id]))}</p>
        <p class="rotulo" data-sin-traducir>${esc(Tp("Lo que le pone a {un}", { un: T(UN[n.tipo] || n.tipo) }))}</p>
        <dl class="porque">${fila("Formas", T(FORMA_ESTILO[rasgos.forma]))}
          ${fila("Esquinas", e.radio[1] <= 4 ? Tp("De {a} a {b} mm de radio: casi sin redondear", { a: mm(e.radio[0]), b: mm(e.radio[1]) })
          : Tp("Redondeadas de {a} a {b} mm", { a: mm(e.radio[0]), b: mm(e.radio[1]) }))}
          ${fila("Peso", T(PESO_ESTILO[rasgos.peso]))}
          ${apoyo ? fila(apoyo, alta(T(e.patas))) : ""}${fila("Canto", alta(T(e.canto)))}
          ${fila("El encaje", T(e.junta ? "Se ve a propósito: es parte del diseño." : "Queda escondido."))}
          ${ESTILO_OJO[id] ? fila("Ojo", T(ESTILO_OJO[id])) : ""}</dl>
        <p class="rotulo">Con qué material</p>
        <dl class="porque">${fila("Va bien en", alta(e.materiales.map((x) => baja(T(MATERIAL[x] || x))).join(", ")))}</dl>
        <p class="suave" data-sin-traducir>${esc(Tp("Estas reglas van escritas, con sus medidas, en el pedido a tu IA. La muestra es {un} con este estilo: no es tu diseño.",
        { un: T(UN[n.tipo] || n.tipo) }))}</p>`;
  }
  const otros = otrosDe(n), f = materialesParaPedir(q, otros, n.union).fresa;
  const entre = entreDe([{ material: q.material, grueso: q.grueso }, ...otros], n.union).map((x) => x.texto);
  return `${cabeza("Tu pedido", T(UNO[n.tipo] || n.tipo))}
      <dl class="porque">
        ${fila("Material", [q.grupo ? Tp("Tus tablas de {material} de {g} mm", { material: baja(T(MATERIAL[q.material] || q.material)), g: mm(q.grueso) })
        : `${T(MATERIAL[q.material] || q.material)} ${Tp("de {n} mm", { n: mm(q.grueso) })}`, ...otros.map((o) => materialEnFrase(o.material, o.grueso))].join(", "))}
        ${fila("Unión", T(UNION[n.union] || n.union))}
        ${fila("Estilo", n.estilo ? `${T(ESTILO[n.estilo])}: ${baja(T(ESTILO_LEMA[n.estilo]))}` : T("Sin estilo fijo"))}
        ${fila("Ojo", [...avisosMaterial(n), ...entre].join(" "))}
      </dl>
      ${f ? fresaFicha({ id: f.id, nombre: f.nombre, corte: f.corte }, "Fresa") : SIN_FRESA}
      ${porQueFina(q, f, otros) ? `<p class="aviso-ojo" data-sin-traducir>${esc(porQueFina(q, f, otros))}</p>${cuantasFresas()}` : ""}
      <p class="suave">${tengoParaPedir(n)
      ? "Tu IA manda un diseño y Talla lo revisa antes de mostrártelo: que se arme, que aguante, que se pueda cortar y que salga de lo que tienes."
      : "Tu IA manda un diseño y Talla lo revisa antes de mostrártelo: que se arme, que aguante y que se pueda cortar."}</p>`;
}

/**
 * Muestra una opción en la explicación y en el 3D, sin repintar la pantalla: así pasar el puntero por las tarjetas no bota
 * el foco ni parpadea. La misma opción dos veces seguidas no hace nada.
 */
export const mirada = { clave: "", reloj: 0 };
export function mesaMostrar(id, conTexto) {
  const n = E.nuevo;
  if (!n) return;
  const paso = n.paso, q = conQue(n);
  const clave = [paso, id, q.material, q.grueso, n.tipo, n.estilo, n.con, E.tengo.length, E.sinGL].join("|");
  if (clave === mirada.clave) return;
  mirada.clave = clave;
  const texto = document.getElementById("explica-texto");
  if (texto && conTexto) {
    texto.innerHTML = explica(paso, id);
    i18n.traducirDOM(texto);
  }
  let r = null;
  try { r = muestraDe(paso, id); } catch { r = null; }
  const plano = document.getElementById("muestra-svg");
  if (plano) {      // sin WebGL: el mismo conjunto, dibujado en líneas
    plano.innerHTML = r ? TallaDibujo.svg(Cu.de(r), { abre: 1, fijo: true, colores: COLORES, alfa: ALFA }) : "";
    return;
  }
  const v = abrirVisor();
  if (!v || !r) return;
  clearTimeout(mirada.reloj);
  v.poner(r);
  v.fijar(null);                      // en la mesa no se conversa: ninguna pieza queda encendida
  v.girar(0.62, 0.5);
  v.zoom(1);
  v.compilar(1, 0);
  v.aparecer(1, 0);
  v.recorrido(0);
  // Una unión se abre sola, una vez: se ve cómo entra una pieza en la otra. Lo demás se presenta con una vuelta lenta.
  if (paso === "union" || (paso === "material" && id !== "@tengo")) {
    mirada.reloj = setTimeout(() => { if (visor && E.nuevo) visor.explotar(1, 1000); }, 260);
  } else v.orbitar(0.5);
}

export function mesa() {
  const n = E.nuevo, paso = n.paso, i = PASOS.indexOf(paso);
  const q = conQue(n), ultimo = paso === "pedido";
  // Mientras se leen las fotos de referencia no se pide: el pedido saldría sin ellas.
  // «Siguiente» se apaga solo por un material sin fresa, que se arregla en este mismo paso. «Diséñalo», por todo lo que
  // falta para pedir, y el último paso dice qué es.
  const listo = !(ultimo ? mesaFalta(n) : fresaFalta(n)) && !n.fotoLee && !n.calcoLee;
  return `<main class="mesa" aria-label="Un proyecto nuevo">
      <div class="mesa-cabeza">
        <button type="button" class="pz-boton pz-plano" id="cancelar-nuevo"${E.pensando ? " disabled" : ""}>Volver al taller</button>
        <ol class="migas" aria-label="Pasos">${PASOS.map((p, k) => `<li${k === i ? ' aria-current="step"' : k < i ? ' class="hecho"' : ""}></li>`).join("")}</ol>
        <p class="rotulo" data-sin-traducir>${esc(Tp("Paso {n} de {total}", { n: i + 1, total: PASOS.length }))}</p>
      </div>
      <p class="frase" data-sin-traducir>${fraseMesa()}</p>
      ${E.pensando || (enPausa() && ultimo) ? trabajando() : ultimo && n.preguntas ? preguntasHtml(n.preguntas) : `<div class="mesa-cuerpo">
        <section class="mesa-opciones">
          <h2 id="mesa-titulo">${PREGUNTA[paso]}</h2>
          ${opcionesDe(paso)}
        </section>
        <aside class="explica" aria-live="polite">
          <div class="muestra" id="lienzo-caja">${E.sinGL ? `<div class="muestra-svg" id="muestra-svg"></div>` : ""}</div>
          <div id="explica-texto">${explica(paso, elegidoDe(paso))}</div>
        </aside>
      </div>`}
      <div class="mesa-pie">
        <button type="button" class="pz-boton" id="mesa-atras"${i === 0 || E.pensando ? " disabled" : ""}>Atrás</button>
        ${ultimo ? `<button type="button" class="pz-boton pz-principal${E.pensando ? " anda" : ""}" id="disenar"${E.pensando || !listo || n.preguntas ? " disabled" : ""}>${
          E.pensando ? "Diseñando…" : "Diséñalo"}</button>`
        : `<button type="button" class="pz-boton pz-principal" id="mesa-sigue"${listo || paso === "tipo" ? "" : " disabled"}>Siguiente</button>`}
      </div>
    </main>`;
}
/**
 * Antes de diseñar, lo que tu IA quiere saber: mientras lee el pedido, y después sus preguntas, cada una con sus opciones y
 * un campo para responder con palabras. Las preguntas son texto de la IA: van con esc() y data-sin-traducir.
 */
function preguntasHtml(pq) {
  if (pq.estado === "lee") return `<section class="preguntas" aria-live="polite">
      <h2 id="mesa-titulo">Antes de diseñar</h2>
      <p>Tu IA lee tu pedido por si le falta algo que cambia la forma: cómo se para, dónde va la luz, cuántas partes tiene. Si no le falta nada, diseña de una.</p>
      <p class="suave" id="preguntas-lleva" data-sin-traducir>${esc(Tp("Lleva {t}", { t: reloj(Math.round((Date.now() - pq.desde) / 1000)) }))}</p>
      <div class="pz-pie"><button type="button" class="pz-boton" id="preguntas-saltar">Diseña sin preguntas</button></div>
    </section>`;
  const filas = pq.lista.map((x, i) => `<fieldset class="pregunta"><legend data-sin-traducir>${esc(x.pregunta)}</legend>
        ${x.opciones.length ? `<div class="pz-chips">${x.opciones.map((o, k) => `<button type="button" class="pz-chip" data-preg="${i}"
          data-opcion="${k}" aria-pressed="${pq.elegidas[i] === k}" data-sin-traducir>${esc(o)}</button>`).join("")}</div>` : ""}
        <label class="pz-campo"><span>${x.opciones.length ? "O dilo con tus palabras" : "Tu respuesta"}</span>
          <input type="text" data-preg-texto="${i}" maxlength="${PREGUNTAS.respuesta}" value="${esc(pq.otras[i])}" data-sin-traducir></label>
      </fieldset>`).join("");
  return `<section class="preguntas">
      <h2 id="mesa-titulo">Antes de diseñar, tu IA quiere saber esto</h2>
      ${pq.ejemplo ? `<p class="aviso-vista">Aquí no hay IA: estas preguntas son de ejemplo. En la app, tu IA pregunta solo lo que le falta para tu diseño.</p>` : ""}
      ${filas}
      <p class="suave">Lo que respondas va a tu pedido, con tus palabras. Lo que no respondas, lo decide tu IA.</p>
      <div class="pz-pie"><button type="button" class="pz-boton pz-principal" id="preguntas-sigue">Diseña con estas respuestas</button>
        <button type="button" class="pz-boton" id="preguntas-saltar">Diseña sin responder</button></div>
    </section>`;
}
/** Las preguntas como llegan, con los topes de PREGUNTAS. Lo que no tiene esa forma se bota. */
export const preguntasLeidas = (xs) => (Array.isArray(xs) ? xs : []).slice(0, PREGUNTAS.cuantas)
  .filter((x) => x && typeof x.pregunta === "string" && x.pregunta.trim() && x.pregunta.length <= PREGUNTAS.largo)
  .map((x) => ({ pregunta: x.pregunta.trim(), opciones: (Array.isArray(x.opciones) ? x.opciones : [])
    .filter((o) => typeof o === "string" && o.trim() && o.length <= PREGUNTAS.opcion).slice(0, PREGUNTAS.opciones).map((o) => o.trim()) }));
/**
 * «Diséñalo» en la mesa: primero tu IA lee el pedido y pregunta lo que le falta (cómo se para, dónde va la luz). Una
 * lámpara de mesa llegó con patas porque nadie le preguntó a la persona. Sin preguntas, el diseño parte de una.
 */
export function preguntarAntes() {
  const n = E.nuevo;
  if (!n || E.pensando || n.preguntas || n.fotoLee || n.calcoLee) return;
  const q = conQue(n);
  if (mesaFalta(n)) return pedirDisenio();        // pedirDisenio dice por qué no se puede
  if (replicaSinNombre(n)) return;
  const escrito = E.pedido.trim();
  const mats = materialesParaPedir(q, otrosDe(n), n.union).texto;
  const datos = { texto: escrito.length >= 3 ? escrito : frasePlana(), tipo: n.tipo, estilo: n.estilo || "", material: q.material,
    union: n.union, grueso: String(q.grueso), ...(mats ? { materiales: mats } : {}), ...repuestoParaPedir(n) };
  n.preguntas = { estado: "lee", desde: Date.now(), datos };
  clearInterval(relojIA);
  ponRelojIA(setInterval(marcarPreguntas, 1000));
  host.enviar("recetaPreguntas", datos);
  pintar();
  aLaVista(".preguntas");
}
function marcarPreguntas() {
  const pq = E.nuevo && E.nuevo.preguntas, el = document.getElementById("preguntas-lleva");
  if (!pq || pq.estado !== "lee") return clearInterval(relojIA);
  if (el) el.textContent = Tp("Lleva {t}", { t: reloj(Math.round((Date.now() - pq.desde) / 1000)) });
}
/** Diseña con lo respondido (`con`) o sin responder. Lo respondido va al final del pedido, con las palabras de la persona. */
export function responderPreguntas(con) {
  const n = E.nuevo, pq = n && n.preguntas;
  if (!pq || E.pensando) return;
  clearInterval(relojIA);
  const dichas = con && pq.estado === "listas" ? pq.lista.map((x, i) => {
    const r = [pq.elegidas[i] >= 0 ? x.opciones[pq.elegidas[i]] : "", pq.otras[i].trim()].filter(Boolean).join(". ");
    return r ? `- ${x.pregunta} ${r}` : "";
  }).filter(Boolean) : [];
  n.preguntas = null;
  pedirDisenio(dichas.length ? `${T("Lo que respondí a tus preguntas:")}\n${dichas.join("\n")}` : "");
}

/**
 * La espera de un diseño, en el cuerpo entero de la mesa. Un recuadro chico en una esquina no alcanza: quien aprieta
 * «Diséñalo» tiene que ver al tiro que el pedido partió, cuánto lleva y qué viene. En la vista previa no hay IA, y se dice.
 */
function trabajando() {
  if (E.etapas) return trabajandoPorEtapas();
  return `<section class="trabajando" id="trabajando">
      <canvas class="lluvia" id="lluvia" aria-hidden="true"></canvas>
      <div class="trabajando-caja">
        <p class="rotulo">Trabajando</p>
        <h2 id="mesa-titulo" class="pensando-titulo" role="status">${E.corrige ? "Tu IA está corrigiendo el diseño"
        : ES_VISTA ? "Trayendo un diseño de ejemplo" : "Tu IA está diseñando"}</h2>
        <p class="reloj" id="lleva" aria-hidden="true" data-sin-traducir></p>
        <ol class="etapas">
          <li class="hecho">Tu pedido ya partió.</li>
          ${E.corrige ? `<li class="hecho">Tu IA dibujó las piezas.</li>
          <li class="hecho" data-sin-traducir>${esc(cuenta(E.corrige, "Talla lo revisó y encontró 1 cosa que no calza.", "Talla lo revisó y encontró {n} cosas que no calzan."))}</li>
          <li class="ahora">Tu IA lo está corrigiendo. Son varios minutos más.</li>
          <li>Talla lo revisa de nuevo.</li>`
        : `<li class="ahora">${ES_VISTA ? "La vista previa busca un ejemplo: aquí no hay IA." : "Tu IA dibuja las piezas. Demora varios minutos, a veces más de 5."}</li>
          <li>Talla revisa que se arme, que aguante y que se pueda cortar.</li>`}
        </ol>
        <p class="suave">Deja Talla abierta. El diseño aparece aquí solo cuando llega.</p>
      </div>
    </section>`;
}
export function irAPaso(paso) {
  const n = E.nuevo;
  if (!n || !PASOS.includes(paso) || E.pensando) return;
  n.paso = paso;
  n.agrega = null;
  n.preguntas = null;
  if (paso === "tipo") n.seccion = M.seccion(n.tipo);     // se vuelve a la familia de lo elegido, con su tarjeta marcada
  pintar();
  const titulo = document.getElementById("mesa-titulo");
  if (titulo && titulo.scrollIntoView) titulo.scrollIntoView({ block: "nearest" });
}

export function pedidor() {
  const r = mirando();
  const arriba = `<div class="pz-pie dos no-impreso"><button type="button" class="pz-boton pz-principal ancho" id="abrir-nuevo"${
      E.pensando ? " disabled" : ""}>Haz uno nuevo</button>
        <button type="button" class="pz-boton ancho" id="abrir-galeria"${E.pensando ? " disabled" : ""}>Mira los de la comunidad</button></div>`;
  // Con un diseño a la vista, aquí se conversa con la IA sobre él: una pregunta nunca cambia el diseño.
  if (r) return `<section class="pedir">${arriba}${conversacion(r)}${problemasIA()}</section>`;
  return `<section class="pedir">${arriba}
      <h2>Diséñalo con tu IA</h2>
      <label class="pz-campo"><span>Qué quieres hacer</span>
        <textarea id="pedido" rows="3" data-sin-traducir${E.pensando ? " disabled" : ""}
          placeholder="${esc(T("Una repisa flotante de 60 cm para libros"))}">${esc(E.pedido)}</textarea></label>
      <div class="pz-pie"><button type="button" class="pz-boton pz-principal${E.pensando ? " anda" : ""}" id="disenar"${E.pensando ? " disabled" : ""}>${
      E.pensando ? "Diseñando…" : "Diséñalo"}</button></div>
      ${ES_VISTA ? AVISO_VISTA : ""}
      ${problemasIA()}
    </section>`;
}
