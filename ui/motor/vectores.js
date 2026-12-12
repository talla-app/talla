// Talla: las piezas en DXF y en SVG (TallaVectores), para quien arma el código G con otro programa.
//
// Sale un par de archivos por paño, con las piezas acomodadas igual que en el código de Talla: el mismo plan de corte
// (ui/motor/corte.js), el mismo cero (X0 Y0 en la esquina de adelante a la izquierda del paño) y las mismas medidas, en
// milímetros. Lo que va en el archivo es la FORMA, no el recorrido de la fresa: el programa de la persona elige la fresa,
// corre el recorrido medio diámetro y pone los puentes. Una capa por tipo de corte:
//
//   · CORTE_FUERA   el contorno de cada pieza: se corta por fuera y atraviesa;
//   · CORTE_DENTRO  los huecos y los calados: se cortan por dentro y atraviesan;
//   · RANURA_…      una ranura o cajera que no atraviesa: la línea por donde pasa el centro de la fresa. El nombre dice
//                   la profundidad y el ancho (el de la fresa con que se diseñó);
//   · TALADRO_…     un agujero: un círculo del tamaño de la broca, con su profundidad en el nombre;
//   · AVELLANADO_…  el cono de un tornillo: un círculo del tamaño que deja la punta en V arriba;
//   · GRABADO_…     un adorno grabado: la línea que sigue la punta en V, con su profundidad en el nombre.
//
// En inglés las capas se llaman CUT_OUTSIDE, CUT_INSIDE, GROOVE, DRILL, COUNTERSINK y ENGRAVE.
//
// El DXF es R12 (AC1009), el más simple y el que más programas leen: la cabecera con la versión, la tabla de capas (con
// la línea continua que nombran) y las entidades POLYLINE (con sus VERTEX y su SEQEND) y CIRCLE, cada una con su capa y
// su color. El R12 no guarda la unidad ($INSUNITS
// es de versiones posteriores): el LEEME dice que son milímetros. El SVG es 1.1, con el ancho y el alto en mm y un
// viewBox del mismo tamaño, así que una unidad del dibujo es un milímetro. Su Y crece hacia abajo, al revés que en la
// máquina: el SVG se escribe ya dado vuelta, sin transform, para que cualquier programa lo lea igual.
//
// Las curvas van como rectas cortitas: son los mismos puntos con que el motor calcula el corte. De qué documento salió
// cada regla del formato está en AGENTS.md («DXF y SVG»). bin/vectores_revisa.py lee estos textos sin conocer este
// archivo, con una lista blanca, y los compara entre sí antes de guardar nada.
//
// Sin dependencias. Corre igual en el navegador y en node (pruebas/vectores.mjs).
(function () {
  "use strict";
  const Fr = () => globalThis.TallaFresas;
  const Ad = () => globalThis.TallaAdornos;
  const V = {};

  //: Los nombres de las capas, por idioma. `{p}` es la profundidad y `{a}` el ancho, en mm (el decimal va con «_»: el R12
  //: solo acepta letras, números, «$», «-» y «_» en un nombre). bin/vectores_revisa.py repite esta lista.
  V.CAPAS = {
    es: { fuera: "CORTE_FUERA", dentro: "CORTE_DENTRO", ranura: "RANURA_{p}MM_ANCHO_{a}MM", taladro: "TALADRO_{p}MM",
      avellanado: "AVELLANADO_{p}MM", grabado: "GRABADO_{p}MM" },
    en: { fuera: "CUT_OUTSIDE", dentro: "CUT_INSIDE", ranura: "GROOVE_{p}MM_WIDTH_{a}MM", taladro: "DRILL_{p}MM",
      avellanado: "COUNTERSINK_{p}MM", grabado: "ENGRAVE_{p}MM" },
  };
  //: El color de cada tipo de capa: el número de color de AutoCAD (ACI) para el DXF y el mismo color para el SVG.
  V.COLORES = { fuera: [1, "#ff0000"], dentro: [5, "#0000ff"], ranura: [3, "#00ff00"], taladro: [6, "#ff00ff"],
    avellanado: [4, "#00ffff"], grabado: [30, "#ff7f00"] };
  //: El orden en que van las capas en el archivo: lo de adentro antes que el contorno que suelta la pieza.
  V.ORDEN = ["grabado", "taladro", "avellanado", "ranura", "dentro", "fuera"];
  //: El radio del círculo que marca el centro de un avellanado cuando la punta no dice su ángulo.
  V.MARCA = 0.5;
  //: Lo que cuenta como «atraviesa»: lo mismo que usa corte.js.
  const ATRAVIESA = 0.01;

  const n3 = (v) => { const t = (Math.round(v * 1000) / 1000).toFixed(3); return t === "-0.000" ? "0.000" : t; };
  /** Un número para un nombre de capa: hasta dos decimales, con «_» en vez del punto. */
  const enNombre = (v) => String(Math.round(v * 100) / 100).replace(".", "_");
  V._enNombre = enNombre;
  const lleva = (m, pts) => pts.map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
  /** Un contorno cerrado sin su último punto si repite el primero. */
  const sinCierre = (pts) => {
    const p = pts.slice();
    while (p.length > 1 && Math.abs(p[0][0] - p[p.length - 1][0]) < 1e-9 && Math.abs(p[0][1] - p[p.length - 1][1]) < 1e-9) p.pop();
    return p;
  };

  /** El nombre de una capa: su tipo, su profundidad y su ancho, en el idioma de la persona. */
  V.capa = function (tipo, idioma, p, a) {
    const t = (V.CAPAS[idioma] || V.CAPAS.es)[tipo];
    return t.replace("{p}", enNombre(p || 0)).replace("{a}", enNombre(a || 0));
  };

  /**
   * Las formas de un paño: [{tipo, capa, cerrada, pts}] para las líneas y [{tipo, capa, circulo: [x, y, r]}] para los
   * agujeros, todo en coordenadas del paño (mm, X0 Y0 en la esquina de adelante a la izquierda). `hoja` es una de
   * plan.hojas; `receta` la del plan. Nunca lanza: lo que no sabe dibujar, lo salta (el plan ya lo frenó).
   */
  V.formas = function (hoja, receta, idioma) {
    const F = Fr(), formas = [];
    // El grueso del paño: con varios materiales, cada paño tiene el suyo.
    const grueso = Number((hoja && hoja.grueso) || (receta && receta.material && receta.material.grueso)) || 0;
    for (const q of (hoja && hoja.puestas) || []) {
      const pz = ((receta && receta.piezas) || []).find((x) => x.id === q.pieza);
      if (!pz) continue;
      for (const hu of q.huecos || []) formas.push({ tipo: "dentro", capa: V.capa("dentro", idioma), cerrada: true, pts: sinCierre(hu) });
      for (const o of pz.operaciones || []) {
        if ((o.tipo === "cajera" || o.tipo === "ranura") && Array.isArray(o.ruta) && o.ruta.length >= 2) {
          if (o.profundidad >= grueso - ATRAVIESA) continue;            // atraviesa: es un hueco, y ya va en CORTE_DENTRO
          const f = F.leer(o.fresa);
          formas.push({ tipo: "ranura", capa: V.capa("ranura", idioma, o.profundidad, f.diametro || 0), cerrada: false, pts: lleva(q.m, o.ruta) });
        } else if (o.tipo === "taladro" || o.tipo === "avellanado") {
          const f = F.leer(o.fresa);
          const baja = o.tipo === "taladro" && o.profundidad >= grueso - ATRAVIESA ? grueso : o.profundidad;
          // La broca deja un agujero de su diámetro. La punta en V deja arriba un círculo de 2·p·tan(ángulo/2).
          const r = f.diametro ? f.diametro / 2 : f.familia && f.numero ? baja * Math.tan(f.numero / 2 * Math.PI / 180) : V.MARCA;
          for (const [x, y] of lleva(q.m, o.puntos || [])) formas.push({ tipo: o.tipo, capa: V.capa(o.tipo, idioma, baja), circulo: [x, y, r] });
        }
      }
      for (const o of Ad() ? Ad().operaciones(pz, receta) : []) {
        const pts = sinCierre(lleva(q.m, o.ruta || []));
        if (pts.length < 3) continue;
        if (o.tipo === "grabado") formas.push({ tipo: "grabado", capa: V.capa("grabado", idioma, o.profundidad), cerrada: true, pts });
        else formas.push({ tipo: "dentro", capa: V.capa("dentro", idioma), cerrada: true, pts });
      }
      formas.push({ tipo: "fuera", capa: V.capa("fuera", idioma), cerrada: true, pts: sinCierre(q.contorno) });
    }
    // Por capa, en el orden de V.ORDEN; dentro de una capa, en el orden del paño.
    return formas.map((f, i) => ({ f, i })).sort((a, b) => (V.ORDEN.indexOf(a.f.tipo) - V.ORDEN.indexOf(b.f.tipo)) || (a.i - b.i)).map((x) => x.f);
  };

  /** El texto DXF (R12) de un paño. Las líneas terminan en CR LF; cada código de grupo va alineado a la derecha en 3. */
  V.dxf = function (formas) {
    const L = [];
    const par = (c, v) => { L.push(String(c).padStart(3)); L.push(String(v)); };
    par(0, "SECTION"); par(2, "HEADER"); par(9, "$ACADVER"); par(1, "AC1009"); par(0, "ENDSEC");
    // Las capas van declaradas en su tabla, con su color y la línea continua: un programa que lista las capas desde la
    // tabla las encuentra. El R12 no la exige, pero sin ella cada programa decide qué hacer con una capa sin declarar.
    const capas = [];
    for (const f of formas) if (!capas.some((c) => c.capa === f.capa)) capas.push({ capa: f.capa, color: V.COLORES[f.tipo][0] });
    par(0, "SECTION"); par(2, "TABLES");
    par(0, "TABLE"); par(2, "LTYPE"); par(70, 1);
    par(0, "LTYPE"); par(2, "CONTINUOUS"); par(70, 0); par(3, "Solid line"); par(72, 65); par(73, 0); par(40, "0.0");
    par(0, "ENDTAB");
    par(0, "TABLE"); par(2, "LAYER"); par(70, capas.length);
    for (const c of capas) { par(0, "LAYER"); par(2, c.capa); par(70, 0); par(62, c.color); par(6, "CONTINUOUS"); }
    par(0, "ENDTAB");
    par(0, "ENDSEC");
    par(0, "SECTION"); par(2, "ENTITIES");
    for (const f of formas) {
      const color = V.COLORES[f.tipo][0];
      if (f.circulo) {
        par(0, "CIRCLE"); par(8, f.capa); par(62, color);
        par(10, n3(f.circulo[0])); par(20, n3(f.circulo[1])); par(30, "0.0"); par(40, n3(f.circulo[2]));
        continue;
      }
      par(0, "POLYLINE"); par(8, f.capa); par(62, color); par(66, 1); par(10, "0.0"); par(20, "0.0"); par(30, "0.0"); par(70, f.cerrada ? 1 : 0);
      for (const [x, y] of f.pts) { par(0, "VERTEX"); par(8, f.capa); par(10, n3(x)); par(20, n3(y)); par(30, "0.0"); }
      par(0, "SEQEND"); par(8, f.capa);
    }
    par(0, "ENDSEC"); par(0, "EOF");
    return L.join("\r\n") + "\r\n";
  };

  /** El texto SVG (1.1) de un paño de `ancho` × `largo` mm: una unidad es un milímetro, y la Y va dada vuelta. */
  V.svg = function (formas, ancho, largo) {
    const capas = [];
    for (const f of formas) {
      let c = capas.find((x) => x.capa === f.capa);
      if (!c) capas.push((c = { capa: f.capa, tipo: f.tipo, cosas: [] }));
      if (f.circulo) c.cosas.push(`<circle cx="${n3(f.circulo[0])}" cy="${n3(largo - f.circulo[1])}" r="${n3(f.circulo[2])}"/>`);
      else c.cosas.push(`<path d="M ${f.pts.map(([x, y]) => `${n3(x)} ${n3(largo - y)}`).join(" L ")}${f.cerrada ? " Z" : ""}"/>`);
    }
    const L = ['<?xml version="1.0" encoding="UTF-8"?>',
      `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${n3(ancho)}mm" height="${n3(largo)}mm" viewBox="0 0 ${n3(ancho)} ${n3(largo)}">`];
    for (const c of capas) {
      L.push(`<g id="${c.capa}" fill="none" stroke="${V.COLORES[c.tipo][1]}" stroke-width="0.2">`);
      for (const x of c.cosas) L.push(x);
      L.push("</g>");
    }
    L.push("</svg>");
    return L.join("\n") + "\n";
  };

  /**
   * El nombre de los archivos de un paño: proyecto, paño y extensión. Solo minúsculas, números y guiones. `pano` es el paño
   * del plan (opcional): con varios materiales trae su material y su grueso, y van en el nombre
   * («lampara-p2-acrilico-5.dxf»). Es lo único que dice de qué plancha es el paño: un DXF no tiene dónde decirlo.
   */
  V.nombre = function (id, hoja, ext, pano) {
    const limpio = (t, n) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, n);
    const mat = pano && pano.material ? `-${limpio(pano.material, 40)}-${limpio(pano.grueso, 8)}` : "";
    return `${limpio(id, 80) || "talla"}-p${hoja + 1}${mat}.${ext}`;
  };

  /**
   * Los archivos de todo el plan: [{nombre, texto, hoja}], un DXF y un SVG por paño. `idioma` es "es" o "en" (los nombres
   * de las capas). Un plan con problemas no se escribe: devuelve [].
   */
  V.archivos = function (plan, receta, idioma) {
    if (!plan || !receta || (plan.problemas || []).some((p) => p.gravedad === "bloquea")) return [];
    const id = idioma === "en" ? "en" : "es";
    const out = [];
    (plan.hojas || []).forEach((h, i) => {
      const formas = V.formas(h, receta, id);
      out.push({ nombre: V.nombre(receta.id, i, "dxf", h), texto: V.dxf(formas), hoja: i });
      out.push({ nombre: V.nombre(receta.id, i, "svg", h), texto: V.svg(formas, h.ancho, h.largo), hoja: i });
    });
    return out;
  };

  globalThis.TallaVectores = V;
  if (typeof module !== "undefined" && module.exports) module.exports = V;
})();
