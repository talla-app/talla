// La simulación del corte: el paño visto desde arriba, y la fresa haciendo lo que dice el código G.
//
// Dibuja lo que LEYÓ del texto que va a la máquina (ui/motor/codigo.js → leer), no lo que el motor quiso escribir: si el
// archivo dice otra cosa, aquí se ve otra cosa. Es para mirar, no para juzgar: el que frena un programa malo es
// bin/codigo_revisa.py.
//
//   · el surco tiene el ancho de la fresa y se marca más mientras más hondo va; donde quedó un puente, se nota;
//   · los viajes en rápido son una línea fina de puntos: por ahí la fresa va arriba, sin cortar;
//   · la fresa es el círculo ámbar: hueco cuando viaja arriba, lleno cuando corta.
//
// Sin estilos en línea (la CSP no los deja): los colores salen del CSS del lienzo, así siguen al tema.
(function () {
  "use strict";
  const S = {};
  // Un color ya resuelto por el navegador, en números de 0 a 255: «rgb(8, 120, 58)» o «color(srgb 0.03 0.47 0.23)».
  const num = (c) => {
    const t = String(c).trim(), v = (t.match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).slice(0, 3).map(Number);
    return /^color\(/.test(t) ? v.map((n) => Math.round(n * 255)) : v;
  };
  const mezcla = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + ((b[i] ?? v) - v) * k)).join(",")})`;
  const luz = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const NIVELES = 12;          // en cuántos tonos se reparte la profundidad (así se dibuja por tandas y no línea a línea)

  /**
   * Un simulador sobre un <canvas>. Los colores salen de su CSS: `color` es el surco, `background-color` el fondo,
   * `outline-color` las líneas, `caret-color` la fresa, `column-rule-color` la cara del material.
   */
  S.crear = function (lienzo) {
    const ctx = lienzo.getContext("2d");
    const capas = { surco: document.createElement("canvas"), viaje: document.createElement("canvas") };
    const cs = { surco: capas.surco.getContext("2d"), viaje: capas.viaje.getContext("2d") };
    let d = null;                 // {ancho, largo, grueso, diametro, esV, piezas, movs, reloj}
    let w = 0, h = 0, dpr = 1, esc = 1, ox = 0, oy = 0;
    let t = 0, hecho = 0, vel = 60, corre = false, cuadro = 0, antes = 0, avisar = null;
    let col = null, cuenta = { cortes: 0, viajes: 0 }, vista = { ancho: 0, largo: 0, entero: true };
    const X = (x) => ox + x * esc, Y = (y) => oy - y * esc;

    function colores() {
      const e = getComputedStyle(lienzo);
      const surco = num(e.color), fondo = num(e.backgroundColor), linea = num(e.outlineColor), fresa = num(e.caretColor), cara = num(e.columnRuleColor);
      col = { surco, fondo, linea, fresa, cara, clave: [e.color, e.backgroundColor, e.outlineColor, e.caretColor, e.columnRuleColor].join("|"),
        // En oscuro el surco brilla más mientras más hondo; en claro se oscurece. Así un puente siempre se ve más tenue.
        junta: luz(surco) > luz(cara) ? "lighten" : "darken" };
    }
    /** El tamaño del lienzo cambió, o el tema: todo se dibuja de nuevo. */
    function medir() {
      const cw = lienzo.clientWidth, ch = lienzo.clientHeight, r = Math.min(window.devicePixelRatio || 1, 2);
      const e = getComputedStyle(lienzo);
      const clave = [e.color, e.backgroundColor, e.outlineColor, e.caretColor, e.columnRuleColor].join("|");
      if (cw === w && ch === h && r === dpr && col && col.clave === clave) return false;
      w = cw; h = ch; dpr = r;
      for (const c of [lienzo, capas.surco, capas.viaje]) { c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr)); }
      colores();
      encuadrar();
      hecho = 0;
      return true;
    }
    /**
     * Qué parte del paño se mira. Si las piezas ocupan un rincón de una tabla grande, se encuadra ese rincón (siempre
     * desde el cero, que es la referencia de quien corta) para que el corte no se vea como una miniatura.
     */
    function encuadrar() {
      if (!d || !w || !h) return;
      let mx = 0, my = 0;
      for (const m of d.movs) { if (m[0] > mx) mx = m[0]; if (m[1] > my) my = m[1]; }
      const aire = 24 + (d.diametro || 0);
      const vx = mx + aire >= d.ancho * 0.8 ? d.ancho : mx + aire, vy = my + aire >= d.largo * 0.8 ? d.largo : my + aire;
      vista = { ancho: vx, largo: vy, entero: vx === d.ancho && vy === d.largo };
      const margen = Math.max(18, Math.min(w, h) * 0.07);
      esc = Math.max(0.01, Math.min((w - 2 * margen) / vx, (h - 2 * margen) / vy));
      ox = (w - vx * esc) / 2;
      oy = (h + vy * esc) / 2;
    }
    const limpiar = (c) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(dpr, 0, 0, dpr, 0, 0); };

    /** Los movimientos desde `a` hasta `b` (los dos incluidos como llegada), a sus capas. Por tandas del mismo tono. */
    function trazar(a, b) {
      if (!d || b < a) return;
      const m = d.movs, tandas = new Map();
      const v = cs.viaje;
      v.beginPath();
      let hayViaje = false;
      for (let i = Math.max(1, a); i <= b; i++) {
        const p = m[i - 1], q = m[i];
        const mueve = Math.abs(q[0] - p[0]) > 1e-6 || Math.abs(q[1] - p[1]) > 1e-6;
        if (q[3] === 0) { if (mueve) { v.moveTo(X(p[0]), Y(p[1])); v.lineTo(X(q[0]), Y(q[1])); hayViaje = true; cuenta.viajes++; } continue; }
        const hondo = -Math.min(p[2], q[2]);
        if (!(hondo > 0)) continue;                       // todavía en el aire
        const k = Math.max(1, Math.min(NIVELES, Math.ceil(Math.min(1, hondo / d.grueso) * NIVELES)));
        // La punta en V corta más ancho mientras más baja (60°); la fresa recta, siempre su diámetro.
        const ancho = d.esV ? Math.max(1, Math.round(2 * hondo * 0.577 * esc * 2) / 2) : 0;
        const clave = k + ":" + ancho;
        if (!tandas.has(clave)) tandas.set(clave, { k, ancho, tramos: [] });
        tandas.get(clave).tramos.push(p, q);
        cuenta.cortes++;
      }
      if (hayViaje) { v.strokeStyle = mezcla(col.fondo, col.surco, 0.45); v.lineWidth = 1; v.setLineDash([2, 4]); v.stroke(); }
      const c = cs.surco;
      c.globalCompositeOperation = col.junta;
      c.lineCap = "round"; c.lineJoin = "round";
      for (const { k, ancho, tramos } of [...tandas.values()].sort((p, q) => p.k - q.k)) {
        c.beginPath();
        for (let i = 0; i < tramos.length; i += 2) {
          const p = tramos[i], q = tramos[i + 1];
          c.moveTo(X(p[0]), Y(p[1]));
          c.lineTo(X(q[0]) + (p[0] === q[0] && p[1] === q[1] ? 0.01 : 0), Y(q[1]));      // un punto (bajar derecho) igual se marca
        }
        c.strokeStyle = mezcla(col.cara, col.surco, 0.22 + 0.78 * (k / NIVELES));
        c.lineWidth = d.esV ? ancho : Math.max(1.5, d.diametro * esc);
        c.stroke();
      }
      c.globalCompositeOperation = "source-over";
    }

    function dibujar() {
      if (!w || !h) return;
      limpiar(ctx);
      if (!d) return;
      const K = globalThis.TallaCodigo, p = K.en(d.movs, d.reloj, t);
      if (p.i < hecho) { limpiar(cs.surco); limpiar(cs.viaje); hecho = 0; cuenta = { cortes: 0, viajes: 0 }; }
      if (p.i > hecho) { trazar(hecho + 1, p.i); hecho = p.i; }
      // El paño: la cara del material, su borde, y cada pieza dibujada fina para saber qué se está cortando.
      ctx.fillStyle = `rgb(${col.cara.join(",")})`;
      ctx.fillRect(X(0), Y(d.largo), d.ancho * esc, d.largo * esc);
      ctx.lineWidth = 1;
      ctx.strokeStyle = mezcla(col.cara, col.linea, 0.9);
      ctx.strokeRect(X(0) + 0.5, Y(d.largo) + 0.5, d.ancho * esc - 1, d.largo * esc - 1);
      ctx.strokeStyle = mezcla(col.cara, col.surco, 0.3);
      ctx.beginPath();
      for (const pz of d.piezas) for (const lazo of [pz.contorno, ...pz.huecos]) {
        lazo.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
        ctx.closePath();
      }
      ctx.stroke();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(capas.surco, 0, 0);
      ctx.drawImage(capas.viaje, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // El cero: la esquina de adelante a la izquierda, donde la persona lo pone en la máquina.
      ctx.strokeStyle = ctx.fillStyle = `rgb(${col.fresa.join(",")})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(X(0), Y(0) - 16); ctx.lineTo(X(0), Y(0)); ctx.lineTo(X(0) + 16, Y(0)); ctx.stroke();
      ctx.font = "600 10px ui-monospace, Menlo, Consolas, monospace";
      ctx.textBaseline = "top";
      ctx.fillText("X0 Y0", X(0) + 2, Y(0) + 4);
      // El tramo que va a medio hacer, y la fresa.
      const ya = d.movs[p.i];
      if (p.corta && ya && -Math.min(ya[2], p.z) > 0) {
        ctx.strokeStyle = `rgb(${col.surco.join(",")})`;
        ctx.lineCap = "round";
        ctx.lineWidth = d.esV ? Math.max(1, 2 * -Math.min(ya[2], p.z) * 0.577 * esc) : Math.max(1.5, d.diametro * esc);
        ctx.beginPath(); ctx.moveTo(X(ya[0]), Y(ya[1])); ctx.lineTo(X(p.x) + 0.01, Y(p.y)); ctx.stroke();
      }
      const radio = Math.max(3.5, (d.esV ? 3 : d.diametro) * esc / 2);
      const abajo = p.z <= 0;
      ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), radio + (abajo ? 0 : 2), 0, Math.PI * 2);
      ctx.shadowColor = `rgb(${col.fresa.join(",")})`;
      ctx.shadowBlur = abajo ? 14 : 4;
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = ctx.fillStyle = `rgb(${col.fresa.join(",")})`;
      if (abajo) ctx.fill(); else ctx.stroke();
      ctx.shadowBlur = 0;
    }

    function tic(ahora) {
      if (!corre || !d) return;
      const dt = Math.min(0.1, (ahora - antes) / 1000);
      antes = ahora;
      const fin = d.reloj[d.reloj.length - 1] || 0;
      t = Math.min(fin, t + dt * vel);
      if (t >= fin) corre = false;
      dibujar();
      if (avisar) avisar();
      if (corre) cuadro = requestAnimationFrame(tic);
    }

    return {
      /** Lo que se va a mirar: null lo deja vacío. Parte mostrando el corte terminado. */
      poner(datos) {
        cancelAnimationFrame(cuadro);
        corre = false;
        d = datos || null;
        hecho = 0; cuenta = { cortes: 0, viajes: 0 };
        limpiar(cs.surco); limpiar(cs.viaje);
        t = d ? (d.reloj[d.reloj.length - 1] || 0) : 0;
        w = 0;                                   // obliga a medir y encuadrar
        this.pedir();
      },
      /** Dibuja de nuevo: después de cada pintado, de un cambio de tamaño o de tema. */
      pedir() { if (medir()) { limpiar(cs.surco); limpiar(cs.viaje); cuenta = { cortes: 0, viajes: 0 }; } dibujar(); },
      ir(seg) { t = Math.max(0, Math.min(this.total(), Number(seg) || 0)); dibujar(); if (avisar) avisar(); },
      total: () => (d ? d.reloj[d.reloj.length - 1] || 0 : 0),
      tocar() {
        if (!d || corre) return;
        if (t >= this.total() - 1e-9) t = 0;      // ya había terminado: parte de nuevo
        corre = true;
        antes = performance.now();
        cuadro = requestAnimationFrame(tic);
        if (avisar) avisar();
      },
      pausar() { corre = false; cancelAnimationFrame(cuadro); if (avisar) avisar(); },
      velocidad(v) { if (v > 0) vel = v; return vel; },
      alCambiar(f) { avisar = f; },
      estado: () => ({ t, total: d ? d.reloj[d.reloj.length - 1] || 0 : 0, corre, vel, i: d ? globalThis.TallaCodigo.en(d.movs, d.reloj, t).i : -1,
        movs: d ? d.movs.length : 0, cortes: cuenta.cortes, viajes: cuenta.viajes, ancho: w, alto: h, escala: esc, junta: col ? col.junta : "",
        entero: vista.entero, veAncho: vista.ancho, veLargo: vista.largo }),
    };
  };

  globalThis.TallaSimulacion = S;
})();
