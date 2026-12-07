// Talla: la interfaz. La misma en Mac, Windows y Linux (host-tauri, con el WebView del sistema) y en el navegador (vista previa con demo.json).
// La app manda el estado con window.Talla.estado(json); la interfaz pide cosas con host.enviar(accion, datos).
// El 3D es nuestro (ui/motor/): geometria.js arma las piezas en milímetros, armable.js dice si de verdad se pueden armar y
// visor.js las dibuja con WebGL, sin librerías.
// Las piezas de interfaz (host.js, i18n.js, tema.*, componentes.*, bienvenida.*) no se editan aquí: ver AGENTS.md → «Piezas».
(() => {
  "use strict";
  // ── Puente con la app: pieza «host-ui». host.plataforma es "mac" | "windows" | "linux" | "web" (vista previa: simular()). ──
  const host = PiezaHost.crearHost({ nombre: "talla", global: "Talla", simular: (accion, d, c) => simular(accion, d, c) });
  const NOMBRE = "Talla";
  const REPO = "talla-app/talla";
  const ENLACES = { sitio: "https://talla-app.github.io/talla/", codigo: `https://github.com/${REPO}`, comunidad: `https://github.com/${REPO}/discussions`,
    aportar: `https://github.com/${REPO}/blob/main/CONTRIBUTING.md` };
  const E = { config: {}, version: "", ias: [], ajustes: false, iniciada: false,
    recetas: [], elegida: "", receta: null, cargando: false, abierta: false, alambre: false, sinGL: false,
    vista: "proyecto",   // la columna de la derecha: "proyecto" (la ficha), "planos" o "lista" (qué comprar)
    paso: 0,             // el paso del armado que se está mirando en 3D (1 es el primero; 0, ninguno)
    // Lo de la IA: el pedido escrito, si está trabajando, lo que propuso (todavía sin guardar) y por qué se rechazó.
    // `pila`: lo que se miraba antes de cada cambio de la IA, uno encima del otro. Deshacer es volver a una receta anterior
    // (la receta es la única fuente de verdad, así que no hay nada más que restaurar).
    pedido: "", pensando: false, propuesta: null, pila: [], problemas: [], guardando: false,
    // `nuevo`: lo elegido en la pantalla de un proyecto desde cero (tipo, estilo, material, grueso, unión). null = cerrada.
    nuevo: null };
  const raiz = document.getElementById("app");
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

  // ── Idiomas: pieza «i18n». Las claves son la frase en español; el inglés, en idiomas/en.json (todo texto nuevo va ahí). ──
  const faltantes = new Set();   // pruebas/interfaz.mjs revisa que no quede nada sin traducir
  const i18n = PiezaI18n.crear({ faltantes });
  const { T, Tp } = i18n;
  let idiomaElegido = null;
  async function cargarIdioma(elegido) {
    // Lo recién elegido > ?idioma= (vista previa y pruebas) > lo guardado > el del sistema.
    if (elegido) idiomaElegido = elegido;
    await i18n.cargar(i18n.elegir({ elegido: idiomaElegido, config: E.config.idioma_ui }));
    document.documentElement.lang = i18n.idioma;
  }
  // Una cuenta con su palabra, en singular o en plural: las dos frases van enteras a idiomas/en.json.
  const cuenta = (n, una, varias) => (n === 1 ? T(una) : Tp(varias, { n }));
  // Los nombres y las descripciones de una receta vienen con sus idiomas adentro ({"es": …, "en": …}).
  const suyo = (textos) => (textos && (textos[i18n.idioma] || textos.es || textos.en)) || "";

  // Las palabras de los enums de la receta (bin/receta_formato.py). Se traducen como cualquier frase.
  const MATERIAL = { mdf: "MDF", terciado: "Terciado", pino: "Pino", nativa: "Madera nativa", acrilico: "Acrílico",
    pvc: "PVC", policarbonato: "Policarbonato", "aluminio-compuesto": "Aluminio compuesto" };
  // El tipo de objeto, en el orden de bin/receta_formato.py → CATEGORIAS. El orden es el de la lista de proyectos.
  const TIPO = { silla: "Sillas", banco: "Bancos", piso: "Pisos", sofa: "Sofás", cama: "Camas",
    mesa: "Mesas", escritorio: "Escritorios", velador: "Veladores", repisa: "Repisas", estante: "Estantes",
    mueble: "Muebles", caja: "Cajas", organizador: "Organizadores", maceta: "Maceteros", soporte: "Soportes",
    lampara: "Lámparas", reloj: "Relojes", espejo: "Espejos", letrero: "Letreros", trofeo: "Trofeos",
    juguete: "Juguetes", utensilio: "Utensilios", decoracion: "Decoración", pieza: "Piezas sueltas" };
  //: Un tipo en singular, para la ficha de un proyecto.
  const UNO = { silla: "Silla", banco: "Banco", piso: "Piso", sofa: "Sofá", cama: "Cama", mesa: "Mesa",
    escritorio: "Escritorio", velador: "Velador", repisa: "Repisa", estante: "Estante", mueble: "Mueble",
    caja: "Caja", organizador: "Organizador", maceta: "Macetero", soporte: "Soporte", lampara: "Lámpara",
    reloj: "Reloj", espejo: "Espejo", letrero: "Letrero", trofeo: "Trofeo", juguete: "Juguete",
    utensilio: "Utensilio", decoracion: "Decoración", pieza: "Pieza suelta" };
  const ESTILO = { "mid-century": "Mid-century", japandi: "Japandi", escandinavo: "Escandinavo",
    industrial: "Industrial", brutalista: "Brutalista", shaker: "Shaker", "art-deco": "Art déco", rustico: "Rústico" };
  //: Qué pide cada estilo. Son las mismas propiedades de bin/receta_formato.py → ESTILOS, dichas para quien va a elegir.
  const ESTILOS_DICE = {
    "mid-century": "Patas inclinadas y finas, esquinas bien redondeadas, madera clara a la vista y ningún adorno pegado.",
    japandi: "Líneas rectas y calmadas, esquinas apenas suavizadas, el encaje a la vista como único detalle.",
    escandinavo: "Liviano y claro: patas separadas, nada macizo, mucho aire bajo el mueble.",
    industrial: "Se ve cómo está hecho: tornillos a la vista, cantos vivos, nada tapado.",
    brutalista: "Bloques macizos, esquinas sin redondear, el peso a la vista.",
    shaker: "Sencillo y honesto: proporciones tranquilas, nada que no sirva para algo.",
    "art-deco": "Simetría, escalones y abanicos: el adorno es geométrico y va calado en la pieza.",
    rustico: "Secciones gruesas, encaje grande a la vista, nada fino ni pulido.",
  };
  const UNION = { "caja-y-espiga": "Caja y espiga", "cola-de-milano": "Cola de milano", "encaje-a-presion": "Encaje a presión",
    "ranura-y-lengueta": "Ranura y lengüeta", tarugo: "Tarugos", tornillo: "Tornillos", clavo: "Clavos", cuna: "Cuñas", pegado: "Pegado" };

  // ── Tema (sistema, claro u oscuro) y componentes (diálogos, avisos, Tu IA, actualizaciones, Acerca de) ──
  const tema = PiezaTema.crear({ guardar: (v) => { E.config.tema = v; host.enviar("config", { tema: v }); } });
  const ui = PiezaComponentes.crear({
    i18n, host, app: NOMBRE, repo: REPO, version: () => E.version, pintar, mantenerCampos: true,
    cerrar: () => { E.ajustes = false; pintar(); },   // Esc, el velo o ✕ sobre un diálogo de la app
    retener: (...a) => bv.retener(...a),               // mientras se elige el idioma, los avisos esperan
    elegirIA: (id) => { E.config.ia = id; host.enviar("config", { ia: id }); },
  });
  const toast = (frase, o) => ui.aviso(frase, o);

  // ── Bienvenida: pieza «bienvenida». El idioma siempre primero y solo en la pantalla; después, los pasos de la app. ──
  const bv = PiezaBienvenida.crear({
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

  // ── El visor 3D ───────────────────────────────────────────────────────────────────────────────────────────────────────────
  // El lienzo se crea una sola vez y se muda al DOM después de cada pintado: así el contexto de WebGL no se pierde ni se
  // acumulan contextos (el navegador tiene un tope). Si no hay WebGL, la app lo dice y sigue andando.
  const lienzo = document.createElement("canvas");
  lienzo.className = "lienzo";
  let visor = null;
  function abrirVisor() {
    if (visor || E.sinGL) return visor;
    visor = TallaVisor.crear(lienzo, { alSinGL: () => { E.sinGL = true; visor = null; } });
    return visor;
  }
  function mostrarReceta(r, { bosquejo = false } = {}) {
    const v = abrirVisor();
    if (!v || !r) return;
    E.abierta = false;
    E.alambre = bosquejo;
    v.poner(r);
    v.girar(0.6, 0.42);
    v.zoom(1);
    v.compilar(bosquejo ? 0 : 1, 0);
    v.explotar(0, 0);
    v.aparecer(1, 450);
    // Lo que trae la IA entra como bosquejo y se compila solo: primero la forma, después la pieza terminada.
    if (bosquejo) setTimeout(() => { if (E.alambre && visor) { E.alambre = false; visor.compilar(1, 1200); pintar(); } }, 800);
  }
  /**
   * Lo que la app aprendió del taller: con qué material, grueso, unión y estilo se trabaja de verdad aquí. Se escribe solo
   * cuando la persona guarda un proyecto, vive en su computador (la config de la app) y no sale a ninguna parte. No es
   * telemetría ni un perfil: es que el proyecto número diez no empiece pidiendo lo mismo que el primero.
   */
  function aprendido() {
    const c = E.config || {};
    const plancha = String(c.prefiere_plancha || "").split("x").map(Number).filter((n) => n > 0);
    return {
      tipo: TIPO[c.prefiere_tipo] ? c.prefiere_tipo : "repisa",
      estilo: ESTILO[c.prefiere_estilo] ? c.prefiere_estilo : "",
      material: MATERIAL[c.prefiere_material] ? c.prefiere_material : "mdf",
      grueso: Number(c.prefiere_grueso) > 0 ? Number(c.prefiere_grueso) : 15,
      union: UNION[c.prefiere_union] ? c.prefiere_union : "caja-y-espiga",
      plancha: plancha.length === 2 ? plancha : [1520, 2440],
      nuevo: !c.prefiere_material,
    };
  }
  /** Lo que se acaba de usar pasa a ser lo que la app espera la próxima vez. */
  function aprender(r) {
    if (!r || !r.material) return;
    const c = {
      prefiere_tipo: r.categoria, prefiere_material: r.material.tipo,
      prefiere_grueso: String(r.material.grueso), prefiere_union: r.union,
      prefiere_plancha: (r.material.plancha || []).join("x"),
    };
    if (r.estilo) c.prefiere_estilo = r.estilo;
    Object.assign(E.config, c);
    host.enviar("config", c);
  }

  /** La receta que se está mirando: la propuesta de la IA manda sobre la guardada. */
  const mirando = () => E.propuesta || E.receta;

  // ── Lo que se ve ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  function tarjeta(r) {
    const elegida = r.id === E.elegida && !E.propuesta;
    return `<button type="button" class="receta${elegida ? " elegida" : ""}" data-receta="${esc(r.id)}" aria-pressed="${elegida}">
      <span class="receta-nombre" data-sin-traducir>${esc(suyo(r.nombre))}</span>
      <span class="receta-pie" data-sin-traducir>${esc(T(MATERIAL[r.material] || r.material))}${
        r.estilo ? " · " + esc(T(ESTILO[r.estilo] || r.estilo)) : ""}</span>
      <span class="receta-pie suave" data-sin-traducir>${esc(cuenta(r.cortes, "1 pieza por cortar", "{n} piezas por cortar"))}</span>
    </button>`;
  }
  /** Los proyectos agrupados por tipo de objeto, en el orden del formato. Es la forma de encontrar algo cuando hay cuarenta. */
  function proyectos() {
    if (!E.recetas.length) return `<p class="suave">${E.cargando ? "Buscando proyectos…" : "Todavía no hay proyectos."}</p>`;
    const orden = Object.keys(TIPO);
    const grupos = new Map();
    for (const r of E.recetas) {
      const k = orden.includes(r.categoria) ? r.categoria : "pieza";
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(r);
    }
    // Un solo grupo no es una agrupación: se muestra la lista sola, sin el título que no distingue nada.
    if (grupos.size < 2) return E.recetas.map(tarjeta).join("");
    return [...grupos.entries()]
      .sort((a, b) => orden.indexOf(a[0]) - orden.indexOf(b[0]))
      .map(([k, rs]) => `<h3 class="grupo">${esc(T(TIPO[k] || k))} <span class="suave" data-sin-traducir>${rs.length}</span></h3>${
        rs.map(tarjeta).join("")}`).join("");
  }

  /** Un menú de los de la receta: la clave va al valor, la palabra se traduce. */
  function menu(id, mapa, elegido, vacio) {
    const ops = (vacio ? [["", vacio]] : []).concat(Object.entries(mapa))
      .map(([k, n]) => `<option value="${esc(k)}"${k === elegido ? " selected" : ""}>${esc(T(n))}</option>`).join("");
    return `<select id="${id}" data-sin-traducir>${ops}</select>`;
  }

  /**
   * Un proyecto nuevo desde cero. Lo que se elige acá (tipo, estilo, material, grueso, unión) NO es decoración: el tipo dice
   * cuánto peso tiene que aguantar, el material decide qué forma de fresa sirve, y el estilo trae sus propiedades de medida.
   * La fresa no se elige: la elige el motor para ese material y para esta máquina, y se le pasa a la IA ya resuelta.
   */
  function nuevo() {
    const n = E.nuevo;
    const grueso = Number(n.grueso) || 15;
    const fresa = TallaFresas.elegir(n.material, "contorno", { profundidad: grueso, grueso });
    return `<section class="pedir nuevo">
      <h2>Un proyecto nuevo</h2>
      <div class="rejilla">
        <label class="pz-campo"><span>Qué es</span>${menu("n-tipo", UNO, n.tipo)}</label>
        <label class="pz-campo"><span>Estilo</span>${menu("n-estilo", ESTILO, n.estilo, "Sin estilo")}</label>
        <label class="pz-campo"><span>Material</span>${menu("n-material", MATERIAL, n.material)}</label>
        <label class="pz-campo"><span>Grueso</span>
          <input id="n-grueso" type="number" min="0.5" max="100" step="0.5" value="${esc(String(grueso))}" data-sin-traducir></label>
        <label class="pz-campo ancho"><span>Cómo se une</span>${menu("n-union", UNION, n.union)}</label>
      </div>
      ${n.estilo ? `<p class="suave" data-sin-traducir>${esc(T(ESTILOS_DICE[n.estilo] || ""))}</p>` : ""}
      ${fresa ? `<p class="suave" data-sin-traducir>${esc(Tp("Para {material} de {g} mm, Talla va a pedir una {fresa}: {porque}",
        { material: T(MATERIAL[n.material] || n.material), g: grueso, fresa: fraseMotor(fresa.nombre),
          porque: fraseMotor(fresa.forma) }))}</p>`
        : `<p class="aviso-malo">No tengo una fresa para cortar ese grueso en ese material.</p>`}
      <label class="pz-campo"><span>Cuéntale qué quieres</span>
        <textarea id="pedido" rows="3" data-sin-traducir${E.pensando ? " disabled" : ""}
          placeholder="${esc(T("Para la entrada, que me quepan los zapatos de toda la familia"))}">${esc(E.pedido)}</textarea></label>
      <div class="pz-pie">
        <button type="button" class="pz-boton pz-principal" id="disenar"${E.pensando || !E.pedido.trim() || !fresa ? " disabled" : ""}>${
          E.pensando ? "Diseñando…" : "Diséñalo"}</button>
        <button type="button" class="pz-boton" id="cancelar-nuevo"${E.pensando ? " disabled" : ""}>Déjalo</button>
      </div>
      ${problemasIA()}
    </section>`;
  }

  function pedidor() {
    if (E.nuevo) return nuevo();
    const corrige = !!mirando();
    return `<section class="pedir">
      <div class="pz-pie no-impreso"><button type="button" class="pz-boton pz-principal ancho" id="abrir-nuevo"${
        E.pensando ? " disabled" : ""}>Haz uno nuevo</button></div>
      <h2>${corrige ? "Cámbialo con palabras" : "Diséñalo con tu IA"}</h2>
      <label class="pz-campo"><span>${corrige ? "Qué le cambiarías" : "Qué quieres hacer"}</span>
        <textarea id="pedido" rows="3" data-sin-traducir${E.pensando ? " disabled" : ""}
          placeholder="${esc(corrige ? T("Más bajo, y sin tornillos") : T("Una repisa flotante de 60 cm para libros"))}">${esc(E.pedido)}</textarea></label>
      <div class="pz-pie"><button type="button" class="pz-boton pz-principal" id="disenar"${E.pensando || !E.pedido.trim() ? " disabled" : ""}>${
        E.pensando ? "Diseñando…" : corrige ? "Cámbialo" : "Diséñalo"}</button></div>
      ${problemasIA()}
    </section>`;
  }
  function problemasIA() {
    if (!E.problemas.length) return "";
    return `<div class="problemas" role="alert">
      <p>Tu IA mandó un diseño que no se puede armar:</p>
      <ul>${E.problemas.slice(0, 6).map((x) => `<li data-sin-traducir>${esc(
        typeof x === "string" ? T(x) : fraseJunta(x))}</li>`).join("")}</ul>
      <p class="suave">Vuelve a pedírselo, con más detalle.</p></div>`;
  }
  /**
   * Las frases del motor que dicen lo mismo de varias operaciones, en una sola línea con su cuenta. Doce veces «esta caja lleva
   * alivio» no informa doce veces: informa una y tapa lo que sí hay que leer.
   * Se juntan por la frase y por sus valores sin el número de operación, que es lo único que las distingue.
   */
  function agrupar(ps) {
    const juntas = new Map();
    for (const p of ps) {
      const { n, ...resto } = p.valores || {};
      const clave = p.frase + "\u0000" + JSON.stringify(resto);
      const ya = juntas.get(clave);
      if (ya) ya.cuantas++;
      else juntas.set(clave, { ...p, valores: { ...p.valores, n: p.valores && p.valores.n }, cuantas: 1 });
    }
    return [...juntas.values()];
  }
  /** Una frase agrupada, con «(×4)» detrás cuando se repite. */
  const fraseJunta = (p) => fraseMotor(p) + (p.cuantas > 1 ? Tp(" (en {n} operaciones)", { n: p.cuantas }) : "");

  /** Una frase del motor ({frase, valores}) ya traducida, con los ids de la receta pasados a palabras. */
  function fraseMotor(p) {
    const v = { ...p.valores };
    if (v.material) v.material = T(MATERIAL[v.material] || v.material);
    return Tp(p.frase, v);
  }

  /** Los planos cotados, uno por forma distinta. Se imprimen tal cual: la hoja es A4 apaisada y la escala va en el plano. */
  function planos() {
    const r = mirando();
    const hojas = r.piezas.map((p) => {
      const m = TallaPlano.medidas(r, p);
      const e = TallaPlano.escala(m);
      // «6 huecos de 15 × 60 mm», una frase por forma distinta de hueco: en el dibujo no caben sin taparse.
      const huecos = m.formas.map((f) => {
        const medida = Tp("de {a} × {b} mm", { a: TallaPlano.medida(f.ancho), b: TallaPlano.medida(f.alto) });
        return `${cuenta(f.cuantos, "1 hueco", "{n} huecos")} ${medida}`;
      }).join("  ·  ");
      const svg = TallaPlano.svg(r, p, {
        pieza: p.id,
        huecos,
        material: `${T(MATERIAL[r.material.tipo] || r.material.tipo)} ${Tp("de {n} mm", { n: r.material.grueso })}`,
        cantidad: cuenta(p.cantidad, "1 pieza", "{n} piezas"),
        escala: Tp("Escala 1:{n}", { n: TallaPlano.medida(1 / e) }),
        real: T("Tamaño real"),
      });
      return `<figure class="hoja"><figcaption data-sin-traducir>${esc(p.id)} · ${
        esc(TallaPlano.medida(m.ancho) + " × " + TallaPlano.medida(m.alto))} mm</figcaption>${svg}</figure>`;
    }).join("");
    return `<div class="pz-pie no-impreso"><button type="button" class="pz-boton" id="imprimir">Imprime los planos</button></div>
      <div class="planos">${hojas}</div>
      <p class="aviso-corte no-impreso">Las medidas del plano salen de la misma receta que dibuja el 3D. Mídelas en la pieza
      antes de cortar la segunda.</p>`;
  }

  /** Qué comprar, con qué fresa y cuánto demora. Todo esto es un cálculo, no una medición: se dice en pantalla. */
  function listaCompra() {
    const l = TallaLista.de(mirando());
    if (!l.planchas) return `<p class="suave">${esc(l.problemas.map(fraseMotor).join(" · "))}</p>`;
    const compra = l.compra.filter((c) => c.cuanto > 0).map((c) =>
      `<li data-sin-traducir><strong>${esc(c.cuanto + " ×")}</strong> ${esc(fraseMotor(c.que))}</li>`).join("");
    const fresas = l.fresas.map((f) => `<li><strong data-sin-traducir>${esc(fraseMotor(f.nombre))}</strong>
      ${f.forma ? `<span data-sin-traducir>${esc(fraseMotor(f.forma))}</span>` : ""}
      <span class="suave" data-sin-traducir>${esc(fraseMotor(f.porque))}</span>
      ${f.corte ? `<span class="numeros" data-sin-traducir>${esc(Tp("{rpm} rpm · {avance} mm/min · baja {pasada} mm por vuelta",
        { rpm: f.corte.rpm, avance: f.corte.avance, pasada: f.corte.pasada }))}${
        f.corte.limitado ? " · " + esc(T("al tope de la máquina")) : ""}</span>` : ""}
    </li>`).join("");
    const cortar = TallaFresas.revisar(mirando());
    const noCorta = cortar.filter((p) => p.gravedad === "bloquea");
    const sobreCorte = cortar.filter((p) => p.gravedad !== "bloquea");
    const avisos = [...l.problemas.map((p) => `<p class="aviso-malo" data-sin-traducir>${esc(fraseMotor(p))}</p>`),
      ...agrupar(noCorta).map((p) => `<p class="aviso-malo" data-sin-traducir>${esc(fraseJunta(p))}</p>`)].join("");
    return `${avisos}
      <h3>Qué comprar</h3><ul class="compra lineas">${compra}</ul>
      <h3>Qué fresa y para qué</h3><ul class="compra fresas">${fresas}</ul>
      <h3>Cuánto demora</h3>
      <dl class="datos">
        <div class="dato"><dt>Cortando</dt><dd data-sin-traducir>${esc(Tp("{n} min", { n: l.tiempo.minutos }))}</dd></div>
        <div class="dato"><dt>Recorrido</dt><dd data-sin-traducir>${esc(Tp("{n} m", { n: Math.round(l.corte.largo / 100) / 10 }))}</dd></div>
        <div class="dato"><dt>Piezas</dt><dd data-sin-traducir>${esc(cuenta(l.corte.piezas, "1 pieza", "{n} piezas"))}</dd></div>
      </dl>
      ${sobreCorte.length ? `<h3>Al cortar</h3><ul class="compra lineas">${agrupar(sobreCorte).map((p) =>
        `<li data-sin-traducir>${esc(fraseJunta(p))}</li>`).join("")}</ul>` : ""}
      <p class="aviso-corte" data-sin-traducir>${esc(Tp(
        "Las fresas, las vueltas y el avance los elige Talla para este material y para una {maquina}: tuerca de hasta {d} mm y hasta {a} mm/min. Son valores de partida conservadores, no medidos en tu máquina: el primer corte va en un retazo.",
        { maquina: TallaFresas.MAQUINA.nombre, d: TallaFresas.MAQUINA.diametroMax, a: TallaFresas.MAQUINA.avanceMax }))}</p>
      <p class="aviso-corte">El tiempo es un cálculo, no una medición en tu máquina. Las planchas se cuentan por área con un
      35% de pérdida, porque todavía no acomodamos las piezas en la plancha.</p>`;
  }

  function columna() {
    const r = mirando();
    if (!r) return "";
    const pestania = (id, texto) => `<button type="button" data-vista="${id}" aria-pressed="${E.vista === id}">${texto}</button>`;
    return `<div class="pz-seg no-impreso" role="group" aria-label="Qué mirar">${
      pestania("proyecto", "Proyecto") + pestania("planos", "Planos") + pestania("lista", "Lista")}</div>
      ${E.vista === "planos" ? planos() : E.vista === "lista" ? listaCompra() : ficha()}`;
  }

  function ficha() {
    const r = mirando();
    if (!r) return "";
    const m = r.material;
    const cortes = r.piezas.reduce((a, p) => a + p.cantidad, 0);
    const vaciados = r.piezas.reduce((a, p) => a + (p.huecos || []).length * p.cantidad, 0);
    const datos = [
      ["Tipo", T(UNO[r.categoria] || r.categoria)],
      ...(r.estilo ? [["Estilo", T(ESTILO[r.estilo] || r.estilo)]] : []),
      ["Material", `${T(MATERIAL[m.tipo] || m.tipo)} ${Tp("de {n} mm", { n: m.grueso })}`],
      ["Plancha", Tp("{a} × {b} mm", { a: m.plancha[0], b: m.plancha[1] })],
      ["Unión", T(UNION[r.union] || r.union)],
      ["Por cortar", cuenta(cortes, "1 pieza", "{n} piezas")],
      ["Distintas", cuenta(r.piezas.length, "1 forma", "{n} formas")],
      ["Vaciados", cuenta(vaciados, "1 hueco", "{n} huecos")],
    ].map(([k, v]) => `<div class="dato"><dt data-sin-traducir>${esc(T(k))}</dt><dd data-sin-traducir>${esc(v)}</dd></div>`).join("");
    // Cada paso se puede tocar: el 3D muestra las piezas de ese paso saliendo, las ya puestas en su lugar y las que faltan
    // de fantasma. Es la vista explosionada, pero de a un paso. Sin WebGL no hay nada que mostrar, así que el paso no se toca
    // y tampoco se promete: queda como texto, y los pasos igual se leen.
    const pasos = (r.armado || []).map((a, i) => (E.sinGL
      ? `<li data-sin-traducir>${esc(suyo(a.texto))}</li>`
      : `<li><button type="button" class="paso" data-paso="${i + 1}"
        aria-pressed="${E.paso === i + 1}"><span data-sin-traducir>${esc(suyo(a.texto))}</span></button></li>`)).join("");
    return `<h2 data-sin-traducir>${esc(suyo(r.nombre))}</h2>
      <p class="suave" data-sin-traducir>${esc(suyo(r.descripcion))}</p>
      <dl class="datos">${datos}</dl>
      ${pasos ? `<h3>Cómo se arma</h3>${E.sinGL ? "" : `<p class="suave pista">Toca un paso para verlo en 3D.</p>`}
      <ol class="armado">${pasos}</ol>` : ""}
      ${aguanta()}
      <p class="aviso-corte">Todavía no se corta: Talla te muestra el proyecto, no el código G.</p>`;
  }

  /**
   * ¿Aguanta? Lo que mide ui/motor/resiste.js, en pantalla y con sus números: cuánto se hunde, a qué tensión trabaja y cuánto
   * aguanta el material. Se muestra el cálculo entero, no un visto bueno: un «está bien» sin números no se puede revisar.
   */
  function aguanta() {
    const r = mirando();
    const c = TallaResiste.calculo(r);
    if (!c.carga) {
      return `<h3>¿Aguanta?</h3><p class="suave" data-sin-traducir>${esc(Tp(
        "Un {tipo} no recibe peso de uso, así que no hay nada que calcular. Decir que aguanta sería inventar.",
        { tipo: T(UNO[r.categoria] || r.categoria).toLowerCase() }))}</p>`;
    }
    if (!c.tableros.length) {
      return `<h3>¿Aguanta?</h3><p class="suave">No encontré ninguna superficie que reciba el peso, así que no lo calculé.</p>`;
    }
    const malos = c.problemas.filter((p) => p.gravedad === "bloquea");
    const avisos = c.problemas.filter((p) => p.gravedad !== "bloquea");
    const filas = c.tableros.map((t) => {
      const arreglo = TallaResiste.arreglo(r, t);
      const roto = t.tension > t.admisible;
      return `<li class="resiste${roto ? " malo" : ""}">
        <strong data-sin-traducir>${esc(t.pieza)}</strong>
        <span data-sin-traducir>${esc(Tp("Con {kg} kg al medio de {luz} mm, se hunde {f} mm y trabaja a {t} MPa de los {a} que aguanta el material.",
          { kg: t.carga, luz: t.luz, f: t.flecha, t: t.tension, a: t.admisible }))}</span>
        ${t.refuerzos ? `<span class="suave" data-sin-traducir>${esc(cuenta(t.refuerzos,
          "Lo aguanta su faldón, no el tablero.", "Lo aguantan sus {n} faldones, no el tablero."))}</span>` : ""}
        ${roto && arreglo ? `<span class="suave" data-sin-traducir>${esc(Tp(
          "Para que aguante: {g} mm de grueso, o acortar la luz a {l} mm, o un faldón de canto de {f} mm de alto.",
          { g: arreglo.grueso, l: arreglo.luz, f: arreglo.faldon }))}</span>` : ""}
      </li>`;
    }).join("");
    return `<h3>¿Aguanta?</h3>
      ${malos.map((p) => `<p class="aviso-malo" data-sin-traducir>${esc(fraseMotor(p))}</p>`).join("")}
      <ul class="compra lineas">${filas}</ul>
      ${avisos.map((p) => `<p class="suave" data-sin-traducir>${esc(fraseMotor(p))}</p>`).join("")}
      <p class="aviso-corte">Esto es una viga apoyada en dos puntos con la carga al medio, con valores de manual del material
      y un factor de seguridad de cuatro. Es para frenar una barbaridad, no un cálculo de ingeniería firmado.</p>`;
  }
  function principal() {
    const r = mirando();
    return `<header class="barra"><h1 data-sin-traducir>${esc(NOMBRE)}</h1>
      <button type="button" class="pz-boton" id="abrir-ajustes">Ajustes</button></header>
      <main class="taller">
        <aside class="lista" aria-label="Proyectos">
          ${pedidor()}
          <h2>Proyectos</h2>
          ${proyectos()}
        </aside>
        <section class="escena">
          ${E.propuesta ? `<div class="propuesta">
            <p>Esto entendió tu IA. ¿Es lo que querías?</p>
            <div class="pz-pie">
              <button type="button" class="pz-boton pz-principal" id="guardar"${E.guardando ? " disabled" : ""}>${E.guardando ? "Guardando…" : "Guárdalo"}</button>
              <button type="button" class="pz-boton" id="quitar">${E.pila.length > 1 ? "Deshaz el último cambio" : "Quita este diseño"}</button>
            </div></div>` : ""}
          <div class="lienzo-caja" id="lienzo-caja">${E.sinGL ? `<p class="sin-gl">Este equipo no tiene WebGL, así que no puedo mostrar el 3D. Los planos y la lista de corte igual funcionan.</p>` : ""}
            ${E.pensando ? `<p class="pensando" role="status">Tu IA está diseñando. Esto se demora un poco.</p>` : ""}</div>
          <div class="controles">
            <button type="button" class="pz-boton" id="explotar" aria-pressed="${E.abierta}"${r ? "" : " disabled"}>${E.abierta ? "Armar" : "Abrir en el aire"}</button>
            <button type="button" class="pz-boton" id="alambre" aria-pressed="${E.alambre}"${r ? "" : " disabled"}>${E.alambre ? "Sólido" : "Bosquejo"}</button>
            <button type="button" class="pz-boton" id="al-centro"${r ? "" : " disabled"}>Al centro</button>
          </div>
        </section>
        <aside class="ficha" aria-label="Ficha del proyecto">${columna()}</aside>
      </main>`;
  }
  function ajustes() {
    const idiomas = [["es", "Español"], ["en", "English"]].map(([c, n]) =>
      `<button type="button" data-idioma="${c}" aria-pressed="${i18n.idioma === c}" lang="${c}" data-sin-traducir>${n}</button>`).join("");
    return `<h3>Idioma</h3><div class="pz-seg" role="group" aria-label="Idioma">${idiomas}</div>
      <h3>Apariencia</h3>${tema.selectorHTML()}
      <h3>Tu IA</h3>${ui.filasIA({ ias: E.ias, elegida: E.config.ia })}
      <h3>Actualizaciones</h3>${ui.filaActualizacion()}
      <h3>Acerca de</h3>${ui.acercaDe({ version: E.version, enlaces: ENLACES })}`;
  }
  function pintar() {
    if (bv.soloIdioma) {   // primer uso: el idioma, solo (sin la app detrás ni avisos)
      raiz.innerHTML = `<div class="pantalla-idioma">${bv.html()}</div>`;
      bv.enfocar();
      return;
    }
    raiz.innerHTML = principal()
      + (bv.activa ? ui.envolver(bv.html(), { id: "t-bv", sinEsc: true }) : "")
      + (E.ajustes ? ui.dialogo({ id: "t-ajustes", titulo: "Ajustes", cuerpo: ajustes(),
        pie: '<button type="button" class="pz-boton pz-principal" data-pz-cerrar>Listo</button>' }) : "")
      + ui.capas();
    const caja = document.getElementById("lienzo-caja");
    if (caja && !E.sinGL) caja.appendChild(lienzo);   // el mismo lienzo de siempre, mudado al DOM nuevo
    i18n.traducirDOM(raiz);
    ui.despuesDePintar();
  }

  // ── Lo que hace la persona ──
  function pedirDisenio() {
    const texto = E.pedido.trim();
    if (!texto || E.pensando) return;
    E.pensando = true;
    E.problemas = [];
    pintar();
    // Un proyecto nuevo manda lo que la persona eligió; con un proyecto a la vista, el pedido es una corrección sobre él.
    if (E.nuevo) {
      const n = E.nuevo;
      const grueso = Number(n.grueso) || 15;
      // La fresa la elige el motor, no la persona y menos la IA: depende del material, de la operación y de esta máquina.
      const fresa = TallaFresas.elegir(n.material, "contorno", { profundidad: grueso, grueso });
      host.enviar("recetaPedir", {
        texto, tipo: n.tipo, estilo: n.estilo || "", material: n.material, union: n.union,
        grueso: String(grueso),
        ...(fresa ? { fresa: fresa.id, pasada: String(fresa.corte.pasada) } : {}),
      });
      return;
    }
    const base = mirando();
    host.enviar("recetaPedir", base ? { texto, base: JSON.stringify(base) } : { texto });
  }
  /**
   * Mirar un paso del armado en 3D: las piezas de ese paso salen al aire, las de los pasos anteriores ya están puestas y las
   * que faltan quedan de fantasma. Tocar el mismo paso otra vez lo apaga y vuelve el proyecto armado.
   * Un paso que no nombra ninguna pieza (pegar, lijar, atornillar a la pared) muestra el proyecto entero armado: no hay nada
   * que sacar del conjunto para ese paso.
   */
  function mirarPaso(n) {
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
  function deshacer() {
    if (!E.propuesta) return;
    const antes = E.pila.pop() || { receta: null, propuesta: null };
    E.paso = 0;
    E.receta = antes.receta;
    E.propuesta = antes.propuesta;
    E.problemas = [];
    pintar();
    const r = mirando();
    if (r) mostrarReceta(r);
    if (E.sinGL) pintar();
  }
  document.addEventListener("click", async (ev) => {
    if (bv.manejarClic(ev) || ui.manejarClic(ev)) return;
    if (tema.manejarClic(ev)) return pintar();
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.id === "abrir-ajustes") { E.ajustes = true; pintar(); }
    else if (b.dataset.idioma) {
      E.config.idioma_ui = b.dataset.idioma;
      host.enviar("config", { idioma_ui: b.dataset.idioma });
      await cargarIdioma(b.dataset.idioma);
      pintar();
    } else if (b.dataset.receta) {
      if (b.dataset.receta === E.elegida && !E.propuesta) return;
      E.elegida = b.dataset.receta;
      E.propuesta = null;
      E.pila = [];
      E.problemas = [];
      E.paso = 0;
      E.cargando = true;
      pintar();
      host.enviar("recetaLeer", { id: b.dataset.receta });
    } else if (b.dataset.paso) {
      mirarPaso(Number(b.dataset.paso));
    } else if (b.dataset.vista) {
      E.vista = b.dataset.vista;
      pintar();
    } else if (b.id === "imprimir") {
      window.print();
    } else if (b.id === "abrir-nuevo") {
      // Parte de lo que la app ya sabe del taller: con qué material y qué unión se trabaja aquí.
      const a = aprendido();
      E.nuevo = { tipo: a.tipo, estilo: a.estilo, material: a.material, grueso: a.grueso, union: a.union };
      E.pedido = "";
      E.problemas = [];
      pintar();
    } else if (b.id === "cancelar-nuevo") {
      E.nuevo = null;
      E.problemas = [];
      pintar();
    } else if (b.id === "disenar") {
      pedirDisenio();
    } else if (b.id === "guardar") {
      if (!E.propuesta || E.guardando) return;
      E.guardando = true;
      pintar();
      host.enviar("recetaGuardar", { receta: JSON.stringify(E.propuesta) });
    } else if (b.id === "quitar") {
      deshacer();
    } else if (b.id === "explotar") {
      E.abierta = !E.abierta;
      E.paso = 0;
      if (visor) visor.explotar(E.abierta ? 1 : 0, 700);
      pintar();
    } else if (b.id === "alambre") {
      E.alambre = !E.alambre;
      if (visor) visor.compilar(E.alambre ? 0 : 1, 600);
      pintar();
    } else if (b.id === "al-centro") {
      if (visor) { visor.girar(0.6, 0.42); visor.zoom(1); }
    }
  });
  document.addEventListener("keydown", (ev) => {
    if (ui.manejarTecla(ev)) return;
    // ⌘/Ctrl + Enter en el pedido: diseñar sin soltar el teclado.
    if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey) && ev.target.id === "pedido") {
      ev.preventDefault();
      return pedirDisenio();
    }
    // ⌘/Ctrl + Z: deshacer el cambio de la IA, como en cualquier app.
    if ((ev.key === "z" || ev.key === "Z") && (ev.metaKey || ev.ctrlKey) && !ev.shiftKey && E.propuesta && ev.target.id !== "pedido") {
      ev.preventDefault();
      return deshacer();
    }
    bv.manejarTecla(ev);
  });
  document.addEventListener("change", (ev) => {
    const id = ev.target.id;
    if (!E.nuevo || !id || !id.startsWith("n-")) return;
    E.nuevo[id.slice(2)] = ev.target.value;
    pintar();        // cambiar el material cambia la fresa, así que esto sí se repinta
  });
  document.addEventListener("input", (ev) => {
    if (ev.target.id === "n-grueso" && E.nuevo) {
      E.nuevo.grueso = ev.target.value;
      return;        // al teclear no se repinta: se perdería el foco. El menú de material sí repinta.
    }
    if (ev.target.id !== "pedido") return;
    E.pedido = ev.target.value;
    // No se repinta al teclear (se perdería el foco): solo se prende o apaga el botón.
    const b = document.getElementById("disenar");
    if (b) b.disabled = !E.pedido.trim() || E.pensando;
  });

  // ── Lo que manda la app ──
  host.responder({
    async estado(e) {
      Object.assign(E, { config: e.config || {}, version: e.version || "" });
      await cargarIdioma();
      tema.aplicar(tema.elegir({ config: E.config.tema }));
      ui.actualizacionDisponible(e.actualizacion && e.actualizacion.hay ? e.actualizacion : null, { pintar: false });
      if (!E.iniciada) {
        E.iniciada = true;
        E.cargando = true;
        bv.abrir({ config: E.config, forzar: new URLSearchParams(location.search).has("bienvenida") });
        host.enviar("listaIA");
        host.enviar("recetasListar", {});
      }
      pintar();
    },
    recetasListas(r) {
      E.cargando = false;
      if (!r || !r.ok) { toast((r && r.error) || "No pude leer los proyectos.", { error: true }); return pintar(); }
      E.recetas = r.recetas || [];
      if (!E.elegida && E.recetas.length) {
        E.elegida = E.recetas[0].id;
        E.cargando = true;
        host.enviar("recetaLeer", { id: E.elegida });
      }
      pintar();
    },
    recetaLista(r) {
      E.cargando = false;
      if (!r || !r.ok) { toast((r && r.error) || "No pude abrir ese proyecto.", { error: true }); return pintar(); }
      E.receta = r.receta;
      pintar();            // primero el DOM, para que el lienzo esté puesto y con su tamaño
      mostrarReceta(r.receta);
      if (E.sinGL) pintar();
    },
    // La segunda capa de validación: la app ya revisó el formato (bin/receta_formato.py), aquí se revisa que las piezas encajen
    // de verdad. Una receta que no se puede armar no se dibuja ni se guarda: se dice qué le pasa y la persona vuelve a pedirla.
    recetaPedida(r) {
      E.pensando = false;
      if (!r || !r.ok) {
        E.problemas = (r && r.problemas) || [];
        toast((r && r.error) || "Tu IA no pudo con esto.", { error: true });
        return pintar();
      }
      // Un diseño de la IA se aplica solo si pasa las tres capas que quedan después del formato: que se pueda armar, que
      // aguante el peso de su tipo de objeto y que se pueda cortar con una fresa de verdad en esta máquina. Las tres
      // rechazan; las tres dicen por qué, para que el siguiente pedido lo arregle.
      const noArma = TallaArmable.revisar(r.receta);
      const noAguanta = TallaResiste.revisar(r.receta).filter((p) => p.gravedad === "bloquea");
      const noCorta = agrupar(TallaFresas.revisar(r.receta).filter((p) => p.gravedad === "bloquea"));
      const problemas = [...noArma, ...noAguanta, ...noCorta];
      if (problemas.length) {
        E.problemas = problemas;
        toast(noArma.length ? "Ese diseño no se puede armar."
          : noAguanta.length ? "Ese diseño no aguanta el peso." : "Ese diseño no se puede cortar.", { error: true });
        return pintar();
      }
      E.pila.push({ receta: E.receta, propuesta: E.propuesta });
      E.propuesta = r.receta;
      E.paso = 0;
      E.problemas = [];
      E.pedido = "";
      pintar();
      mostrarReceta(r.receta, { bosquejo: true });
      if (E.sinGL) pintar();
    },
    recetaGuardada(r) {
      E.guardando = false;
      if (!r || !r.ok) { toast((r && r.error) || "No pude guardarlo.", { error: true }); return pintar(); }
      E.receta = r.receta;
      E.elegida = r.id;
      E.propuesta = null;
      E.nuevo = null;
      E.pila = [];
      E.paso = 0;
      aprender(r.receta);      // con qué se trabaja en este taller: el próximo proyecto parte de aquí
      toast("Guardado.");
      host.enviar("recetasListar", {});
      pintar();
    },
    iaLista(r) { E.ias = (r && r.ias) || []; pintar(); },
    iaProbada: (r) => ui.iaProbada(r),
    actualizacionRevisada: (r) => ui.actualizacionRevisada(r, { pintar: !bv.soloIdioma }),
    actualizacionProgreso: (a) => ui.actualizacionProgreso(a),
    // Los menús de la app (host-mac / host-escritorio): «Ajustes…» abre Ajustes (nunca en medio de la bienvenida); «guardar»
    // (al cerrar o salir) no tiene nada pendiente aquí.
    menu(m) { if (m && m.accion === "ajustes" && !bv.activa) { E.ajustes = true; pintar(); } },
    _probar(f) { f(E); pintar(); },
    _pruebas: { ui, bv, i18n, faltantes, E, visor: () => visor },
  });

  // ── Vista previa en el navegador (datos ficticios de demo.json): c.responder("x", json) hace lo que la app ──
  let DEMO = null;
  const COMUNES = PiezaHost.simulacionesComunes();
  function simular(accion, d, c) {
    if (!DEMO) return;
    switch (accion) {
      case "listo": return c.responder("estado", DEMO);
      case "config": Object.assign(DEMO.config, d); return;
      case "recetasListar": return c.luego(150, () => c.responder("recetasListas", { ok: true, recetas: DEMO.recetas || [], rotas: [] }));
      case "recetaLeer": {
        const r = (DEMO.completas || {})[String(d.id || "")];
        return c.luego(150, () => c.responder("recetaLista", r ? { ok: true, origen: "ejemplo", receta: r }
          : { ok: false, error: "No encontré esa receta." }));
      }
      case "recetaPedir": {
        // Aquí no hay IA: la vista previa responde una receta que ya existe, para poder recorrer el flujo entero.
        const r = (DEMO.completas || {})["caja-sin-tornillos"];
        return c.luego(1200, () => c.responder("recetaPedida", r
          ? { ok: true, vueltas: 1, receta: { ...r, id: "lo-que-pediste", nombre: { es: "Lo que pediste", en: "What you asked for" } } }
          : { ok: false, error: "En la vista previa no hay IA." }));
      }
      case "recetaGuardar": {
        let r = null;
        try { r = JSON.parse(d.receta); } catch { r = null; }
        return c.luego(200, () => c.responder("recetaGuardada", r ? { ok: true, id: r.id, receta: r }
          : { ok: false, error: "Esa receta no se entiende." }));
      }
      case "listaIA": return c.responder("iaLista", { ias: DEMO.ias, elegida: DEMO.config.ia });
      default: return COMUNES[accion] ? COMUNES[accion](d, c) : undefined;
    }
  }

  async function iniciar() {
    if (host.plataforma === "web") {
      try { DEMO = await (await fetch("demo.json")).json(); } catch { DEMO = { config: {} }; }
      // ?bienvenida: el primer uso, desde el idioma.
      if (new URLSearchParams(location.search).has("bienvenida")) DEMO.config.idioma_ui = "";
    }
    host.enviar("listo");
  }
  iniciar();
})();
