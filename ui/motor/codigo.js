// Talla: el código G (TallaCodigo). Dos mitades que no se conocen entre sí:
//
//   · `escribir` toma los movimientos de un programa (ui/motor/corte.js) y los pasa a texto para el control de la
//     máquina (Mach3, GRBL, Mach4 o LinuxCNC: K.CONTROLES);
//   · `leer` toma un texto de código G y devuelve los movimientos que dice. La simulación dibuja lo que sale de `leer`,
//     o sea el archivo mismo, no la lista de la que salió: lo que ves moverse es lo que va a leer la máquina.
//
// El dialecto es el más simple que cada control entiende, a propósito: milímetros (G21), posiciones absolutas (G90), solo
// rectas (G0 en rápido, G1 cortando; las curvas van como rectas cortitas), husillo (M3 con sus vueltas, M5) y fin. Sin
// cambio de herramienta, sin compensación de la máquina, sin subprogramas: un archivo por fresa, y la persona la cambia.
// Mientras menos palabras distintas tiene el archivo, menos hay que creerle a la máquina y más fácil es revisarlo:
// bin/codigo_revisa.py lee este mismo texto con una lista blanca por control y bloquea cualquier cosa que no conozca.
//
// Los recorridos son los mismos en todos los controles. Lo que cambia de uno a otro es poco, y cada diferencia salió de
// la documentación oficial de ese control (la lista con sus fuentes está en AGENTS.md, «Los controles»):
//   · la extensión del archivo;
//   · el preámbulo: LinuxCNC lleva además la tolerancia de recorrido (G64 P): sin ella mantiene la velocidad aunque se
//     aparte del punto programado, y las esquinas salen redondeadas;
//   · la espera del husillo: en segundos en los cuatro. El manual de Mach4 la escribe con punto decimal, y así va;
//   · el fin: M30 en Mach3 y Mach4, M2 en GRBL y LinuxCNC.
//
// Sin dependencias. Corre igual en el navegador y en node (pruebas/corte.mjs).
(function () {
  "use strict";
  const Co = () => globalThis.TallaCorte;
  const K = {};

  //: La versión del formato de la cabecera. El revisor de Python la lee: si cambia la cabecera, cambian los dos.
  //: La 2 agregó la línea que dice para qué control es el archivo.
  K.VERSION = 2;
  //: Lo que todos los controles llevan al partir: milímetros, posiciones absolutas, plano XY, sin compensación de radio
  //: ni de largo, sin ciclo fijo, avance en mm por minuto.
  const INICIO = "G21 G90 G17 G40 G49 G80 G94";
  //: La tolerancia de recorrido de LinuxCNC, en mm: cuánto puede apartarse de una esquina para no frenar en cada punto.
  //: Sin esta línea LinuxCNC parte en G64 sin tolerancia y se aparta lo que haga falta para mantener el avance.
  K.TOLERANCIA = 0.05;
  /**
   * Los controles para los que Talla escribe. De cada uno: su nombre, cómo se llama en la cabecera del archivo (`marca`),
   * con qué termina el nombre del archivo, las líneas del preámbulo, cómo se escribe la espera del husillo, con qué
   * termina el programa, y si es `nuevo` (nadie lo ha corrido en una máquina con ese control: la pantalla y el LEEME lo
   * dicen). bin/codigo_revisa.py repite esta lista a propósito, y pruebas/test_app.py revisa que digan lo mismo.
   */
  K.CONTROLES = {
    mach3: { nombre: "Mach3", marca: "MACH3", extension: ".nc", inicio: [INICIO], espera: (s) => `G4 P${s}`, fin: "M30", nuevo: false },
    grbl: { nombre: "GRBL", marca: "GRBL", extension: ".nc", inicio: [INICIO], espera: (s) => `G4 P${s}`, fin: "M2", nuevo: true },
    mach4: { nombre: "Mach4", marca: "MACH4", extension: ".tap", inicio: [INICIO], espera: (s) => `G4 P${s.toFixed(1)}`, fin: "M30", nuevo: true },
    linuxcnc: { nombre: "LinuxCNC", marca: "LINUXCNC", extension: ".ngc", inicio: [INICIO, `G64 P${K.TOLERANCIA}`], espera: (s) => `G4 P${s}`, fin: "M2", nuevo: true },
  };
  //: El control de fábrica: el de la 6090 con que se hizo Talla.
  K.CONTROL = "mach3";
  /** El control que vale: el pedido si Talla lo conoce, y si no el de fábrica. */
  K.control = (id) => (Object.prototype.hasOwnProperty.call(K.CONTROLES, id) ? id : K.CONTROL);
  //: Con qué empieza un comentario que un control no toma como comentario sino como una orden: en LinuxCNC «(MSG,…)»
  //: muestra un aviso, «(LOGOPEN,archivo)» y «(PROBEOPEN archivo)» abren un archivo y «(ABORT,…)» corta el programa.
  //: Talla nunca escribe uno. El revisor repite esta lista y bloquea el archivo que traiga alguno.
  K.ACTIVOS = { conComa: ["MSG", "DEBUG", "PRINT", "LOG", "LOGOPEN", "LOGAPPEND", "ABORT", "WORKPIECE", "AXIS"], solos: ["LOGCLOSE", "PROBEOPEN", "PROBECLOSE"] };

  const n3 = (v) => { const t = (Math.round(v * 1000) / 1000).toFixed(3); return t === "-0.000" ? "0.000" : t; };
  /** Un texto para un comentario: sin tildes, sin paréntesis, solo lo que cualquier control lee igual. */
  const plano = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 .,:=_+\-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 70);
  K._plano = plano;
  /** ¿Ese texto, puesto en un comentario, lo tomaría un control como una orden? Se mira sin espacios y sin mayúsculas. */
  K.activo = function (texto) {
    const t = String(texto).replace(/\s+/g, "").toUpperCase();
    return K.ACTIVOS.conComa.some((p) => t.startsWith(p + ",")) || K.ACTIVOS.solos.some((p) => t.startsWith(p));
  };
  /** El comentario del nombre de un trabajo. Una pieza que se llame «probeopen» no puede terminar abriendo un archivo. */
  const rotulo = (t) => { const p = plano(t); return K.activo(p) ? plano("PIEZA " + p) : p; };

  /**
   * El nombre del archivo de un programa: proyecto, paño, orden y fresa, y la extensión del control. Solo minúsculas,
   * números y guiones. Con varios materiales, después del paño va su material y su grueso
   * («lampara-p2-acrilico-5-1-o-flute-4.nc»): la persona sabe qué plancha poner sin abrir el archivo.
   */
  K.nombre = function (id, programa, control) {
    const limpio = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "talla";
    const mat = programa.material ? `-${limpio(programa.material)}-${limpio(programa.grueso)}` : "";
    return `${limpio(id)}-p${programa.hoja + 1}${mat}-${programa.n + 1}-${limpio(programa.fresa)}${K.CONTROLES[K.control(control)].extension}`;
  };

  /**
   * El texto de un programa. `plan` es lo que devuelve TallaCorte.plan, `k` el índice en plan.programas, `id` el del
   * proyecto y `control` el de la máquina (el de fábrica si falta o no se conoce). Los movimientos son los mismos en
   * todos los controles. Las líneas terminan en CR LF, que es lo que espera un PC con Windows y lo leen bien los demás.
   */
  K.escribir = function (plan, k, id, control) {
    const C = Co(), pr = plan.programas[k], h = plan.hojas[pr.hoja], d = pr.datos, ctl = K.CONTROLES[K.control(control)];
    const L = [];
    L.push(`(TALLA ${K.VERSION} - ${plano(id)} - PANO ${pr.hoja + 1} DE ${plan.hojas.length} - PROGRAMA ${pr.n + 1} DE ${h.programas.length})`);
    L.push(`(CONTROL ${ctl.marca})`);
    L.push(`(FRESA ${plano(pr.fresa)} D${n3(d.diametro)} L${n3(d.largoUtil)})`);
    // El material del paño: con varios materiales, cada paño tiene el suyo. El revisor mide lo que baja contra este grueso.
    L.push(`(MATERIAL ${plano(h.material || plan.material)} G${n3(h.grueso || plan.grueso)})`);
    L.push(`(PANO ${n3(h.ancho)} x ${n3(h.largo)})`);
    L.push("(CERO: X0 Y0 EN LA ESQUINA DE ADELANTE A LA IZQUIERDA DEL PANO. Z0 ARRIBA DEL MATERIAL)");
    L.push("(SIN PROBAR EN TU MAQUINA: CORRELO PRIMERO EN EL AIRE)");
    for (const l of ctl.inicio) L.push(l);
    L.push(`G0 Z${n3(C.Z_SEGURO)}`);
    L.push(`M3 S${Math.round(d.rpm)}`);
    L.push(ctl.espera(C.ESPERA));
    const marcas = new Map();
    for (const m of pr.marcas) { if (!marcas.has(m.i)) marcas.set(m.i, []); marcas.get(m.i).push(m.texto); }
    let x = null, y = null, z = C.Z_SEGURO, f = 0;
    pr.movs.forEach(([mx, my, mz, m], i) => {
      for (const t of marcas.get(i) || []) L.push(`(${rotulo(t)})`);
      let linea = m === C.MODOS.RAPIDO ? "G0" : "G1";
      if (x === null || Math.abs(mx - x) > 4e-4) linea += ` X${n3(mx)}`;
      if (y === null || Math.abs(my - y) > 4e-4) linea += ` Y${n3(my)}`;
      if (Math.abs(mz - z) > 4e-4) linea += ` Z${n3(mz)}`;
      if (m !== C.MODOS.RAPIDO) { const v = m === C.MODOS.BAJA ? d.baja : d.avance; if (v !== f) { linea += ` F${Math.round(v)}`; f = v; } }
      if (linea.length > 2) L.push(linea);
      x = mx; y = my; z = mz;
    });
    L.push("M5");
    L.push(ctl.fin);
    return L.join("\r\n") + "\r\n";
  };

  /**
   * Lee un texto de código G: {movs: [[x, y, z, modo, avance]], marcas: [{i, texto}], cabecera: [textos], rpm}.
   * `modo` es 0 en rápido y 1 cortando; `avance` en mm/min (0 en rápido). Es un lector para MIRAR, no para juzgar:
   * lo que no entiende lo salta. El que juzga es bin/codigo_revisa.py.
   */
  K.leer = function (texto) {
    const movs = [], marcas = [], cabecera = [];
    let x = null, y = null, z = null, g = 0, f = 0, rpm = 0, partio = false;
    for (const cruda of String(texto || "").split(/\r?\n/)) {
      let linea = cruda.trim();
      if (!linea) continue;
      const com = /^\(([^()]*)\)$/.exec(linea);
      if (com) { if (partio) marcas.push({ i: movs.length, texto: com[1] }); else cabecera.push(com[1]); continue; }
      partio = true;
      linea = linea.replace(/\([^()]*\)/g, " ").toUpperCase();
      let nx = x, ny = y, nz = z, mueve = false;
      for (const w of linea.match(/[A-Z]\s*-?\d*\.?\d+/g) || []) {
        const c = w[0], v = Number(w.slice(1));
        if (c === "G" && (v === 0 || v === 1)) g = v;
        else if (c === "X") { nx = v; mueve = true; }
        else if (c === "Y") { ny = v; mueve = true; }
        else if (c === "Z") { nz = v; mueve = true; }
        else if (c === "F") f = v;
        else if (c === "S") rpm = v;
      }
      if (!mueve) continue;
      x = nx; y = ny; z = nz;
      if (x === null || y === null || z === null) continue;       // todavía no se sabe dónde está: nada que dibujar
      movs.push([x, y, z, g === 0 ? 0 : 1, g === 0 ? 0 : f]);
    }
    return { movs, marcas, cabecera, rpm };
  };

  /**
   * El reloj de una lista de movimientos leída: cuántos segundos van al terminar cada uno. El rápido se cuenta a la
   * velocidad nominal de corte.js, que es una estimación: la de verdad la pone la máquina.
   */
  K.reloj = function (movs) {
    const C = Co(), t = new Float64Array(movs.length);
    let s = 0;
    for (let i = 1; i < movs.length; i++) {
      const a = movs[i - 1], b = movs[i];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      s += d / ((b[3] === 0 ? C.RAPIDO : (b[4] || 600)) / 60);
      t[i] = s;
    }
    return t;
  };

  /**
   * Dónde está la fresa a los `t` segundos: {i, x, y, z, corta}. `i` es el último movimiento que ya terminó; la posición
   * va entre ese y el que sigue. Es lo que usa la simulación para dibujar un instante cualquiera.
   */
  K.en = function (movs, reloj, t) {
    const n = movs.length;
    if (!n) return { i: -1, x: 0, y: 0, z: 0, corta: false };
    if (!(t > 0)) return { i: 0, x: movs[0][0], y: movs[0][1], z: movs[0][2], corta: false };
    if (t >= reloj[n - 1]) return { i: n - 1, x: movs[n - 1][0], y: movs[n - 1][1], z: movs[n - 1][2], corta: false };
    let a = 0, b = n - 1;                      // reloj[a] <= t < reloj[b]
    while (b - a > 1) { const m = (a + b) >> 1; if (reloj[m] <= t) a = m; else b = m; }
    const p = movs[a], q = movs[b], d = reloj[b] - reloj[a], k = d > 0 ? (t - reloj[a]) / d : 1;
    return { i: a, x: p[0] + (q[0] - p[0]) * k, y: p[1] + (q[1] - p[1]) * k, z: p[2] + (q[2] - p[2]) * k, corta: q[3] !== 0 };
  };

  globalThis.TallaCodigo = K;
  if (typeof module !== "undefined" && module.exports) module.exports = K;
})();
