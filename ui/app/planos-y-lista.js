// Talla, la interfaz: los planos de cada pieza, la lista de compra y el acomodo en las tablas.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).
import { agrupar, cuenta, E, esc, fraseJunta, fraseMotor, fresaFicha, MATERIAL, mirando, mm, T, Tp } from "./indice.js";

/**
 * Lo que dice la viñeta del plano de una pieza, en el idioma de la pantalla: su nombre, sus huecos, su material, cuántas
 * van y su escala. `m` son sus medidas (TallaPlano.medidas). Lo usan la pestaña «Planos» y el PDF del proyecto.
 */
export function planoTextos(r, p, m) {
  // «6 huecos de 15 × 60 mm», una frase por forma distinta de hueco: en el dibujo no caben sin taparse.
  const huecos = m.formas.map((f) => {
    const medida = Tp("de {a} × {b} mm", { a: TallaPlano.medida(f.ancho), b: TallaPlano.medida(f.alto) });
    return `${cuenta(f.cuantos, "1 hueco", "{n} huecos")} ${medida}`;
  }).join("  ·  ");
  const mat = TallaGeo.materialDe(r, p);
  return {
    pieza: p.id,
    huecos,
    material: `${T(MATERIAL[mat.tipo] || mat.tipo)} ${Tp("de {n} mm", { n: mat.grueso })}`,
    cantidad: cuenta(p.cantidad, "1 pieza", "{n} piezas"),
    escala: Tp("Escala 1:{n}", { n: TallaPlano.medida(1 / TallaPlano.escala(m)) }),
    real: T("Tamaño real"),
  };
}
/** Los planos cotados, uno por forma distinta. Se imprimen tal cual: la hoja es A4 apaisada y la escala va en el plano. */
export function planos() {
  const r = mirando();
  const hojas = r.piezas.map((p) => {
    const m = TallaPlano.medidas(r, p);
    const svg = TallaPlano.svg(r, p, planoTextos(r, p, m));
    return `<figure class="hoja"><figcaption data-sin-traducir>${esc(p.id)} · ${
      esc(TallaPlano.medida(m.ancho) + " × " + TallaPlano.medida(m.alto))} mm</figcaption>${svg}</figure>`;
  }).join("");
  return `<div class="pz-pie no-impreso"><button type="button" class="pz-boton" id="imprimir">Imprime los planos</button></div>
      <div class="planos">${hojas}</div>
      <p class="aviso-corte no-impreso">Las medidas del plano salen de la misma receta que dibuja el 3D. Mídelas en la pieza
      antes de cortar la segunda.</p>`;
}

/** Qué comprar, con qué fresa y cuánto demora. Todo esto es un cálculo, no una medición: se dice en pantalla. */
export function listaCompra() {
  const l = TallaLista.de(mirando());
  if (!l.planchas) return `<p class="suave">${esc(l.problemas.map(fraseMotor).join(" · "))}</p>`;
  const compra = l.compra.filter((c) => c.cuanto > 0).map((c) =>
    `<li data-sin-traducir><strong>${esc(c.cuanto + " ×")}</strong> ${esc(fraseMotor(c.que))}</li>`).join("");
  const fresas = l.fresas.map((f) => `<li>${fresaFicha(f)}</li>`).join("");
  const cortar = [...TallaFresas.revisar(mirando()), ...TallaAdornos.revisar(mirando()).filter((p) => p.gravedad === "aviso")];
  const noCorta = cortar.filter((p) => p.gravedad === "bloquea");
  const sobreCorte = cortar.filter((p) => p.gravedad !== "bloquea");
  const avisos = [...l.problemas.map((p) => `<p class="aviso-malo" data-sin-traducir>${esc(fraseMotor(p))}</p>`),
    ...agrupar(noCorta).map((p) => `<p class="aviso-malo" data-sin-traducir>${esc(fraseJunta(p))}</p>`)].join("");
  return `${avisos}${saleDeLoQueTienes()}
      <h3>Qué comprar</h3><ul class="compra lineas">${compra}</ul>
      <h3>Qué fresa y para qué</h3>
      <p class="suave leyenda-fresa">Cada fresa va dibujada de lado, puesta en el husillo y con la punta hacia abajo. El círculo es la punta vista de frente.</p>
      <ul class="compra fresas">${fresas}</ul>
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
      <p class="aviso-corte" data-sin-traducir>${esc(TallaFresas.MAQUINA.areaMedida
      ? Tp("Superficie de corte: {x} × {y} mm, medida por ti. Una plancha más grande se troza en paños de ese tamaño antes de cortar.",
        { x: TallaFresas.MAQUINA.area[0], y: TallaFresas.MAQUINA.area[1] })
      : Tp("Superficie de corte: {x} × {y} mm, la nominal de una 6090 y sin medir. Mídela en Ajustes: una plancha más grande se troza en paños de ese tamaño antes de cortar.",
        { x: TallaFresas.MAQUINA.area[0], y: TallaFresas.MAQUINA.area[1] }))}</p>
      <p class="aviso-corte">El tiempo es un cálculo, no una medición en tu máquina. Las planchas se cuentan por área con un
      35% de pérdida, porque todavía no acomodamos las piezas en la plancha.</p>`;
}

/**
 * ¿Sale de lo que tienes? El proyecto contra el inventario del taller (ui/motor/alcanza.js), con el dibujo de cómo quedan
 * las piezas en cada tabla. Es un acomodo por cajas, conservador: si aquí cabe, cabe.
 */
function saleDeLoQueTienes() {
  const r = mirando();
  if (!E.tengo.length || !r) return "";
  const t = TallaAlcanza.leer(E.tengo);
  // Las tablas de cualquiera de sus materiales: con varios, cada pieza contra las de su material.
  const suyas = (m) => t.tablas.filter((x) => x.material === m.tipo && Math.abs(x.grueso - m.grueso) < 0.06);
  const tablas = TallaGeo.materiales(r).flatMap(suyas);
  // Un proyecto que no se diseñó con el inventario y que es de otro material no tiene nada que ver con lo anotado:
  // decir «no sale de tus tablas» en rojo sería una alarma falsa.
  if (!E.conTengo && !tablas.length && !(r.extras || []).length) return "";
  const ps = TallaAlcanza.revisar(r, t);
  if (!ps.length) return "";
  // El dibujo de cómo quedan las piezas, un acomodo por material. Va solo si todo cabe.
  const partes = tablas.length ? TallaGeo.porMaterial(r).map((x) => ({ r: x.receta, t: suyas(x) })) : [];
  const acomodos = partes.every((x) => x.t.length) ? partes.map((x) => ({ r: x.r, a: TallaAlcanza.acomodo(x.r, x.t) })) : [];
  return `<h3>¿Sale de lo que tienes?</h3>
      ${ps.map((p) => `<p class="${p.gravedad === "bloquea" ? "aviso-malo" : "aviso-bueno"}" data-sin-traducir>${esc(fraseMotor(p))}</p>`).join("")}
      ${acomodos.length && acomodos.every((x) => !x.a.sobran.length) ? acomodos.map((x) => acomodoSVG(x.r, x.a)).join("") : ""}`;
}
/** Cada tabla con sus piezas puestas, acostada (lo largo a lo ancho de la pantalla) y vista desde arriba. */
function acomodoSVG(r, a) {
  const n1 = (x) => Math.round(x * 10) / 10;
  // Todos los paños a la misma escala: el ancho de cada dibujo es su parte del más largo. Va como atributo del SVG, que
  // no es un estilo en línea.
  const mayor = Math.max(1, ...a.hojas.filter((h) => h.puestas.length).map((h) => Math.max(h.largo, h.ancho)));
  return `<div class="acomodo">${a.hojas.filter((h) => h.puestas.length).map((h) => {
    const echada = h.largo > h.ancho;
    const W = echada ? h.largo : h.ancho, H = echada ? h.ancho : h.largo;
    const pt = ([x, y]) => (echada ? [y, x] : [x, H - y]);
    const letra = n1(Math.max(W, H) / 34);
    const piezas = h.puestas.map((q) => {
      const pts = TallaAlcanza.puesta(r, q).map(pt);
      if (pts.length < 3) return "";
      const c = pt([q.x + q.ancho / 2, q.y + q.alto / 2]);
      return `<path class="puesta" d="M${pts.map((v) => n1(v[0]) + " " + n1(v[1])).join("L")}Z"/>`
        + `<text x="${n1(c[0])}" y="${n1(c[1] + letra / 3)}" font-size="${letra}" text-anchor="middle">${esc(q.pieza)}</text>`;
    }).join("");
    return `<figure><svg class="tabla-svg" width="${n1((100 * W) / mayor)}%" viewBox="0 0 ${n1(W)} ${n1(H)}" role="img" aria-label="${esc(T("Las piezas acomodadas en tu tabla"))}"
        data-sin-traducir><rect class="tabla" width="${n1(W)}" height="${n1(H)}"/>${piezas}</svg>
        <figcaption data-sin-traducir>${esc(h.panos > 1
        ? Tp("Paño {k} de {n}: {a} × {b} mm, de tu tabla de {c} × {d} mm", { k: h.pano, n: h.panos, a: mm(h.ancho), b: mm(h.largo), c: mm(h.tabla[0]), d: mm(h.tabla[1]) })
        : Tp("Tabla de {a} × {b} mm", { a: mm(h.ancho), b: mm(h.largo) }))}</figcaption></figure>`;
  }).join("")}</div>`;
}
