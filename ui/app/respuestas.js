// Talla, la interfaz: lo que manda la app: cada respuesta del host (window.Talla).
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { abrirProyecto, aLaVista, anotarLecciones, aprender, arreglarLlegada, BASE64, bv, calcoDe, cambioListo,
  cambiosLeidos, cargarIdioma, charlas, cobros, corregidas, corregirConIA, corregirLoVisto, E, esResumen,
  etapaLlega, faltantes, FOTO_CHICA, fraseParaIA, hojasDe, host, i18n, ID_OBRA, limpioReplica, llegaDisenio,
  marcarEspera, mirada, miradaLeida, mirando, mirandoAhora, modelos, mostrarReceta, paraIA, pedidosHechos,
  pedirDisenio, pedirFotos, pendientes, pintar, planDe, ponerFotos, ponMiraEnVista, ponMirandoAhora, ponRelojIA,
  preguntasLeidas, relojBusca, relojCharla, relojIA, REPLICA, revisarDisenio, seguirEtapas, sim, T, tema, toast,
  traerComunidad, ui, ultimaBusqueda, ultimaCarpeta, ultimaCharla, ultimaMirada, ultimasHojas, ultimasPreguntas,
  ultimoAporte, ultimoCobro, ultimoCodigo, ultimoModelo, ultimoPaquete, ultimoPedido, ultimosVectores, visor } from "./indice.js";

host.responder({
  async estado(e) {
    Object.assign(E, { config: e.config || {}, version: e.version || "" });
    await cargarIdioma();
    // Talla nace de noche: mientras la persona no elija otra cosa en Ajustes, va en oscuro.
    tema.aplicar(tema.elegir({ config: E.config.tema || "oscuro" }));
    // Lo que hay en el taller, ya limpio (ui/motor/alcanza.js bota lo que no se entiende).
    const hay = TallaAlcanza.leer(E.config.tengo || "[]");
    E.tengo = [...hay.tablas, ...hay.extras];
    // Las tarifas del taller para el presupuesto, ya limpias (ui/motor/presupuesto.js bota lo que no se entiende).
    E.tarifas = TallaPresupuesto.leer(E.config.presupuesto || "");
    // La superficie de corte que la persona midió en su máquina («610x915»). Sin medida, la nominal de una 6090.
    const sup = /^(\d{3,4})x(\d{3,4})$/.exec(E.config.superficie || "");
    TallaFresas.superficie(sup ? Number(sup[1]) : NaN, sup ? Number(sup[2]) : NaN);
    // Lo que Talla aprendió de los diseños que no pasaron: qué reglas fallaron y cuántas veces.
    E.aprendido = TallaLecciones.leer(E.config.aprendido || "");
    // Lo mismo por tipo de objeto, y lo que la persona ya compartió con la comunidad (para no mandarlo dos veces).
    E.porTipo = TallaLecciones.leerPorTipo(E.config.aprendido_tipos || "");
    E.compartido = TallaLecciones.leerPorTipo(E.config.compartido || "");
    // La franja libre de cada orilla que anotó la persona, en mm. Sin el dato, la que Talla deja siempre.
    TallaFresas.franja(/^\d{1,3}$/.test(E.config.margen || "") ? Number(E.config.margen) : NaN);
    ui.actualizacionDisponible(e.actualizacion && e.actualizacion.hay ? e.actualizacion : null, { pintar: false });
    if (!E.iniciada) {
      E.iniciada = true;
      E.cargando = true;
      bv.abrir({ config: E.config, forzar: new URLSearchParams(location.search).has("bienvenida") });
      host.enviar("listaIA");
      host.enviar("recetasListar", {});
      traerComunidad();   // solo si la persona se conectó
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
    // La foto de un proyecto de la comunidad, si todavía no está a mano: sale de lo que ya se bajó a este computador.
    if (r.origen === "comunidad" && r.receta && ID_OBRA.test(String(r.receta.id || "")) && !E.fotos[r.receta.id]) {
      host.enviar("comunidadFotos", { ids: [r.receta.id] });
    }
    pintar();            // primero el DOM, para que el lienzo esté puesto y con su tamaño
    mostrarReceta(r.receta);
    if (E.sinGL) pintar();
  },
  // La segunda capa de validación: la app ya revisó el formato (bin/receta_formato.py), aquí se revisa que las piezas encajen
  // de verdad. Una receta que no se puede armar no se dibuja ni se guarda: se dice qué le pasa y la persona vuelve a pedirla.
  recetaPedida(r) {
    // La respuesta de una etapa de un diseño nuevo. Si ni la idea llegó, sigue como cualquier pedido que no llegó.
    // Una etapa que llega sin nada pendiente (la persona ya miró lo que había o pidió otra cosa) llegó tarde: no cambia lo
    // que la persona está mirando.
    if (r && r.etapa) { if (!E.etapas || !E.pensando || r.etapa !== TallaEtapas.IDS[E.etapas.ahora] || etapaLlega(r)) return; }
    else if (E.etapas) E.etapas = null;
    E.pensando = false;
    clearInterval(relojIA);
    const manual = E.manual;      // la persona apretó «Que tu IA lo corrija» sobre el diseño que está mirando
    E.manual = null;
    if ((!r || !r.ok) && E.respaldo) {
      // La corrección no llegó (la IA se cortó, se demoró o respondió otra cosa). El diseño que ya había llegado sigue
      // aquí, con lo que le falta a la vista: la persona decide si lo corrige de nuevo, lo guarda o lo quita.
      const queda = E.respaldo;
      E.respaldo = null;
      E.corrige = 0;
      return llegaDisenio(queda, "Tu IA no alcanzó a corregirlo. Te dejo el diseño como llegó, con lo que le falta.");
    }
    if ((!r || !r.ok) && manual) {
      // La corrección pedida a mano no llegó: el diseño que se estaba mirando sigue donde estaba.
      E.corrige = 0;
      toast("Tu IA no alcanzó a corregirlo. El diseño sigue aquí, como estaba.", { error: true });
      return pintar();
    }
    if (!r || !r.ok) {
      E.corrige = 0;
      E.problemas = (r && r.problemas) || [];
      E.fallo = (r && r.error) || "Tu IA no pudo con esto.";
      // Un repuesto que no se hace: lo que dijo la IA es texto de afuera, y va con esc() y sin traducir.
      E.negado = r && typeof r.negado === "string" ? r.negado.slice(0, 300) : "";
      toast(E.fallo, { error: true });
      mirada.clave = "";      // la mesa vuelve a mostrar su muestra: durante la espera no estaba
      pintar();
      return aLaVista(".problemas");
    }
    // Lo que tiene una sola respuesta correcta lo arregla Talla aquí mismo, sin otra espera de minutos: la fresa según el
    // diseño de verdad, la profundidad de lo que atraviesa, el alivio de las cajas, los puentes, los números del armado
    // (ui/motor/arregla.js). Ningún arreglo cambia la forma de una pieza, y lo que se arregló se dice.
    // Antes, las piezas largas: si la corrección trae una entera, Talla la parte (ui/motor/empalmes.js).
    // El dibujo calcado es el del diseño que se corrige. Si ese diseño se pidió con él, se sigue exigiendo mientras lo
    // corrige Talla sola o «Que tu IA lo corrija»; cuando la persona pide otra cosa con sus palabras, decide ella.
    const deAntes = E.respaldo ? E.respaldo.receta : E.propuesta || E.receta || null, suCalco = calcoDe.get(deAntes);
    const arreglo = arreglarLlegada(r.receta, deAntes, !r.ejemplo,
      suCalco ? { ...suCalco, exige: suCalco.exige && !!(manual || E.respaldo) } : null);
    const llego = { receta: arreglo.receta, arreglos: arreglo.arreglos, ejemplo: !!r.ejemplo };
    // Después, las capas que quedan tras el formato: que se pueda armar, que aguante el peso de su tipo de objeto, que
    // se pueda cortar con una fresa de verdad en esta máquina, que los adornos se puedan hacer, que salga de lo que hay
    // en el taller (si se pidió así) y que se pueda pasar a código.
    llego.rev = revisarDisenio(llego.receta, E.pidioCon);
    // Lo que no calzó se anota: la regla que falló, no el diseño. El pedido siguiente se la recuerda a la IA.
    if (llego.rev.crudos.length && !llego.ejemplo) anotarLecciones(llego.rev.crudos, llego.receta.categoria);
    if (llego.rev.crudos.length && !E.corrige && E.enviado) {
      // Una vuelta de corrección, sin que la persona tenga que pedirla: el diseño vuelve a la IA con el porqué, en
      // castellano y una frase por problema. Es una sola. El diseño que llegó queda guardado mientras tanto: si la
      // corrección falla o sale peor, se muestra ese. Un diseño que costó minutos no se bota nunca.
      const motivos = [...new Set(llego.rev.crudos.map(fraseParaIA))].slice(0, 20);
      E.respaldo = llego;
      E.corrige = motivos.length;
      E.pensando = true;
      ponRelojIA(setInterval(marcarEspera, 1000));
      host.enviar("recetaPedir", { ...E.enviado, aprendido: TallaLecciones.escribir(E.aprendido),
        rechazada: paraIA(llego.receta), motivos: JSON.stringify(motivos) });
      pintar();
      return aLaVista(".trabajando, .pensando");
    }
    if (manual && llego.rev.crudos.length >= manual.antes) {
      // La corrección no quedó mejor que lo que la persona tiene delante: no se le cambia por algo igual o peor.
      E.corrige = 0;
      toast("La corrección de tu IA no quedó mejor. El diseño sigue aquí, como estaba.", { error: true });
      return pintar();
    }
    if (manual && manual.id && llego.receta.id === manual.id) corregidas.add(llego.receta);
    // Entre el diseño que llegó primero y su corrección, se muestra el que tiene menos cosas pendientes.
    const mejor = E.respaldo && E.respaldo.rev.crudos.length < llego.rev.crudos.length ? E.respaldo : llego;
    E.respaldo = null;
    E.corrige = 0;
    llegaDisenio(mejor);
  },
  // Las medidas del original, que buscó tu IA. Llenan los campos vacíos: lo que la persona ya anotó no se toca. Si la
  // persona dejó de esperar o cerró la mesa, llegan tarde y no se usan.
  recetaInvestigada(x) {
    const n = E.nuevo, rp = n && n.replica;
    if (!rp || !rp.busca) return;
    clearInterval(relojBusca);
    rp.busca = null;
    if (!x || !x.ok) {
      rp.fallo = x && x.plantilla ? { texto: x.plantilla, valores: x.valores || {} } : { texto: (x && x.error) || "Tu IA no alcanzó a buscar." };
      return pintar();
    }
    const encontradas = REPLICA.medidas.filter((k) => x.medidas && typeof x.medidas[k] === "number"
      && x.medidas[k] >= REPLICA.rango[0] && x.medidas[k] <= REPLICA.rango[1]).map((k) => [k, x.medidas[k]]);
    const antes = rp.medidas || {};
    rp.medidas = { ...antes };
    for (const [k, v] of encontradas) if (!String(antes[k] || "").trim()) rp.medidas[k] = String(v);
    const producto = limpioReplica(x.producto, REPLICA.de);
    if (!limpioReplica(rp.de, REPLICA.de) && producto) rp.de = producto;
    rp.hallado = { producto, encontradas, ejemplo: !!x.ejemplo,
      fuentes: (Array.isArray(x.fuentes) ? x.fuentes : []).slice(0, 8)
        .filter((f) => f && typeof f.url === "string" && /^https:\/\/[^\s<>"'`{}\\]{1,292}$/.test(f.url))
        .map((f) => ({ url: f.url, titulo: limpioReplica(f.titulo, 120) })) };
    pintar();
  },
  // Las preguntas de tu IA antes de diseñar. Sin ninguna, el diseño parte de una. Si la persona ya siguió sin ellas o volvió
  // a otro paso, llegan tarde y no se usan.
  recetaPreguntadas(x) {
    const n = E.nuevo, pq = n && n.preguntas;
    if (!pq || pq.estado !== "lee" || E.pensando) return;
    clearInterval(relojIA);
    const lista = preguntasLeidas(x && x.ok ? x.preguntas : null);
    if (x && !x.ok && typeof x.negado === "string") {
      // En vez de preguntar, la IA dijo que esa pieza no se diseña: no se sigue con el diseño.
      n.preguntas = null;
      E.problemas = []; E.fallo = x.error || "Tu IA no diseñó esa pieza."; E.negado = x.negado.slice(0, 300);
      toast(E.fallo, { error: true });
      pintar();
      return aLaVista(".problemas");
    }
    if (!lista.length) {
      n.preguntas = null;
      if (!x || !x.ok) toast(T("Tu IA no alcanzó a preguntar. Diseña con lo que escribiste."));
      return pedirDisenio();
    }
    n.preguntas = { estado: "listas", lista, elegidas: lista.map(() => -1), otras: lista.map(() => ""), ejemplo: !!x.ejemplo };
    pintar();
    aLaVista(".preguntas");
    const primero = document.querySelector(".preguntas [data-preg], .preguntas [data-preg-texto]");
    if (primero) primero.focus();
  },
  // Tu IA miró el dibujo de lo que diseñó (recetaMirar): lo que ve, y qué corregir. De aquí no sale ninguna receta. Si no
  // respondió, o respondió algo que no se lee, el diseño sigue como estaba: la mirada es una ayuda, no un requisito. Si la
  // persona ya siguió sin ella, o es otro diseño, llega tarde y no se usa.
  recetaMirada(x) {
    const sola = mirandoAhora <= 1;
    ponMirandoAhora(Math.max(0, mirandoAhora - 1));
    const et = E.etapas, v = et && et.vio;
    if (!v || v.estado !== "mira") return;
    E.pensando = false;
    clearInterval(relojIA);
    v.s = Math.max(0, Math.round((Date.now() - v.desde) / 1000));
    v.estado = "lista";
    const leida = sola && x && x.ok ? miradaLeida(x) : null;
    if (!leida) { v.fallo = true; seguirEtapas(); return; }
    v.veo = leida.veo;
    v.cambios = leida.cambios;
    if (leida.cambios.length) corregirLoVisto();
    else seguirEtapas();
  },
  // La respuesta a una pregunta de la conversación: palabras, y a veces una lista de cambios que esperan un sí. El diseño no
  // cambia. Si la persona ya mira otro diseño, la respuesta queda en la conversación de aquel.
  recetaConversada(x) {
    const va = E.charlando;
    if (!va || va.que !== "pregunta") return;
    E.charlando = null;
    clearInterval(relojCharla);
    const c = charlas.get(va.de);
    if (!c) return pintar();
    if (!x || !x.ok) {
      // La pregunta vuelve al cuadro, para mandarla de nuevo sin escribirla otra vez.
      const t = c.turnos[c.turnos.length - 1];
      if (t && t.quien === "persona") { c.turnos.pop(); if (!c.escrito.trim()) c.escrito = t.texto; }
      c.fallo = (x && x.error) || "Tu IA no respondió.";
      toast(c.fallo, { error: true });
      return pintar();
    }
    const cambios = cambiosLeidos(x.cambios), r = (E.receta && E.receta.id === va.de ? E.receta : null) || mirando();
    c.turnos.push({ quien: "ia", texto: String(x.respuesta || ""), cambios, marcados: cambios.map((y) => cambioListo(y, r)), decidio: "",
      aceptados: [], resultado: "", s: Number(x.segundos) || 0 });
    pintar();
    aLaVista(".charla-turno:last-child");
  },
  // Los cambios que la persona aceptó, hechos por la IA. Llegan como propuesta, pasan las revisiones de siempre y se
  // deshacen con un paso. Si traen algo pendiente que el diseño de antes no tenía, vuelven solos a la IA una vez, con el
  // porqué y sobre el mismo diseño de antes: así la corrección toca también solo esas piezas. De las dos vueltas queda
  // la que tiene menos pendientes; si la segunda no llega, queda la primera. Lo que falte después se ve, y decide la persona.
  recetaCambiada(x) {
    const va = E.charlando;
    if (!va || va.que !== "cambios") return;
    E.charlando = null;
    E.pensando = false;
    E.cambia = false;
    E.corrige = 0;
    clearInterval(relojIA);
    const t = va.turno;
    if (!x || !x.ok || !x.receta) {
      if (va.respaldo) {
        t.resultado = "hecho";
        return llegaDisenio(va.respaldo, "Tu IA no alcanzó a corregir los cambios. Te los dejo como llegaron, con lo que les falta.");
      }
      t.resultado = "fallo";
      toast("Tu IA no pudo hacer esos cambios. El diseño sigue como estaba.", { error: true });
      return pintar();
    }
    t.resultado = "hecho";
    const arreglo = arreglarLlegada(x.receta, va.base, !x.ejemplo);
    let llego = { receta: arreglo.receta, arreglos: arreglo.arreglos, ejemplo: !!x.ejemplo };
    llego.rev = revisarDisenio(llego.receta, E.pidioCon);
    if (llego.rev.crudos.length && !llego.ejemplo) anotarLecciones(llego.rev.crudos, llego.receta.categoria);
    const habia = new Set(pendientes(va.base).crudos.map(fraseParaIA));
    const nuevos = [...new Set(llego.rev.crudos.map(fraseParaIA))].filter((f) => !habia.has(f));
    if (nuevos.length && !va.respaldo && va.enviado) {
      E.charlando = { ...va, respaldo: llego, desde: Date.now() };
      E.pensando = true;
      E.cambia = true;
      E.corrige = nuevos.length;
      ponRelojIA(setInterval(marcarEspera, 1000));
      host.enviar("recetaCambiar", { ...va.enviado, aprendido: TallaLecciones.escribir(E.aprendido),
        rechazada: paraIA(llego.receta), motivos: JSON.stringify(nuevos.slice(0, 20)) });
      pintar();
      return aLaVista(".pensando");
    }
    if (va.respaldo && va.respaldo.rev.crudos.length < llego.rev.crudos.length) llego = va.respaldo;
    // La conversación sigue con el diseño, aunque un cambio entero le haya puesto otro nombre.
    if (llego.receta.id !== va.de && charlas.has(va.de) && !charlas.has(llego.receta.id)) charlas.set(llego.receta.id, charlas.get(va.de));
    // Un cambio a un proyecto de la persona se guarda sobre ese proyecto, no como uno más.
    if (E.receta && llego.receta.id === E.receta.id && E.recetas.some((y) => y.id === E.receta.id && y.origen === "mia")) corregidas.add(llego.receta);
    const faltan = llego.rev.crudos.length;
    llegaDisenio(llego, faltan ? "Tu IA hizo los cambios, pero todavía no se puede cortar. Mira qué le falta."
      : "Tu IA hizo los cambios. Míralos antes de guardarlos.", !faltan);
  },
  recetaEliminada(r) {
    E.eliminando = false;
    const era = E.eliminada;
    E.eliminada = null;
    if (!r || !r.ok) { toast((r && r.error) || "No pude eliminarlo.", { error: true }); return pintar(); }
    E.recetas = E.recetas.filter((x) => x.id !== r.id);
    // Se pasa al primer proyecto que queda. Si no queda ninguno, la pantalla queda vacía y se dice.
    E.receta = null;
    E.paso = 0;
    E.elegida = E.recetas.length ? E.recetas[0].id : "";
    if (E.elegida) { E.cargando = true; host.enviar("recetaLeer", { id: E.elegida }); }
    else if (visor) visor.poner(null);
    // Un paso atrás, mientras dure el aviso: se guarda de nuevo la misma receta, con su mismo nombre.
    toast("Proyecto eliminado.", era ? { accion: { texto: "Deshacer", f: () => {
      E.guardando = true;
      E.vuelve = true;        // al guardarse hay que dibujarlo de nuevo: el visor ya muestra otro proyecto
      host.enviar("recetaGuardar", { receta: JSON.stringify(era) });
    } }, duracion: 8000 } : {});
    host.enviar("recetasListar", {});
    pintar();
  },
  recetaGuardada(r) {
    E.guardando = false;
    const vuelve = E.vuelve;
    E.vuelve = false;
    if (!r || !r.ok) { toast((r && r.error) || "No pude guardarlo.", { error: true }); return pintar(); }
    E.receta = r.receta;
    E.elegida = r.id;
    E.propuesta = null;
    E.conTengo = null;
    E.nuevo = null;
    E.pila = [];
    E.paso = 0;
    if (!vuelve) aprender(r.receta);      // con qué se trabaja en este taller: el próximo proyecto parte de aquí
    toast(vuelve ? "Volvió a tu lista." : pendientes(r.receta).juntos.length ? "Guardado como borrador. Todavía no se puede cortar." : "Guardado.");
    host.enviar("recetasListar", {});
    pintar();
    if (vuelve) { mostrarReceta(r.receta); if (E.sinGL) pintar(); }
  },
  // El código pasó (o no) por el revisor de la app. Solo si pasó quedó en el disco; aquí se dice dónde.
  /** El host copió (o no pudo copiar) la ruta de la carpeta del código. */
  copiado(r) { toast(r && r.ok ? "Ruta copiada." : "No pude copiar la ruta. Selecciónala y cópiala a mano.", { error: !(r && r.ok) }); },
  codigoGuardado(r) {
    const e = E.corte;
    if (!e) return;
    // Cada respuesta reemplaza a la anterior: nunca queda un «guardado» viejo tapando un rechazo nuevo.
    Object.assign(e, { guardando: false, guardado: null, fallo: "", problemas: [], vista: false });
    if (r && r.ok) {
      e.guardado = { carpeta: String(r.carpeta || ""), leeme: String(r.leeme || ""), archivos: Array.isArray(r.archivos) ? r.archivos : [] };
      toast("Código guardado.");
    } else if (r && r.vista) {
      e.vista = true;
    } else {
      e.fallo = (r && r.error) || "No pude guardar el código.";
      e.problemas = (r && Array.isArray(r.problemas) && r.problemas) || [];
      toast(e.fallo, { error: true });
    }
    pintar();
  },
  /** Los DXF y SVG pasaron (o no) por el revisor de la app. Solo si pasaron quedaron en el disco. */
  vectoresGuardados(r) {
    const e = E.corte && E.corte.vec;
    if (!e) return;
    Object.assign(e, { guardando: false, guardado: null, fallo: "", problemas: [], vista: false });
    if (r && r.ok) {
      e.guardado = { carpeta: String(r.carpeta || ""), leeme: String(r.leeme || ""),
        archivos: (Array.isArray(r.archivos) ? r.archivos : []).filter((a) => a && typeof a.nombre === "string") };
      toast("DXF y SVG guardados.");
    } else if (r && r.vista) {
      e.vista = true;
    } else {
      e.fallo = (r && r.error) || "No pude guardar los archivos.";
      e.problemas = (r && Array.isArray(r.problemas) && r.problemas) || [];
      toast(e.fallo, { error: true });
    }
    pintar();
  },
  // El PDF del presupuesto quedó (o no) en la carpeta del proyecto. La app volvió a sumar antes de escribirlo.
  presupuestoGuardado(r) {
    const e = cobros.get(E.cobroDe);
    if (!e) return;
    Object.assign(e, { guardando: false, guardado: null, fallo: "", vista: false });
    if (r && r.ok) {
      e.guardado = { carpeta: String(r.carpeta || ""), archivo: String(r.archivo || "") };
      toast("Presupuesto guardado.");
    } else if (r && r.vista) {
      e.vista = true;
    } else {
      e.fallo = (r && r.error) || "No pude guardar el presupuesto.";
      toast(e.fallo, { error: true });
    }
    pintar();
  },
  // El PDF del proyecto quedó (o no) en la carpeta del proyecto. La app volvió a medir cada plano antes de escribirlo.
  hojasGuardadas(r) {
    const e = hojasDe.get(E.hojasDe);
    if (!e) return;
    Object.assign(e, { guardando: false, guardado: null, fallo: "", vista: false });
    if (r && r.ok) {
      e.guardado = { carpeta: String(r.carpeta || ""), archivo: String(r.archivo || "") };
      toast("PDF del proyecto guardado.");
    } else if (r && r.vista) {
      e.vista = true;
    } else {
      e.fallo = (r && r.error) || "No pude guardar el PDF del proyecto.";
      toast(e.fallo, { error: true });
    }
    pintar();
  },
  /** La app guardó (o no) el modelo para imprimir en 3D. Cada respuesta reemplaza a la anterior. */
  modeloGuardado(r) {
    const e = modelos.get(E.modeloDe);
    if (!e) return;
    Object.assign(e, { guardando: false, guardado: null, fallo: "", problemas: [], vista: false });
    if (r && r.ok) {
      e.guardado = { carpeta: String(r.carpeta || ""), archivos: (Array.isArray(r.archivos) ? r.archivos : [])
        .filter((a) => a && typeof a.nombre === "string" && Array.isArray(a.mide))
        .map((a) => ({ nombre: a.nombre, mide: a.mide.slice(0, 3).map(Number) })) };
      toast("Modelo guardado.");
    } else if (r && r.vista) {
      e.vista = true;
    } else {
      e.fallo = (r && r.error) || "No pude guardar el modelo.";
      e.problemas = (r && Array.isArray(r.problemas) && r.problemas) || [];
      toast(e.fallo, { error: true });
    }
    pintar();
  },
  /** La app abrió (o no encontró) la carpeta del proyecto o su presupuesto. */
  carpetaAbierta(r) {
    if (r && r.ok) return;
    toast(r && r.vista ? "En la vista previa no hay carpetas. En la app instalada se abre la carpeta del proyecto."
      : r && r.que === "presupuesto" ? "No encontré el PDF del presupuesto. Guárdalo de nuevo."
        : r && r.que === "proyecto" ? "No encontré el PDF del proyecto. Guárdalo de nuevo."
        : r && r.que === "paquete" ? "No encontré el paquete. Ármalo de nuevo."
        : r && r.que === "modelo" ? "No encontré el modelo. Guárdalo de nuevo."
        : r && r.que === "vectores" ? "No encontré los archivos DXF y SVG. Guárdalos de nuevo."
        : "Todavía no hay nada guardado de este proyecto.", { error: !(r && r.vista) });
  },
  /** Llegó (o no) lo que aprendió la comunidad. Lo que se usa es lo que quedó guardado y validado, no lo que vino por la red. */
  comunidadTraida(r) {
    if (E.config.comunidad !== true) return;
    E.comunidad = { estado: r && r.conectado ? "conectada" : "sin-conexion", datos: TallaLecciones.comunidad(r && r.datos) };
    if (E.ajustes) pintar();
  },
  /** Se abrió (o no) GitHub con el aporte escrito. Lo envía la persona: aquí solo se anota para no ofrecerlo dos veces. */
  comunidadCompartida(r) {
    if (!r || !r.ok) {
      return toast(r && r.vista ? "En la vista previa no se comparte nada. Para compartir, abre la app de Talla."
        : "No pude abrir el navegador. Nada se envió.", { error: !(r && r.vista) });
    }
    E.antesDeCompartir = { ...E.compartido };
    E.compartido = { ...E.porTipo };
    E.config.compartido = TallaLecciones.escribirPorTipo(E.compartido);
    host.enviar("config", { compartido: E.config.compartido });
    toast("Se abrió GitHub en tu navegador. Revisa lo que dice y envíalo tú.");
    pintar();
  },
  /** El paquete para publicar quedó (o no) en la carpeta del proyecto. Nada se ha enviado: eso lo hace la persona. */
  proyectoPublicado(r) {
    const p = E.publicar;
    if (!p) return;
    p.armando = false;
    if (r && r.ok && r.id === p.id) p.listo = { archivo: String(r.archivo || ""), pesa: Number(r.pesa) || 0 };
    else if (r && r.vista) p.vista = true;
    else p.fallo = (r && r.error) || "No pude armar el paquete.";
    pintar();
  },
  /** Se abrió (o no) el formulario de GitHub para publicar. Va vacío: el paquete lo arrastra y lo envía la persona. */
  comunidadPublicada(r) {
    if (r && r.ok) return toast("Se abrió GitHub en tu navegador. Arrastra el paquete y envíalo tú.");
    toast(r && r.vista ? "En la vista previa no se publica nada. Para publicar, abre la app de Talla."
      : "No pude abrir el navegador. Nada se envió.", { error: !(r && r.vista) });
  },
  /** Llegó (o no) la lista de proyectos de la comunidad. Python ya la validó; aquí se revisa otra vez antes de mostrarla. */
  comunidadProyectosTraidos(r) {
    const g = E.galeria;
    if (!g) return;
    g.proyectos = (r && Array.isArray(r.proyectos) ? r.proyectos : []).filter(esResumen);
    g.bajados = (r && Array.isArray(r.bajados) ? r.bajados : []).filter((x) => typeof x === "string" && ID_OBRA.test(x));
    g.ejemplo = !!(r && r.ejemplo);
    g.estado = r && r.ok ? (r.conectado ? "lista" : "sin-conexion") : r && r.codigo === "sin_conexion" ? "sin-conexion" : "sin-lista";
    g.espera = false;
    pintar();
    pedirFotos();
  },
  /** Llegaron fotos chicas de proyectos de la comunidad. Cada una se revisa antes de usarla en un «data:». */
  comunidadFotosTraidas(r) {
    const tope = Math.ceil(FOTO_CHICA.peso / 3) * 4, nuevas = [];
    for (const [id, t] of Object.entries((r && r.fotos) || {})) {
      if (ID_OBRA.test(id) && typeof t === "string" && t.length <= tope && BASE64.test(t)) { E.fotos[id] = t; nuevas.push(id); }
    }
    const g = E.galeria;
    if (g) { g.espera = false; ponerFotos(nuevas); pedirFotos(); }
    else if (E.receta && nuevas.includes(E.receta.id) && E.vista === "proyecto" && !E.nuevo) pintar();
  },
  /** Se bajó (o no) un proyecto de la comunidad. Queda en la lista como cualquier otro, y se abre. */
  comunidadBajado(r) {
    const g = E.galeria;
    if (g) g.bajando = "";
    if (!r || !r.ok || !ID_OBRA.test(String(r.id || ""))) {
      toast(r && r.codigo === "sin_conexion" ? "No pude conectarme. Revisa tu conexión."
        : "No pude bajar ese proyecto. Prueba de nuevo más tarde.", { error: true });
      return pintar();
    }
    E.galeria = null;
    toast("Bajado. Quedó en tu lista de proyectos.");
    host.enviar("recetasListar", {});
    abrirProyecto(r.id);
  },
  iaLista(r) { E.ias = (r && r.ias) || []; pintar(); },
  iaProbada: (r) => ui.iaProbada(r),
  actualizacionRevisada: (r) => ui.actualizacionRevisada(r, { pintar: !bv.soloIdioma }),
  actualizacionProgreso: (a) => ui.actualizacionProgreso(a),
  // Los menús de la app (host-mac / host-escritorio): «Ajustes…» abre Ajustes (nunca en medio de la bienvenida); «guardar»
  // (al cerrar o salir) no tiene nada pendiente aquí.
  menu(m) { if (m && m.accion === "ajustes" && !bv.activa) { E.ajustes = true; pintar(); } },
  _probar(f) { f(E); pintar(); },
  _pruebas: { ui, bv, i18n, faltantes, E, visor: () => visor, pedido: () => ultimoPedido, pedidos: () => pedidosHechos.slice(),
    busqueda: () => ultimaBusqueda,
    //: Lo último que se le mandó a mirar a la IA, y el interruptor para que la vista previa también mire (no tiene IA).
    mirada: () => ultimaMirada, mirar: (v) => { ponMiraEnVista(!!v); },
    sim: () => (sim ? sim.estado() : null),
    plan: () => (mirando() ? planDe(mirando()) : null), cobro: () => ultimoCobro, hojas: () => ultimasHojas, carpeta: () => ultimaCarpeta, aporte: () => ultimoAporte, codigo: () => ultimoCodigo,
    paquete: () => ultimoPaquete, modelo: () => ultimoModelo, vectores: () => ultimosVectores,
    //: Bota lo que la vista previa dejó por responder, para que la prueba conteste ella en su lugar.
    callar: () => host.cancelarPendientes(), corregir: () => corregirConIA(true),
    //: La conversación de un diseño (o del que se mira) y lo último que se le preguntó o se le pidió cambiar.
    charla: (id) => charlas.get(id || (mirando() || {}).id) || null, ultimaCharla: () => ultimaCharla, ultimasPreguntas: () => ultimasPreguntas },
});
