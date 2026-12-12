// Los dos efectos de Talla. Son dos y no más, a propósito: lo que se mueve en esta app es la pieza, para mostrar cómo encaja.
//
//   · lluvia: mientras tu IA diseña, caen cotas (números, Ø, ×, mm) en vez de una ruedita. Dice «estoy trabajando en medidas»,
//     que es lo que pasa. Va a 20 cuadros por segundo y se apaga sola cuando sale de la pantalla.
//   · descifrar: el nombre de un proyecto se escribe solo al abrirlo. El texto de verdad está en el DOM desde el principio
//     (lo lee el lector de pantalla y las pruebas); lo que cambia es un atributo que el CSS dibuja encima.
//
// Con «reducir movimiento» ninguno se mueve: la lluvia queda como una trama quieta y el nombre aparece de una.
// Sin estilos en línea (la CSP no los deja): el lienzo se pinta con su API y el texto va en un atributo.
(function () {
  "use strict";
  const Fx = {};
  const quieto = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const SIGNOS = "0123456789".repeat(3) + "Ø×±°mmR.-";

  /**
   * La lluvia de cotas sobre un <canvas>. El color es el `color` del lienzo (CSS), así sigue al tema.
   * @returns {Function} para pararla
   */
  Fx.lluvia = function (lienzo) {
    const ctx = lienzo && lienzo.getContext ? lienzo.getContext("2d") : null;
    if (!ctx) return () => {};
    const PASO = 16;
    let columnas = [], ancho = 0, alto = 0, reloj = 0, ultimo = 0, vivo = true;
    const al = () => SIGNOS[Math.floor(Math.random() * SIGNOS.length)];

    function medir() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = lienzo.clientWidth, h = lienzo.clientHeight;
      if (w === ancho && h === alto) return;
      ancho = w;
      alto = h;
      lienzo.width = Math.max(1, Math.round(w * dpr));
      lienzo.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.ceil(w / PASO);
      columnas = Array.from({ length: n }, () => ({ y: Math.random() * -40, v: 0.35 + Math.random() * 0.65 }));
    }

    function cuadro(deUna) {
      medir();
      const color = getComputedStyle(lienzo).color || "#2bff7a";
      // Lo ya dibujado se va apagando hacia transparente: el lienzo no tiene fondo propio, se ve lo que hay detrás.
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
      ctx.fillRect(0, 0, ancho, alto);
      ctx.globalCompositeOperation = "source-over";
      ctx.font = "13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textBaseline = "top";
      ctx.fillStyle = color;
      columnas.forEach((c, i) => {
        const filas = deUna ? Math.floor(alto / PASO) : 1;
        for (let k = 0; k < filas; k++) {
          const y = Math.floor(c.y) * PASO;
          if (y >= 0 && y < alto) {
            ctx.globalAlpha = deUna ? (Math.random() < 0.16 ? 0.35 : 0) : 0.9;
            ctx.fillText(al(), i * PASO + 3, y);
          }
          c.y += deUna ? 1 : c.v;
          if (c.y * PASO > alto + Math.random() * 400) c.y = Math.random() * -12;
        }
      });
      ctx.globalAlpha = 1;
    }

    function tic(ahora) {
      if (!vivo) return;
      if (!lienzo.isConnected) {          // lo sacaron de la pantalla: no se sigue dibujando para nadie
        vivo = false;
        return;
      }
      if (ahora - ultimo > 50) {
        ultimo = ahora;
        cuadro(false);
      }
      reloj = requestAnimationFrame(tic);
    }

    if (quieto()) cuadro(true);
    else reloj = requestAnimationFrame(tic);
    return () => {
      vivo = false;
      if (reloj) cancelAnimationFrame(reloj);
    };
  };

  /**
   * Escribe el texto de un elemento de izquierda a derecha, con ruido delante. El texto real no se toca: el ruido va en
   * `data-ruido` y la clase `descifra` lo dibuja encima (ver app.css).
   */
  Fx.descifrar = function (el, ms) {
    if (!el || quieto()) return;
    const texto = el.textContent || "";
    if (!texto.trim()) return;
    const dura = ms || Math.min(700, 220 + texto.length * 18);
    const RUIDO = "01<>/\\|=+*#·";
    const t0 = performance.now();
    el.classList.add("descifra");
    const cuadro = (ahora) => {
      if (!el.isConnected) return;
      const x = Math.min(1, (ahora - t0) / dura);
      const hechas = Math.floor(texto.length * x);
      let s = texto.slice(0, hechas);
      for (let i = hechas; i < texto.length; i++) {
        s += texto[i] === " " ? " " : RUIDO[Math.floor(Math.random() * RUIDO.length)];
      }
      if (x < 1) {
        el.setAttribute("data-ruido", s);
        requestAnimationFrame(cuadro);
      } else {
        el.removeAttribute("data-ruido");
        el.classList.remove("descifra");
      }
    };
    requestAnimationFrame(cuadro);
  };

  globalThis.TallaEfectos = Fx;
})();
