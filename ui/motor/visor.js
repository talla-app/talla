// Visor 3D de Talla: WebGL propio, sin librerías. Muestra las piezas de una receta armadas, las separa en el aire (vista
// explosionada) y pasa de malla de alambre a sólido.
//
// El álgebra de matrices, el esquema de atributos (posición, normal, cara) y la idea de «compilar» de alambre a sólido vienen de
// pieza/docs/portada3d.js. Lo nuevo: las unidades son milímetros, la cámara encuadra sola, los materiales son los de verdad
// (MDF, terciado, pino, acrílico, PVC…) y la explosión sale de los datos de la receta, no de un guion escrito a mano.
//
// Abrir en el aire no es un interruptor: es un recorrido. Las piezas no salen todas juntas, salen en el orden en que se
// desarma (la última que se pone es la primera que sale), cada una frena al llegar, y el recorrido entero se puede arrastrar
// con el dedo de 0 a 1. Cada pieza lleva su rótulo, que el visor no dibuja: dice dónde está cada una en la pantalla
// (`rotulos`) y la interfaz pone el texto. También dice qué pieza hay debajo del puntero (`apuntar`).
//
// Lo que no corta la CNC (una barra de fierro, un tornillo) se dibuja igual: los cuerpos salen de ui/motor/cuerpos.js.
//
// Si no hay WebGL, el visor avisa y la app muestra los planos en 2D: nunca se queda en blanco.
(function () {
  "use strict";

  const V = {};

  // Colores de cada material: [sólido, reflejo]. El acrílico y el policarbonato se dibujan translúcidos.
  V.MATERIALES = {
    mdf:                  { color: [0.76, 0.60, 0.42], brillo: 12,  alfa: 1 },
    terciado:             { color: [0.82, 0.68, 0.48], brillo: 18,  alfa: 1 },
    pino:                 { color: [0.88, 0.74, 0.55], brillo: 22,  alfa: 1 },
    nativa:               { color: [0.52, 0.33, 0.20], brillo: 30,  alfa: 1 },
    acrilico:             { color: [0.80, 0.90, 0.95], brillo: 90,  alfa: 0.45 },
    pvc:                  { color: [0.94, 0.94, 0.92], brillo: 24,  alfa: 1 },
    policarbonato:        { color: [0.85, 0.92, 0.90], brillo: 80,  alfa: 0.55 },
    "aluminio-compuesto": { color: [0.72, 0.74, 0.78], brillo: 70,  alfa: 1 },
    // Lo que no corta la CNC (ui/motor/cuerpos.js): los extras de una receta y los herrajes de una muestra.
    acero:                { color: [0.42, 0.45, 0.48], brillo: 110, alfa: 1 },
    aluminio:             { color: [0.78, 0.80, 0.83], brillo: 90,  alfa: 1 },
    bronce:               { color: [0.72, 0.53, 0.26], brillo: 100, alfa: 1 },
    madera:               { color: [0.80, 0.63, 0.42], brillo: 16,  alfa: 1 },
    cola:                 { color: [1.00, 0.82, 0.40], brillo: 40,  alfa: 1 },
    // Un grabado: la madera recién abierta por la punta en V, más oscura que la cara.
    grabado:              { color: [0.20, 0.13, 0.08], brillo: 6,   alfa: 1 },
    // La idea de un objeto, sin material todavía: se dibuja siempre como bosquejo.
    idea:                 { color: [0.17, 0.55, 0.32], brillo: 20,  alfa: 1 },
    // La pared de donde cuelga una muestra (ui/motor/muestras.js): una rejilla tenue, como el piso, que no tapa ni pesa.
    pared:                { color: [0.17, 0.55, 0.32], brillo: 20,  alfa: 0.35 },
    // El proyecto en uso (ui/motor/uso.js): lo que no es del proyecto se dibuja aparte de las piezas. El lugar y la persona,
    // en rejilla tenue (`bosquejo`). Las cosas, en gris, para que no compitan con la madera. La ampolleta y la pantalla
    // se ven encendidas (`propia`: cuánto de su color no depende de la luz de la escena).
    "uso-lugar":          { color: [0.17, 0.55, 0.32], brillo: 20,  alfa: 0.3,  bosquejo: true },
    "uso-persona":        { color: [0.17, 0.55, 0.32], brillo: 20,  alfa: 0.55, bosquejo: true },
    "uso-cosa":           { color: [0.78, 0.79, 0.76], brillo: 14,  alfa: 1 },
    "uso-oscuro":         { color: [0.15, 0.16, 0.17], brillo: 46,  alfa: 1 },
    "uso-vidrio":         { color: [0.78, 0.90, 0.94], brillo: 90,  alfa: 0.4 },
    "uso-planta":         { color: [0.22, 0.52, 0.30], brillo: 14,  alfa: 1 },
    "uso-acento":         { color: [0.95, 0.70, 0.24], brillo: 40,  alfa: 1 },
    "uso-luz":            { color: [1.00, 0.86, 0.56], brillo: 30,  alfa: 0.96, propia: 0.92 },
    "uso-pantalla":       { color: [0.12, 0.42, 0.28], brillo: 60,  alfa: 1,    propia: 0.7 },
  };

  /* ---------- Matrices, columna primero, como las quiere WebGL ---------- */
  function m4() {
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
  }
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return o;
  }
  function tras(x, y, z) {
    const m = m4();
    m[12] = x;
    m[13] = y;
    m[14] = z;
    return m;
  }
  function rotX(a) {
    const m = m4(), c = Math.cos(a), s = Math.sin(a);
    m[5] = c; m[6] = s; m[9] = -s; m[10] = c;
    return m;
  }
  function rotY(a) {
    const m = m4(), c = Math.cos(a), s = Math.sin(a);
    m[0] = c; m[2] = -s; m[8] = s; m[10] = c;
    return m;
  }
  function rotZ(a) {
    const m = m4(), c = Math.cos(a), s = Math.sin(a);
    m[0] = c; m[1] = s; m[4] = -s; m[5] = c;
    return m;
  }
  /** Un punto pasado por una matriz de modelo (columna primero), sin la división de perspectiva. */
  function punto(m, p) {
    return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
            m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
            m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  }
  function persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2), m = new Float32Array(16);
    m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = (2 * f * n) / (n - f);
    return m;
  }
  // La normal se transforma con la inversa transpuesta; aquí las rotaciones son ortogonales, así que basta la 3×3.
  function normal3(m) {
    return new Float32Array([m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]);
  }

  /* ---------- Sombreadores ---------- */

  const VS_PIEZA = `
precision highp float;
attribute vec3 a_pos; attribute vec3 a_nor; attribute float a_cara;
uniform mat4 u_proy, u_modelo; uniform mat3 u_normal;
varying vec3 v_nor, v_cam, v_loc, v_nl; varying float v_cara;
void main(){
  vec4 m = u_modelo * vec4(a_pos, 1.0);
  v_cam = m.xyz; v_nor = u_normal * a_nor; v_loc = a_pos; v_nl = a_nor; v_cara = a_cara;
  gl_Position = u_proy * m;
}`;

  // u_comp va de 0 (alambre: el bosquejo) a 1 (sólido: la pieza terminada). La banda de luz recorre la pieza al compilar.
  const FS_PIEZA = `
precision highp float;
uniform vec3 u_color, u_luz, u_tinta, u_ojo; uniform float u_comp, u_brillo, u_alfa, u_altura, u_base, u_rejilla, u_resalta, u_propia;
varying vec3 v_nor, v_cam, v_loc, v_nl; varying float v_cara;
void main(){
  vec3 CLARO = mix(u_tinta, vec3(1.0), 0.72);        // la tinta encendida: el filo de la banda y el borde del bosquejo
  vec3 n = normalize(v_nor); if (!gl_FrontFacing) n = -n;
  // v_cam es el punto en el espacio del mueble, así que la dirección a la cámara sale del ojo (u_ojo) y no del origen. Con el
  // origen, una cara que mira hacia arriba quedaba «de canto» para la cuenta del borde y el bosquejo la pintaba entera.
  vec3 v = normalize(u_ojo - v_cam);
  float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);

  // La banda sube por la pieza según u_comp: debajo ya es sólido, encima todavía es alambre.
  // Se mide desde donde empieza la pieza (u_base), no desde su origen: un contorno centrado en cero tiene la mitad de sus
  // puntos en negativo, y sin esto esa mitad caía «debajo» de la banda y salía maciza aunque fuera un bosquejo.
  float y = (v_loc.y + v_loc.z * 0.8 + v_loc.x * 0.18 - u_base) / max(u_altura, 0.001);
  float s = mix(-0.9, 1.6, u_comp);
  float banda = 1.0 - smoothstep(0.0, 0.06, abs(y - s));

  if (y > s) {
    // Alambre: una rejilla de la tinta del tema sobre la superficie, más brillante en los bordes.
    // El eje que mira de frente a la cara no cuenta: una cara que cae justo en un plano de la rejilla (la de z = 0, por
    // ejemplo) saldría pintada entera, y el bosquejo se vería macizo.
    vec3 g = abs(fract(v_loc * u_rejilla + 0.5) - 0.5) + step(0.9, abs(normalize(v_nl)));
    float linea = 1.0 - smoothstep(0.035, 0.08, min(min(g.x, g.y), g.z));
    float a = max(linea * 0.7, smoothstep(0.25, 0.75, fres)) * (0.9 + 0.1 * u_resalta) * u_alfa;
    a = max(a, 0.05 * u_alfa);                        // un velo: el bosquejo tapa lo que tiene detrás y se lee como cuerpo
    vec3 c = mix(u_tinta, CLARO, max(banda, u_resalta * 0.5)) * (0.7 + banda);
    gl_FragColor = vec4(c * a, a);
    return;
  }

  // Sólido: difuso + un relleno frío por el otro lado + especular.
  vec3 alb = u_color;
  alb = mix(alb, alb * 0.82, 1.0 - abs(n.z));        // el canto se ve un poco más oscuro que la cara
  vec3 L = normalize(u_luz);
  float dif = max(dot(n, L), 0.0);
  float rel = max(dot(n, normalize(vec3(-0.5, -0.3, 0.6))), 0.0) * 0.20;
  vec3 h = normalize(L + v);
  float esp = pow(max(dot(n, h), 0.0), u_brillo) * 0.45;
  vec3 c = alb * (0.26 + 0.82 * dif + rel) + vec3(1.0, 0.96, 0.88) * esp;
  c = mix(c, u_color * (1.0 + 0.25 * fres), u_propia);   // lo que da luz (una ampolleta) no depende de la luz de la escena
  c += u_tinta * fres * 0.05;
  c += u_tinta * (0.03 + 0.4 * fres) * u_resalta;    // la pieza que se está mirando se enciende por el borde
  c = mix(c, CLARO, banda * 0.75);                   // el filo de la banda se ve encendido
  // El lienzo va con alfa premultiplicado (blendFunc(ONE, ONE_MINUS_SRC_ALPHA)): el color se multiplica por el alfa antes de
  // salir. Sin esto, una pieza traslúcida se suma a lo que hay detrás y en vez de verse tenue se ve encendida.
  gl_FragColor = vec4(c * u_alfa, u_alfa);
}`;

  const VS_PISO = `
precision highp float;
attribute vec2 a_pos; uniform mat4 u_proy; uniform float u_radio;
varying vec2 v_p;
void main(){ v_p = a_pos; gl_Position = u_proy * vec4(a_pos * u_radio, 0.0, 1.0); }`;

  // Rejilla en milímetros y una sombra blanda debajo de cada pieza.
  const FS_PISO = `
precision highp float;
uniform float u_radio, u_paso, u_aparece; uniform vec3 u_sombra[24]; uniform vec3 u_tinta; uniform int u_cuantas;
varying vec2 v_p;
void main(){
  vec2 mm = v_p * u_radio;
  float r = length(v_p);
  float lejos = 1.0 - smoothstep(0.45, 1.0, r);
  float rev = 1.0 - smoothstep(u_aparece * 1.4 - 0.2, u_aparece * 1.4, r);

  vec2 g = abs(fract(mm / u_paso + 0.5) - 0.5);
  float fina = 1.0 - smoothstep(0.004, 0.02, min(g.x, g.y));
  vec2 G = abs(fract(mm / (u_paso * 10.0) + 0.5) - 0.5);
  float gruesa = 1.0 - smoothstep(0.003, 0.012, min(G.x, G.y));

  float sombra = 0.0;
  for (int i = 0; i < 24; i++) {
    if (i >= u_cuantas) break;
    vec3 s = u_sombra[i];                       // x, y, radio (en mm)
    sombra = max(sombra, (1.0 - smoothstep(0.0, s.z, distance(mm, s.xy))) * 0.55);
  }

  float a = (fina * 0.09 + gruesa * 0.24) * lejos * rev;
  gl_FragColor = vec4(u_tinta * a, max(a, sombra * lejos * rev));
}`;

  /* ---------- El visor ---------- */

  const facil = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const entre = (x, a, b) => Math.max(a, Math.min(b, x));
  //: Cuánto se desfasan las copias de una misma pieza dentro de su turno: salen en abanico, no como un bloque.
  const ONDA = 0.3;

  /**
   * Crea el visor sobre un <canvas>.
   * @param {HTMLCanvasElement} lienzo
   * @param {Object} [opc] {alSinGL, alDibujar, alApuntar(pieza|null), alTocar(pieza|null)}
   * @returns {Object|null} null si no hay WebGL
   */
  V.crear = function (lienzo, opc) {
    const o = opc || {};
    const OPC = { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, powerPreference: "high-performance" };
    let gl = null;
    try {
      gl = lienzo.getContext("webgl2", OPC) || lienzo.getContext("webgl", OPC);
    } catch (e) {
      gl = null;
    }
    if (!gl) {
      if (o.alSinGL) o.alSinGL();
      return null;
    }

    function programa(vs, fs) {
      const mk = (tipo, src) => {
        const s = gl.createShader(tipo);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      return p;
    }

    let progPieza, progPiso, bufPiso;
    try {
      progPieza = programa(VS_PIEZA, FS_PIEZA);
      progPiso = programa(VS_PISO, FS_PISO);
    } catch (e) {
      if (o.alSinGL) o.alSinGL(e);
      return null;
    }
    bufPiso = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufPiso);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);

    const u = (p, n) => gl.getUniformLocation(p, n);
    const UP = {
      proy: u(progPieza, "u_proy"), modelo: u(progPieza, "u_modelo"), normal: u(progPieza, "u_normal"),
      color: u(progPieza, "u_color"), luz: u(progPieza, "u_luz"), ojo: u(progPieza, "u_ojo"), comp: u(progPieza, "u_comp"),
      brillo: u(progPieza, "u_brillo"), alfa: u(progPieza, "u_alfa"), altura: u(progPieza, "u_altura"), base: u(progPieza, "u_base"),
      propia: u(progPieza, "u_propia"),
      rejilla: u(progPieza, "u_rejilla"), tinta: u(progPieza, "u_tinta"), resalta: u(progPieza, "u_resalta"),
    };
    const US = {
      proy: u(progPiso, "u_proy"), radio: u(progPiso, "u_radio"), paso: u(progPiso, "u_paso"),
      aparece: u(progPiso, "u_aparece"), sombra: u(progPiso, "u_sombra"), cuantas: u(progPiso, "u_cuantas"),
      tinta: u(progPiso, "u_tinta"),
    };
    const APOS = gl.getAttribLocation(progPieza, "a_pos");
    const ANOR = gl.getAttribLocation(progPieza, "a_nor");
    const ACARA = gl.getAttribLocation(progPieza, "a_cara");
    const SPOS = gl.getAttribLocation(progPiso, "a_pos");

    // Estado del visor.
    const E = {
      // {buf, cuantos, modelo, medio, local, explota, material, altura, pieza, copia, fase, onda, abre, tono, …}.
      // «abre» es de cada cuerpo, no del conjunto: así un paso del armado puede mostrar una pieza saliendo y el resto en su
      // lugar. «tono» va de 1 (a todo color) a 0,18 (fantasma: la pieza que todavía no toca poner).
      cuerpos: [], bufs: [],
      // Dos encuadres: el conjunto armado y el abierto en el aire. La cámara va de uno al otro con «abre», así el proyecto
      // armado llena la pantalla y al separarse la cámara se aleja lo justo, en vez de dejarlo siempre chico.
      // [armado, abierto]: cada una [x0, y0, z0, x1, y1, z1] en mm.
      caja: [[-500, -500, 0, 500, 500, 100], [-500, -500, 0, 500, 500, 100]],
      giro: 0.6, alza: 0.45, zoom: 1,
      comp: 1,              // 0 alambre, 1 sólido
      t: 0,                 // el recorrido de abrir en el aire: 0 armado, 1 todo afuera
      dur: 1, turnos: 1,    // cuánto del recorrido ocupa cada turno, y cuántos turnos hay
      abre: 0,              // el promedio de lo que lleva abierto cada cuerpo: mueve la cámara
      aparece: 1,
      paso: null,           // las piezas del paso del armado que se está mirando, o null
      resalta: null,        // la pieza que se está mirando
      fijo: null,           // la pieza elegida para conversar con la IA: queda encendida cuando el puntero se va
      tinta: [0.17, 1.0, 0.48],
      cuadro: 0, reloj: 0, ultimo: 0,
      vg: 0, va: 0,         // la inercia de la órbita, en radianes por milisegundo
      orbita: 0, girado: 0, // la vuelta de presentación: radianes por segundo, y cuánto lleva
      proy: null, cam: null,
    };
    const quieto = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    function medirLienzo() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(lienzo.clientWidth * dpr));
      const h = Math.max(1, Math.round(lienzo.clientHeight * dpr));
      if (lienzo.width !== w || lienzo.height !== h) {
        lienzo.width = w;
        lienzo.height = h;
      }
      return w / h;
    }

    /**
     * La tinta del bosquejo y de la rejilla. Sin argumento la lee del `color` del lienzo, así sigue al tema por CSS
     * (`.visor canvas { color: var(--acento) }`) y el visor no sabe nada de temas.
     */
    function tinta(c) {
      if (Array.isArray(c) && c.length === 3) E.tinta = c.map(Number);
      else {
        let s = "";
        try {
          s = getComputedStyle(lienzo).color || "";
        } catch (e) {
          s = "";
        }
        const n = (s.match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number);
        if (n.length >= 3 && n.slice(0, 3).every(Number.isFinite)) {
          E.tinta = /^rgb/i.test(s) ? [n[0] / 255, n[1] / 255, n[2] / 255] : n.slice(0, 3);
        }
      }
      pedir();
    }

    /* ---------- El orden de salida ---------- */

    // La última pieza que se pone es la primera que sale. El turno de cada pieza sale del armado (el paso que la nombra); lo
    // que el armado no nombra (los tornillos de una muestra) va después de todo, o sea que sale primero. Lo que no se mueve
    // no ocupa turno: si lo ocupara, habría un tramo del recorrido en que no pasa nada.
    function ordenar(receta) {
      const paso = new Map();
      const armado = receta && Array.isArray(receta.armado) ? receta.armado : [];
      armado.forEach((a, i) => {
        for (const id of Array.isArray(a && a.piezas) ? a.piezas : []) if (!paso.has(id)) paso.set(id, i);
      });
      const ids = [];
      for (const c of E.cuerpos) if (!ids.includes(c.pieza)) ids.push(c.pieza);
      const rango = (id) => (paso.has(id) ? paso.get(id) : armado.length + ids.indexOf(id));
      const mueve = (c) => Math.hypot(c.explota[0], c.explota[1], c.explota[2]) > 0.01;
      const turnos = [...new Set(E.cuerpos.filter(mueve).map((c) => rango(c.pieza)))].sort((a, b) => b - a);
      const n = Math.max(1, turnos.length);
      E.turnos = n;
      E.dur = 1 / (1 + (n - 1) * 0.5);            // cada turno parte cuando el anterior va por la mitad
      // La marca de un grabado no es una copia más de su pieza: va pegada a ella y se mueve con ella (abajo).
      const marca = (c) => c.clase === "grabado";
      const copias = new Map();
      for (const c of E.cuerpos) if (!marca(c)) copias.set(c.pieza, (copias.get(c.pieza) || 0) + 1);
      const visto = new Map();
      for (const c of E.cuerpos) {
        if (marca(c)) continue;
        const g = Math.max(0, turnos.indexOf(rango(c.pieza)));
        const i = visto.get(c.pieza) || 0;
        visto.set(c.pieza, i + 1);
        const m = copias.get(c.pieza);
        c.fase = n > 1 ? g / (n - 1) : 0;
        c.turno = g;
        c.onda = m > 1 ? (ONDA * i) / (m - 1) : 0;
      }
      for (const c of E.cuerpos) {
        const suya = marca(c) && E.cuerpos.find((o) => !marca(o) && o.pieza === c.pieza && o.copia === c.copia);
        if (suya) { c.fase = suya.fase; c.turno = suya.turno; c.onda = suya.onda; }
      }
    }

    /** Cuánto lleva abierto un cuerpo cuando el recorrido va en `t`. */
    function curva(c, t) {
      const x = entre((t - c.fase * (1 - E.dur)) / E.dur, 0, 1);
      return facil(entre(x * (1 + ONDA) - c.onda, 0, 1));
    }

    function promediar() {
      let s = 0;
      for (const c of E.cuerpos) s += c.abre;
      E.abre = E.cuerpos.length ? s / E.cuerpos.length : 0;
    }

    /**
     * Pone una receta ya validada, o una muestra (ui/motor/muestras.js). Los cuerpos salen de ui/motor/cuerpos.js: las piezas
     * que corta la CNC, los extras que no (una barra) y los cuerpos sueltos de una muestra (un tornillo).
     */
    function poner(receta) {
      soltarCanal("abre");
      for (const b of E.bufs) gl.deleteBuffer(b);
      E.bufs = [];
      E.cuerpos = [];
      E.paso = null;
      E.resalta = null;
      tinta();
      if (!receta) E.fijo = null;

      const Geo = globalThis.TallaGeo, Cu = globalThis.TallaCuerpos;
      // Los cuerpos, y encima las marcas de los grabados de la capa creativa: no ocupan lugar, solo se ven.
      const cuerpos = Cu ? Cu.de(receta).concat(Cu.marcas ? Cu.marcas(receta) : []) : [];

      // Una malla por contorno, aunque haya varias copias: las copias de una pieza comparten el mismo arreglo.
      const mallas = new Map();
      const cajas = [[Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity],
                     [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]];
      for (const c of cuerpos) {
        let m = mallas.get(c.contorno);
        if (!m) {
          const v = Geo.extruir({ contorno: c.contorno, huecos: c.huecos, grueso: c.grueso });
          if (!v.length) continue;
          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
          E.bufs.push(buf);
          const caja = Geo.caja(Geo.leerContorno(c.contorno));
          m = {
            buf, cuantos: v.length / Geo.POR_VERTICE,
            medio: [caja.x + caja.ancho / 2, caja.y + caja.alto / 2, c.grueso / 2],
            altura: Math.max(caja.ancho, caja.alto, c.grueso),
            // Por dónde sube la banda al compilar: desde `base` y a lo largo de `rango`, medidos con la misma cuenta del sombreador.
            base: caja.y + caja.x * 0.18, rango: caja.alto + c.grueso * 0.8 + caja.ancho * 0.18,
            // La caja de la pieza en sus propias coordenadas: sus 8 esquinas, ya giradas, dan el tamaño real del conjunto.
            local: [caja.x, caja.y, 0, caja.x + caja.ancho, caja.y + caja.alto, c.grueso],
          };
          mallas.set(c.contorno, m);
        }
        const r = c.rot;
        const modelo = mul(
          tras(c.pos[0], c.pos[1], c.pos[2]),
          mul(rotZ((r[2] * Math.PI) / 180), mul(rotY((r[1] * Math.PI) / 180), rotX((r[0] * Math.PI) / 180)))
        );
        const clase = c.clase || "";
        const material = V.MATERIALES[clase === "cola" || clase === "idea" || clase === "pared" ? clase : c.material] || V.MATERIALES.mdf;
        // La caja del conjunto: las 8 esquinas de cada cuerpo, ya giradas y puestas en su lugar. Se mide dos veces, armado
        // (s = 0) y abierto (s = 1), para que la cámara encuadre bien las dos y se mueva entre ellas al abrirlo.
        const ex = c.explota;
        const suya = [Infinity, Infinity, -Infinity, -Infinity];
        for (const ix of [0, 3]) {
          for (const iy of [1, 4]) {
            for (const iz of [2, 5]) {
              const q = punto(modelo, [m.local[ix], m.local[iy], m.local[iz]]);
              suya[0] = Math.min(suya[0], q[0]);
              suya[1] = Math.min(suya[1], q[1]);
              suya[2] = Math.max(suya[2], q[0]);
              suya[3] = Math.max(suya[3], q[1]);
              for (const s of [0, 1]) {
                const k = cajas[s];
                for (let j = 0; j < 3; j++) {
                  const v = q[j] + ex[j] * s;
                  k[j] = Math.min(k[j], v);
                  k[j + 3] = Math.max(k[j + 3], v);
                }
              }
            }
          }
        }
        E.cuerpos.push({
          buf: m.buf, cuantos: m.cuantos, modelo, medio: m.medio, altura: m.altura, base: m.base, rango: m.rango, local: m.local,
          // La sombra sale de lo que el cuerpo ocupa mirado desde arriba, ya girado: una barra acostada da una sombra larga.
          sombra: Math.max(20, Math.hypot(suya[2] - suya[0], suya[3] - suya[1]) * 0.6),
          explota: ex, material, pieza: c.id, copia: c.copia, cnc: !!c.cnc, clase,
          // La idea de un objeto no tiene material todavía: siempre es bosquejo. La pared de una muestra tampoco es madera,
          // ni el lugar o la persona de un proyecto en uso.
          bosquejo: clase === "idea" || clase === "pared" || (clase === "uso" && !!material.bosquejo),
          // Lo que no es del proyecto (ui/motor/uso.js): no hace sombra, no se toca, no lleva nombre y se apaga al abrirlo.
          uso: clase === "uso",
          fase: 0, turno: 0, onda: 0, abre: 0, tono: 1,
        });
      }
      // Las piezas elegidas siguen elegidas en la receta nueva, si todavía existen: un cambio que quitó una la suelta.
      if (E.fijo !== null) {
        E.fijo = E.fijo.filter((p) => E.cuerpos.some((c) => c.pieza === p));
        if (!E.fijo.length) E.fijo = null;
      }
      E.resalta = E.fijo;
      if (!E.cuerpos.length) {
        pedir();
        return;
      }
      E.caja = cajas;
      ordenar(receta);
      for (const c of E.cuerpos) c.abre = curva(c, E.t);
      promediar();
      pedir();
    }

    function dibujar() {
      const asp = medirLienzo();
      gl.viewport(0, 0, lienzo.width, lienzo.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      // El encuadre va del conjunto armado al abierto, siguiendo la animación.
      const abre = E.abre;
      const caja = E.caja[0].map((v, i) => v + (E.caja[1][i] - v) * abre);
      const centro = [(caja[0] + caja[3]) / 2, (caja[1] + caja[4]) / 2, (caja[2] + caja[5]) / 2];
      const radio = Math.max(50, Math.hypot(caja[3] - caja[0], caja[4] - caja[1], caja[5] - caja[2]) / 2);
      // La distancia sale de la caja ya girada, no de la esfera que la envuelve: una pieza larga y plana llena la pantalla en
      // vez de quedar chica en medio de mucho aire. ex/ey son su medio ancho y medio alto vistos desde la cámara.
      const giroCam = mul(rotX(-Math.PI / 2 + E.alza), rotZ(E.giro));
      let ex = 0, ey = 0, ez = 0;
      for (const ix of [0, 3]) {
        for (const iy of [1, 4]) {
          for (const iz of [2, 5]) {
            const q = punto(giroCam, [caja[ix] - centro[0], caja[iy] - centro[1], caja[iz] - centro[2]]);
            ex = Math.max(ex, Math.abs(q[0]));
            ey = Math.max(ey, Math.abs(q[1]));
            ez = Math.max(ez, Math.abs(q[2]));
          }
        }
      }
      const tan = Math.tan(0.72 / 2);
      const dist = (Math.max(ex / (tan * Math.max(asp, 0.4)), ey / tan) * 1.14 + ez) / Math.max(E.zoom, 0.2);
      const vista = mul(tras(0, 0, -dist), mul(giroCam, tras(-centro[0], -centro[1], -centro[2])));
      const proy = mul(persp(0.72, asp, Math.max(1, dist * 0.02), dist * 6), vista);
      E.proy = proy;
      E.cam = { centro, dist, tan, asp, giro: E.giro, alza: E.alza };

      // Piso: rejilla y sombras. Se dibuja primero y sin escribir profundidad, así nada lo tapa mal.
      gl.useProgram(progPiso);
      gl.depthMask(false);
      gl.uniformMatrix4fv(US.proy, false, proy);
      gl.uniform1f(US.radio, radio * 4);
      gl.uniform1f(US.paso, 10);                    // rejilla cada 10 mm, gruesa cada 100
      gl.uniform1f(US.aparece, E.aparece);
      gl.uniform3fv(US.tinta, E.tinta);
      const s = new Float32Array(24 * 3);
      let cuantas = 0;
      for (const c of E.cuerpos) {
        if (cuantas >= 24) break;
        if (c.bosquejo || c.uso) continue;          // una idea no pesa: no hace sombra. Lo que no es del proyecto, tampoco
        const t = c.abre;
        const medio = punto(c.modelo, c.medio);     // ya rotado: una pieza de canto proyecta su sombra donde está
        s[cuantas * 3] = medio[0] + c.explota[0] * t;
        s[cuantas * 3 + 1] = medio[1] + c.explota[1] * t;
        // Una pieza apagada apenas marca el piso: si no, el fantasma pesa más que la pieza que sí toca poner.
        s[cuantas * 3 + 2] = c.sombra * (0.3 + 0.7 * c.tono);
        cuantas++;
      }
      gl.uniform3fv(US.sombra, s);
      gl.uniform1i(US.cuantas, cuantas);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufPiso);
      gl.enableVertexAttribArray(SPOS);
      gl.vertexAttribPointer(SPOS, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.disableVertexAttribArray(SPOS);
      gl.depthMask(true);

      // Piezas.
      gl.useProgram(progPieza);
      gl.uniformMatrix4fv(UP.proy, false, proy);
      // La luz principal va con la cámara: arriba, a la izquierda y hacia quien mira, como en la foto de un producto. Fija en
      // el mueble, la cara que queda al frente salía a contraluz en cuanto se giraba. Se pasa al espacio del mueble con la
      // traspuesta de giroCam.
      const LC = [-0.5, 0.5, 0.7];
      gl.uniform3f(UP.luz,
        giroCam[0] * LC[0] + giroCam[1] * LC[1] + giroCam[2] * LC[2],
        giroCam[4] * LC[0] + giroCam[5] * LC[1] + giroCam[6] * LC[2],
        giroCam[8] * LC[0] + giroCam[9] * LC[1] + giroCam[10] * LC[2]);
      // El ojo en el espacio del mueble: la cámara está a `dist` del centro, por el eje que giroCam lleva hacia la pantalla.
      gl.uniform3f(UP.ojo, centro[0] + giroCam[2] * dist, centro[1] + giroCam[6] * dist, centro[2] + giroCam[10] * dist);
      gl.uniform3fv(UP.tinta, E.tinta);
      // Lo que no es del proyecto se apaga a medida que el proyecto se abre en el aire: ahí se miran las piezas.
      const alfaDe = (c) => c.material.alfa * c.tono * (c.uso ? Math.max(0, 1 - E.abre * 2.5) : 1);
      const opacas = [], traslucidas = [];
      for (const c of E.cuerpos) {
        const a = alfaDe(c);
        if (a <= 0.01) continue;
        (a < 1 ? traslucidas : opacas).push(c);
      }

      // El bosquejo es de líneas, pero se lee como cuerpo: una primera pasada escribe solo la profundidad, y la segunda pinta
      // nada más que lo que queda adelante. Sin esto se ven las líneas de atrás a través de las de adelante y un mueble de
      // ocho piezas es una maraña.
      if (E.comp < 1 || opacas.some((c) => c.bosquejo)) {
        gl.colorMask(false, false, false, false);
        for (const c of opacas) pintar(c);
        gl.colorMask(true, true, true, true);
        gl.depthFunc(gl.LEQUAL);
      }
      for (const c of opacas) pintar(c);
      gl.depthFunc(gl.LESS);
      // Las translúcidas al final, de atrás hacia adelante, y sin escribir profundidad.
      if (traslucidas.length) {
        const hondo = (c) => punto(vista, punto(c.modelo, c.medio))[2];
        traslucidas.sort((a, b) => hondo(a) - hondo(b));
        gl.depthMask(false);
        for (const c of traslucidas) pintar(c);
        gl.depthMask(true);
      }

      function pintar(c) {
        const t = c.abre;
        const modelo = mul(tras(c.explota[0] * t, c.explota[1] * t, c.explota[2] * t), c.modelo);
        gl.uniformMatrix4fv(UP.modelo, false, modelo);
        gl.uniformMatrix3fv(UP.normal, false, normal3(modelo));
        gl.uniform3fv(UP.color, c.material.color);
        gl.uniform1f(UP.brillo, c.material.brillo);
        gl.uniform1f(UP.alfa, alfaDe(c));
        gl.uniform1f(UP.propia, c.material.propia || 0);
        gl.uniform1f(UP.altura, c.rango);
        gl.uniform1f(UP.base, c.base);
        gl.uniform1f(UP.comp, c.bosquejo ? 0 : E.comp);
        gl.uniform1f(UP.resalta, resaltada(c.pieza) ? 1 : 0);
        // La rejilla del bosquejo se mide con la pieza: unos 14 cuadros a lo largo de su lado mayor, sea un
        // número de 15 cm o un banco de 90. Con un paso fijo en milímetros, lo grande se ve relleno.
        gl.uniform1f(UP.rejilla, 14 / Math.max(c.altura, 1));
        gl.bindBuffer(gl.ARRAY_BUFFER, c.buf);
        const paso = 7 * 4;
        gl.enableVertexAttribArray(APOS);
        gl.vertexAttribPointer(APOS, 3, gl.FLOAT, false, paso, 0);
        gl.enableVertexAttribArray(ANOR);
        gl.vertexAttribPointer(ANOR, 3, gl.FLOAT, false, paso, 12);
        gl.enableVertexAttribArray(ACARA);
        gl.vertexAttribPointer(ACARA, 1, gl.FLOAT, false, paso, 24);
        gl.drawArrays(gl.TRIANGLES, 0, c.cuantos);
      }
      // Cada pasada apaga los atributos que prendió. Si quedan prendidos, apuntan al arreglo de una pieza; al poner otro
      // proyecto ese arreglo se borra, y el piso del cuadro siguiente no se dibuja («no buffer is bound to enabled attribute»).
      gl.disableVertexAttribArray(APOS);
      gl.disableVertexAttribArray(ANOR);
      gl.disableVertexAttribArray(ACARA);

      if (o.alDibujar) o.alDibujar();
    }

    function pedir() {
      if (E.cuadro || E.reloj) return;
      E.cuadro = requestAnimationFrame(() => {
        E.cuadro = 0;
        dibujar();
      });
    }

    /* ---------- Animaciones ---------- */

    // Varias cosas se mueven a la vez (el bosquejo se compila mientras el piso aparece y la cámara gira), así que cada una
    // tiene su canal y un solo reloj las lleva todas y dibuja una vez por cuadro. Una animación nueva en un canal reemplaza a
    // la anterior, y la promesa de la anterior se cumple igual: nadie queda esperando algo que ya no va a pasar.
    const suave = (x) => x * x * (3 - 2 * x);
    const canales = new Map();

    function soltarCanal(canal) {
      const a = canales.get(canal);
      if (!a) return;
      canales.delete(canal);
      a.listo();
    }

    function arrancar() {
      if (E.reloj) return;
      if (E.cuadro) {
        cancelAnimationFrame(E.cuadro);
        E.cuadro = 0;
      }
      E.ultimo = 0;
      E.reloj = requestAnimationFrame(tic);
    }

    function tic(ahora) {
      E.reloj = 0;
      const dt = E.ultimo ? Math.min(64, ahora - E.ultimo) : 16;
      E.ultimo = ahora;
      let vivo = false;
      for (const [canal, a] of [...canales]) {
        if (!a.t0) a.t0 = ahora;
        const x = entre((ahora - a.t0) / a.ms, 0, 1);
        a.cada(suave(x));
        if (x >= 1) {
          if (canales.get(canal) === a) canales.delete(canal);
          a.listo();
        } else vivo = true;
      }
      if (mover(dt)) vivo = true;
      dibujar();
      if (vivo || canales.size) E.reloj = requestAnimationFrame(tic);
    }

    /** Corre `cada(s)` con s de 0 a 1 durante `ms`. Con «reducir movimiento» salta al final. */
    function animar(canal, cada, ms) {
      soltarCanal(canal);
      if (quieto() || !(ms > 0)) {
        cada(1);
        pedir();
        return Promise.resolve();
      }
      return new Promise((listo) => {
        canales.set(canal, { cada, ms, t0: 0, listo });
        arrancar();
      });
    }

    const llevar = (canal, campo, hasta, ms) => {
      const desde = E[campo];
      return animar(canal, (s) => { E[campo] = desde + (hasta - desde) * s; }, ms);
    };

    /** La inercia de la órbita y la vuelta de presentación. Devuelve si algo se sigue moviendo. */
    function mover(dt) {
      if (punteros.size) return false;
      let vivo = false;
      if (Math.abs(E.vg) > 2e-5 || Math.abs(E.va) > 2e-5) {
        E.giro += E.vg * dt;
        E.alza = entre(E.alza + E.va * dt, -1.45, 1.45);
        const roce = Math.pow(0.9, dt / 16.7);
        E.vg *= roce;
        E.va *= roce;
        vivo = true;
      } else E.vg = E.va = 0;
      if (E.orbita) {
        // Una vuelta y se queda quieto: el objeto se presenta, no se pone a girar para siempre.
        const falta = Math.PI * 2 - E.girado;
        const d = ((E.orbita * dt) / 1000) * entre(falta / 0.7, 0.08, 1) * entre(E.girado / 0.3 + 0.1, 0, 1);
        E.giro += d;
        E.girado += Math.abs(d);
        if (falta <= 0.004) E.orbita = 0;
        else vivo = true;
      }
      return vivo;
    }

    /**
     * El conjunto, pieza por pieza: `destino(cuerpo)` devuelve {abre, tono} para cada uno. `E.abre` queda en el promedio, que
     * es lo que usa la cámara para encuadrar entre el conjunto armado y el abierto.
     */
    function repartir(destino, ms) {
      if (!E.cuerpos.length) return Promise.resolve();
      const cs = E.cuerpos;
      const de = cs.map((c) => [c.abre, c.tono]);
      const a = cs.map(destino);
      return animar("abre", (s) => {
        cs.forEach((c, i) => {
          c.abre = de[i][0] + (a[i].abre - de[i][0]) * s;
          c.tono = de[i][1] + (a[i].tono - de[i][1]) * s;
        });
        promediar();
      }, ms);
    }

    /** Lleva el recorrido a `hasta`. Si venía de un paso del armado, cada pieza llega a su curva sin saltar. */
    function recorrer(hasta, ms) {
      const cs = E.cuerpos, t0 = E.t;
      const de = cs.map((c) => [c.abre - curva(c, t0), c.tono]);
      E.paso = null;
      return animar("abre", (s) => {
        E.t = t0 + (hasta - t0) * s;
        cs.forEach((c, i) => {
          c.abre = entre(curva(c, E.t) + de[i][0] * (1 - s), 0, 1);
          c.tono = de[i][1] + (1 - de[i][1]) * s;
        });
        promediar();
      }, ms);
    }

    /* ---------- Dónde está cada pieza en la pantalla ---------- */

    function aPantalla(p) {
      const m = E.proy, w = lienzo.clientWidth, h = lienzo.clientHeight;
      const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
      const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
      const q = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      const k = q > 1e-6 ? q : 1e-6;
      return [(x / k * 0.5 + 0.5) * w, (0.5 - (y / k) * 0.5) * h, q];
    }

    /**
     * Cada cuerpo en píxeles del lienzo: dónde está ahora (x, y) y dónde va cuando está puesto (x0, y0). Con eso la interfaz
     * pone el nombre de cada pieza y la línea que la une con su lugar. `hondo` crece hacia el fondo.
     */
    function rotulos() {
      if (!E.proy) return [];
      return E.cuerpos.filter((c) => c.clase !== "grabado" && !c.uso).map((c) => {
        const casa = punto(c.modelo, c.medio);
        const aqui = [casa[0] + c.explota[0] * c.abre, casa[1] + c.explota[1] * c.abre, casa[2] + c.explota[2] * c.abre];
        const a = aPantalla(aqui), b = aPantalla(casa);
        return { pieza: c.pieza, copia: c.copia, x: a[0], y: a[1], x0: b[0], y0: b[1], hondo: a[2], abre: c.abre,
          tono: c.tono, cnc: c.cnc, clase: c.clase, turno: c.turno };
      });
    }

    const girar3 = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2],
      m[2] * v[0] + m[6] * v[1] + m[10] * v[2]];
    const alLocal = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[4] * v[0] + m[5] * v[1] + m[6] * v[2],
      m[8] * v[0] + m[9] * v[1] + m[10] * v[2]];

    /**
     * Qué pieza hay debajo de un punto del lienzo (en píxeles de CSS), o null. Un rayo desde la cámara contra la caja de
     * cada cuerpo, en las coordenadas del cuerpo: los huecos no cuentan, y para apuntar con el dedo es mejor así.
     */
    function apuntar(px, py) {
      const k = E.cam;
      if (!k || !E.cuerpos.length) return null;
      const w = lienzo.clientWidth || 1, h = lienzo.clientHeight || 1;
      const inv = mul(rotZ(-k.giro), rotX(Math.PI / 2 - k.alza));       // la inversa del giro de la cámara
      const d = girar3(inv, [((px / w) * 2 - 1) * k.tan * k.asp, (1 - (py / h) * 2) * k.tan, -1]);
      const oc = girar3(inv, [0, 0, k.dist]);
      const origen = [k.centro[0] + oc[0], k.centro[1] + oc[1], k.centro[2] + oc[2]];
      let cerca = Infinity, quien = null;
      for (const c of E.cuerpos) {
        if (c.tono < 0.5 || c.clase === "pared" || c.uso) continue;     // un fantasma no se toca, y la pared no es una pieza
        const m = c.modelo;
        const q = [origen[0] - m[12] - c.explota[0] * c.abre, origen[1] - m[13] - c.explota[1] * c.abre,
          origen[2] - m[14] - c.explota[2] * c.abre];
        const lo = alLocal(m, q), ld = alLocal(m, d);
        let t0 = 0, t1 = Infinity;
        for (let i = 0; i < 3 && t0 <= t1; i++) {
          const a = c.local[i], b = c.local[i + 3];
          if (Math.abs(ld[i]) < 1e-9) {
            if (lo[i] < a || lo[i] > b) t0 = Infinity;
            continue;
          }
          let u0 = (a - lo[i]) / ld[i], u1 = (b - lo[i]) / ld[i];
          if (u0 > u1) [u0, u1] = [u1, u0];
          t0 = Math.max(t0, u0);
          t1 = Math.min(t1, u1);
        }
        if (t0 <= t1 && t0 < cerca) {
          cerca = t0;
          quien = c;
        }
      }
      return quien ? { pieza: quien.pieza, copia: quien.copia, cnc: quien.cnc, clase: quien.clase } : null;
    }

    /** Si la pieza va encendida: la que apunta el puntero, o una de las elegidas para conversar. */
    const resaltada = (pieza) => E.resalta !== null && (Array.isArray(E.resalta) ? E.resalta.includes(pieza) : E.resalta === pieza);
    function resaltar(pieza) {
      const p = pieza === undefined || pieza === "" ? null : pieza;
      if (E.resalta === p) return;
      E.resalta = p;
      pedir();
    }

    /* ---------- Gestos: órbita con inercia, zoom, apuntar y tocar ---------- */

    const punteros = new Map();
    let gesto = null;
    const enLienzo = (e) => {
      const r = lienzo.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };

    lienzo.addEventListener("pointerdown", (e) => {
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      E.vg = E.va = 0;
      E.orbita = 0;                                 // quien toma el objeto con la mano lo manda
      soltarCanal("cam");
      if (punteros.size === 1) {
        gesto = { x: e.clientX, y: e.clientY, giro: E.giro, alza: E.alza, movio: false, t: performance.now(),
          ug: E.giro, ua: E.alza, vg: 0, va: 0 };
      } else if (punteros.size === 2) {
        const [a, b] = [...punteros.values()];
        gesto = { pellizco: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom: E.zoom, movio: true };
      }
      lienzo.setPointerCapture(e.pointerId);
    });
    lienzo.addEventListener("pointermove", (e) => {
      if (!punteros.has(e.pointerId)) {
        // Sin apretar: el puntero pasa por encima y la pieza de abajo se enciende.
        if (e.pointerType === "mouse" && !punteros.size) {
          const [x, y] = enLienzo(e);
          const q = apuntar(x, y);
          const id = q ? q.pieza : E.fijo;
          if (id !== E.resalta) {
            resaltar(id);
            if (o.alApuntar) o.alApuntar(q);
          }
        }
        return;
      }
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      if (!gesto) return;
      if (gesto.pellizco && punteros.size === 2) {
        const [a, b] = [...punteros.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        E.zoom = entre(gesto.zoom * (d / gesto.pellizco), 0.3, 6);
      } else if (!gesto.pellizco) {
        // Hasta 4 px es un toque, no un arrastre: así tocar una pieza no la gira.
        if (!gesto.movio && Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) < 4) return;
        gesto.movio = true;
        E.giro = gesto.giro + (e.clientX - gesto.x) * 0.008;
        E.alza = entre(gesto.alza - (e.clientY - gesto.y) * 0.006, -1.45, 1.45);
        const ahora = performance.now(), dt = Math.max(1, ahora - gesto.t);
        gesto.vg = (E.giro - gesto.ug) / dt;
        gesto.va = (E.alza - gesto.ua) / dt;
        gesto.t = ahora;
        gesto.ug = E.giro;
        gesto.ua = E.alza;
      }
      pedir();
    });
    const soltar = (e) => {
      if (!punteros.has(e.pointerId)) return;
      punteros.delete(e.pointerId);
      const g = gesto;
      if (punteros.size) return;
      gesto = null;
      if (!g || e.type === "pointercancel") return;
      if (!g.pellizco && !g.movio) {
        const [x, y] = enLienzo(e);
        if (o.alTocar) o.alTocar(apuntar(x, y));
        return;
      }
      // Soltar en movimiento: el objeto sigue girando y se frena solo.
      if (!g.pellizco && !quieto() && performance.now() - g.t < 90) {
        E.vg = entre(g.vg, -0.012, 0.012);
        E.va = entre(g.va, -0.008, 0.008);
        arrancar();
      }
    };
    lienzo.addEventListener("pointerup", soltar);
    lienzo.addEventListener("pointercancel", soltar);
    lienzo.addEventListener("pointerleave", () => {
      if (punteros.size || E.resalta === E.fijo) return;
      resaltar(E.fijo);
      if (o.alApuntar) o.alApuntar(null);
    });
    lienzo.addEventListener("wheel", (e) => {
      e.preventDefault();
      E.zoom = entre(E.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), 0.3, 6);
      pedir();
    }, { passive: false });

    const alCambiarTamano = () => pedir();
    window.addEventListener("resize", alCambiarTamano);
    // El lienzo también cambia de forma sin que cambie la ventana (se muda de la escena a la mesa, o crece el texto de al
    // lado): sin volver a dibujar, el cuadro anterior queda estirado.
    const mirador = typeof ResizeObserver === "function" ? new ResizeObserver(alCambiarTamano) : null;
    if (mirador) mirador.observe(lienzo);

    return {
      poner,
      /**
       * Abrir en el aire, animado: 0 armado, 1 todas las piezas afuera. Sale de cualquier paso del armado. Sin `ms` demora
       * según cuántos turnos hay: dos piezas no necesitan lo mismo que nueve.
       */
      explotar: (t, ms) => recorrer(entre(t, 0, 1), ms === undefined ? Math.min(2600, 900 + 240 * (E.turnos - 1)) : ms),
      /** El mismo recorrido, al tiro y sin animar: para arrastrarlo con el dedo. */
      recorrido: (t) => {
        soltarCanal("abre");
        E.paso = null;
        E.t = entre(Number(t) || 0, 0, 1);
        for (const c of E.cuerpos) {
          c.abre = curva(c, E.t);
          c.tono = 1;
        }
        promediar();
        pedir();
      },
      /**
       * Un paso del armado: las piezas de `ahora` salen al aire para que se vea de dónde vienen, las de `antes` ya están
       * puestas, y las que faltan quedan de fantasma. Con `null` vuelve a como estaba (según el recorrido).
       */
      paso: (ahora, antes, ms) => {
        if (!ahora) {
          E.paso = null;
          return repartir((c) => ({ abre: curva(c, E.t), tono: 1 }), ms === undefined ? 600 : ms);
        }
        const suyas = new Set(ahora), puestas = new Set(antes || []);
        E.paso = [...suyas];
        return repartir((c) => (suyas.has(c.pieza) ? { abre: 1, tono: 1 }
          : puestas.has(c.pieza) ? { abre: 0, tono: 1 } : { abre: 0, tono: 0.18 }), ms === undefined ? 600 : ms);
      },
      /** 0 malla de alambre (el bosquejo), 1 sólido. */
      compilar: (t, ms) => llevar("comp", "comp", entre(t, 0, 1), ms === undefined ? 1200 : ms),
      /** El piso aparece de adentro hacia afuera. */
      aparecer: (t, ms) => llevar("aparece", "aparece", entre(t, 0, 1), ms === undefined ? 700 : ms),
      girar: (giro, alza) => {
        if (giro !== undefined) E.giro = giro;
        if (alza !== undefined) E.alza = alza;
        pedir();
      },
      /** Lleva la cámara a una vista, por el lado corto. */
      mirar: (giro, alza, ms) => {
        E.vg = E.va = 0;
        E.orbita = 0;
        const g0 = E.giro, a0 = E.alza;
        let dg = (giro - g0) % (Math.PI * 2);
        if (dg > Math.PI) dg -= Math.PI * 2;
        if (dg < -Math.PI) dg += Math.PI * 2;
        const a1 = entre(alza === undefined ? a0 : alza, -1.45, 1.45);
        return animar("cam", (s) => {
          E.giro = g0 + dg * s;
          E.alza = a0 + (a1 - a0) * s;
        }, ms === undefined ? 700 : ms);
      },
      /** La vuelta de presentación: una vuelta lenta y se detiene. `false` la corta. Con «reducir movimiento» no parte. */
      orbitar: (v) => {
        E.orbita = v && !quieto() ? (v === true ? 0.32 : Number(v) || 0) : 0;
        E.girado = 0;
        if (E.orbita) arrancar();
      },
      zoom: (z) => {
        E.zoom = entre(z, 0.3, 6);
        pedir();
      },
      tinta, rotulos, apuntar, resaltar,
      /** Deja encendidas las piezas elegidas para conversar (un id o una lista), o ninguna con null. El puntero las tapa
       *  mientras pasa. «fijo» queda como lista, o null. */
      fijar: (piezas) => {
        const l = (Array.isArray(piezas) ? piezas : [piezas]).filter((p) => typeof p === "string" && p);
        E.fijo = l.length ? l : null;
        resaltar(E.fijo);
      },
      /** Para mirar y para las pruebas. «caja» es el conjunto armado en mm: [x0, y0, z0, x1, y1, z1]. */
      estado: () => ({ giro: E.giro, alza: E.alza, zoom: E.zoom, comp: E.comp, abre: E.abre, t: E.t, turnos: E.turnos,
        paso: E.paso, resalta: E.resalta, fijo: E.fijo, orbita: E.orbita, tinta: E.tinta.slice(),
        cuerpos: E.cuerpos.length, deUso: E.cuerpos.filter((c) => c.uso).length, caja: E.caja[0].slice(), cajaAbierta: E.caja[1].slice(),
        piezas: E.cuerpos.map((c) => ({ pieza: c.pieza, copia: c.copia, abre: c.abre, tono: c.tono, turno: c.turno,
          cnc: c.cnc })) }),
      pedir,
      destruir: () => {
        if (E.cuadro) cancelAnimationFrame(E.cuadro);
        if (E.reloj) cancelAnimationFrame(E.reloj);
        E.cuadro = E.reloj = 0;
        for (const a of [...canales.values()]) a.listo();
        canales.clear();
        window.removeEventListener("resize", alCambiarTamano);
        if (mirador) mirador.disconnect();
        for (const b of E.bufs) gl.deleteBuffer(b);
        E.bufs = [];
        E.cuerpos = [];
      },
    };
  };

  globalThis.TallaVisor = V;
})();
