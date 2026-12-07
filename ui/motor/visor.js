// Visor 3D de Talla: WebGL propio, sin librerías. Muestra las piezas de una receta armadas, las separa en el aire (vista
// explosionada) y pasa de malla de alambre a sólido.
//
// El álgebra de matrices, el esquema de atributos (posición, normal, cara) y la idea de «compilar» de alambre a sólido vienen de
// pieza/docs/portada3d.js. Lo nuevo: las unidades son milímetros, la cámara encuadra sola, los materiales son los de verdad
// (MDF, terciado, pino, acrílico, PVC…) y la explosión sale de los datos de la receta, no de un guion escrito a mano.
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
varying vec3 v_nor, v_cam, v_loc; varying float v_cara;
void main(){
  vec4 m = u_modelo * vec4(a_pos, 1.0);
  v_cam = m.xyz; v_nor = u_normal * a_nor; v_loc = a_pos; v_cara = a_cara;
  gl_Position = u_proy * m;
}`;

  // u_comp va de 0 (alambre: el bosquejo) a 1 (sólido: la pieza terminada). La banda de luz recorre la pieza al compilar.
  const FS_PIEZA = `
precision highp float;
uniform vec3 u_color, u_luz; uniform float u_comp, u_brillo, u_alfa, u_altura, u_rejilla;
varying vec3 v_nor, v_cam, v_loc; varying float v_cara;
const vec3 AMBAR = vec3(1.0, 0.69, 0.125);
void main(){
  vec3 n = normalize(v_nor); if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(-v_cam);
  float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);

  // La banda sube por la pieza según u_comp: debajo ya es sólido, encima todavía es alambre.
  float y = (v_loc.y + v_loc.z * 0.8 + v_loc.x * 0.18) / max(u_altura, 0.001);
  float s = mix(-0.9, 1.6, u_comp);
  float banda = 1.0 - smoothstep(0.0, 0.06, abs(y - s));

  if (y > s) {
    // Alambre: una rejilla ámbar sobre la superficie, más brillante en los bordes.
    vec3 g = abs(fract(v_loc * u_rejilla + 0.5) - 0.5);
    float linea = 1.0 - smoothstep(0.035, 0.08, min(min(g.x, g.y), g.z));
    float a = max(linea * 0.7, smoothstep(0.25, 0.75, fres)) * 0.9;
    if (a < 0.02) discard;
    vec3 c = mix(AMBAR, vec3(1.0, 0.93, 0.75), banda) * (0.7 + banda);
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
  c += AMBAR * fres * 0.06;
  c = mix(c, vec3(1.0, 0.93, 0.75), banda * 0.75);   // el filo de la banda se ve encendido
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
uniform float u_radio, u_paso, u_aparece; uniform vec3 u_sombra[24]; uniform int u_cuantas;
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

  float a = (fina * 0.10 + gruesa * 0.22) * lejos * rev;
  vec3 c = vec3(0.55, 0.60, 0.68);
  gl_FragColor = vec4(c * a, max(a, sombra * lejos * rev));
}`;

  /* ---------- El visor ---------- */

  /**
   * Crea el visor sobre un <canvas>.
   * @param {HTMLCanvasElement} lienzo
   * @param {Object} [opc] {alSinGL}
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
      color: u(progPieza, "u_color"), luz: u(progPieza, "u_luz"), comp: u(progPieza, "u_comp"),
      brillo: u(progPieza, "u_brillo"), alfa: u(progPieza, "u_alfa"), altura: u(progPieza, "u_altura"),
      rejilla: u(progPieza, "u_rejilla"),
    };
    const US = {
      proy: u(progPiso, "u_proy"), radio: u(progPiso, "u_radio"), paso: u(progPiso, "u_paso"),
      aparece: u(progPiso, "u_aparece"), sombra: u(progPiso, "u_sombra"), cuantas: u(progPiso, "u_cuantas"),
    };
    const APOS = gl.getAttribLocation(progPieza, "a_pos");
    const ANOR = gl.getAttribLocation(progPieza, "a_nor");
    const ACARA = gl.getAttribLocation(progPieza, "a_cara");
    const SPOS = gl.getAttribLocation(progPiso, "a_pos");

    // Estado del visor.
    const E = {
      // {buf, cuantos, centro, modelo, explota, material, altura, pieza, abre, tono}. «abre» es de cada cuerpo, no del conjunto:
      // así un paso del armado puede mostrar una pieza saliendo y el resto en su lugar. «tono» va de 1 (a todo color) a 0,18
      // (fantasma: la pieza que todavía no toca poner).
      cuerpos: [],
      // Dos encuadres: el conjunto armado y el abierto en el aire. La cámara va de uno al otro con «abre», así el proyecto
      // armado llena la pantalla y al separarse la cámara se aleja lo justo, en vez de dejarlo siempre chico.
      // [armado, abierto]: cada una [x0, y0, z0, x1, y1, z1] en mm.
      caja: [[-500, -500, 0, 500, 500, 100], [-500, -500, 0, 500, 500, 100]],
      giro: 0.6, alza: 0.45, zoom: 1,
      comp: 1,              // 0 alambre, 1 sólido
      abre: 0,              // 0 armado, 1 explotado
      aparece: 1,
      paso: null,           // las piezas del paso del armado que se está mirando, o null
      cuadro: 0, mueve: null,
    };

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

    /** Pone una receta ya validada. piezas: Map id → {contorno, huecos}; grueso y material de la receta. */
    function poner(receta) {
      for (const c of E.cuerpos) gl.deleteBuffer(c.buf);
      E.cuerpos = [];
      if (!receta || !Array.isArray(receta.piezas)) return;

      const Geo = globalThis.TallaGeo;
      const mat = V.MATERIALES[(receta.material || {}).tipo] || V.MATERIALES.mdf;
      const grueso = (receta.material || {}).grueso || 15;

      // Una malla por pieza, aunque haya varias copias.
      const mallas = new Map();
      for (const p of receta.piezas) {
        const v = Geo.extruir({ contorno: p.contorno, huecos: p.huecos, grueso });
        if (!v.length) continue;
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
        const pts = Geo.leerContorno(p.contorno);
        const caja = Geo.caja(pts);
        mallas.set(p.id, {
          buf, cuantos: v.length / Geo.POR_VERTICE,
          medio: [caja.x + caja.ancho / 2, caja.y + caja.alto / 2, grueso / 2],
          radio: Math.max(caja.ancho, caja.alto) / 2,
          altura: Math.max(caja.ancho, caja.alto, grueso),
          // La caja de la pieza en sus propias coordenadas: sus 8 esquinas, ya giradas, dan el tamaño real del conjunto.
          local: [caja.x, caja.y, 0, caja.x + caja.ancho, caja.y + caja.alto, grueso],
        });
      }

      const cajas = [[Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity],
                     [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]];
      for (const e of receta.ensamble || []) {
        const m = mallas.get(e.pieza);
        if (!m) continue;
        const r = e.rot || [0, 0, 0];
        const modelo = mul(
          tras(e.pos[0], e.pos[1], e.pos[2]),
          mul(rotZ((r[2] * Math.PI) / 180), mul(rotY((r[1] * Math.PI) / 180), rotX((r[0] * Math.PI) / 180)))
        );
        E.cuerpos.push({
          buf: m.buf, cuantos: m.cuantos, modelo, medio: m.medio, radio: m.radio, altura: m.altura,
          explota: e.explota || [0, 0, 0], material: mat, pieza: e.pieza, abre: E.abre, tono: 1,
        });
        // La caja del conjunto: las 8 esquinas de cada pieza, ya giradas y puestas en su lugar. Se mide dos veces, armado
        // (s = 0) y abierto (s = 1), para que la cámara encuadre bien las dos y se mueva entre ellas al abrirlo.
        const ex = e.explota || [0, 0, 0];
        for (const ix of [0, 3]) {
          for (const iy of [1, 4]) {
            for (const iz of [2, 5]) {
              const q = punto(modelo, [m.local[ix], m.local[iy], m.local[iz]]);
              for (const s of [0, 1]) {
                const c = cajas[s];
                for (let k = 0; k < 3; k++) {
                  const v = q[k] + ex[k] * s;
                  c[k] = Math.min(c[k], v);
                  c[k + 3] = Math.max(c[k + 3], v);
                }
              }
            }
          }
        }
      }
      if (!E.cuerpos.length) return;
      E.caja = cajas;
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
      const vista = mul(
        tras(0, 0, -dist),
        mul(rotX(-Math.PI / 2 + E.alza), mul(rotZ(E.giro), tras(-centro[0], -centro[1], -centro[2])))
      );
      const proy = mul(persp(0.72, asp, Math.max(1, dist * 0.02), dist * 6), vista);

      // Piso: rejilla y sombras. Se dibuja primero y sin escribir profundidad, así nada lo tapa mal.
      gl.useProgram(progPiso);
      gl.depthMask(false);
      const pisoProy = mul(proy, tras(0, 0, 0));
      gl.uniformMatrix4fv(US.proy, false, pisoProy);
      gl.uniform1f(US.radio, radio * 4);
      gl.uniform1f(US.paso, 10);                    // rejilla cada 10 mm, gruesa cada 100
      gl.uniform1f(US.aparece, E.aparece);
      const s = new Float32Array(24 * 3);
      let cuantas = 0;
      for (const c of E.cuerpos) {
        if (cuantas >= 24) break;
        const t = c.abre;
        const centro = punto(c.modelo, c.medio);   // ya rotado: una pieza de canto proyecta su sombra donde está
        s[cuantas * 3] = centro[0] + c.explota[0] * t;
        s[cuantas * 3 + 1] = centro[1] + c.explota[1] * t;
        // Una pieza apagada apenas marca el piso: si no, el fantasma pesa más que la pieza que sí toca poner.
        s[cuantas * 3 + 2] = Math.max(c.radio * 1.3, 20) * (0.3 + 0.7 * c.tono);
        cuantas++;
      }
      gl.uniform3fv(US.sombra, s);
      gl.uniform1i(US.cuantas, cuantas);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufPiso);
      gl.enableVertexAttribArray(SPOS);
      gl.vertexAttribPointer(SPOS, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.depthMask(true);

      // Piezas.
      gl.useProgram(progPieza);
      gl.uniformMatrix4fv(UP.proy, false, proy);
      gl.uniform3f(UP.luz, 0.45, 0.55, 0.75);
      gl.uniform1f(UP.comp, E.comp);
      const traslucidas = [];
      for (const c of E.cuerpos) {
        if (c.material.alfa * c.tono < 1) {
          traslucidas.push(c);
          continue;
        }
        pintar(c);
      }
      // Las translúcidas al final, de atrás hacia adelante, y sin escribir profundidad.
      if (traslucidas.length) {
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
        gl.uniform1f(UP.alfa, c.material.alfa * c.tono);
        gl.uniform1f(UP.altura, c.altura);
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
    }

    function pedir() {
      if (!E.cuadro) E.cuadro = requestAnimationFrame(() => {
        E.cuadro = 0;
        dibujar();
      });
    }

    /* ---------- Animaciones ---------- */

    const suave = (x) => x * x * (3 - 2 * x);

    // Lleva un valor de E de donde está a `hasta` en `ms`, con requestAnimationFrame. Devuelve una promesa.
    /** Lleva varios números a su destino a la vez, con la misma curva: [{obj, campo, hasta}, …]. */
    function animarVarios(pares, ms) {
      if (E.mueve) cancelAnimationFrame(E.mueve);
      const desde = pares.map((p) => p.obj[p.campo]);
      const t0 = performance.now();
      const quieto = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (quieto || ms <= 0) {
        pares.forEach((p) => { p.obj[p.campo] = p.hasta; });
        pedir();
        return Promise.resolve();
      }
      return new Promise((listo) => {
        const cuadro = (ahora) => {
          const t = Math.min(1, (ahora - t0) / ms);
          const s = suave(t);
          pares.forEach((p, i) => { p.obj[p.campo] = desde[i] + (p.hasta - desde[i]) * s; });
          dibujar();
          if (t < 1) E.mueve = requestAnimationFrame(cuadro);
          else {
            E.mueve = 0;
            listo();
          }
        };
        E.mueve = requestAnimationFrame(cuadro);
      });
    }

    const animar = (campo, hasta, ms) => animarVarios([{ obj: E, campo, hasta }], ms);

    /**
     * El conjunto, pieza por pieza: `destino(cuerpo)` devuelve {abre, tono} para cada uno. `E.abre` queda en el promedio, que
     * es lo que usa la cámara para encuadrar entre el conjunto armado y el abierto.
     */
    function repartir(destino, ms) {
      if (!E.cuerpos.length) return Promise.resolve();
      const pares = [];
      let suma = 0;
      for (const c of E.cuerpos) {
        const d = destino(c);
        suma += d.abre;
        pares.push({ obj: c, campo: "abre", hasta: d.abre }, { obj: c, campo: "tono", hasta: d.tono });
      }
      pares.push({ obj: E, campo: "abre", hasta: suma / E.cuerpos.length });
      return animarVarios(pares, ms);
    }

    /* ---------- Gestos: órbita y zoom ---------- */

    const punteros = new Map();
    let gesto = null;

    lienzo.addEventListener("pointerdown", (e) => {
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      if (punteros.size === 1) gesto = { x: e.clientX, y: e.clientY, giro: E.giro, alza: E.alza };
      else if (punteros.size === 2) {
        const [a, b] = [...punteros.values()];
        gesto = { pellizco: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom: E.zoom };
      }
      lienzo.setPointerCapture(e.pointerId);
    });
    lienzo.addEventListener("pointermove", (e) => {
      if (!punteros.has(e.pointerId)) return;
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      if (!gesto) return;
      if (gesto.pellizco && punteros.size === 2) {
        const [a, b] = [...punteros.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        E.zoom = Math.max(0.3, Math.min(6, gesto.zoom * (d / gesto.pellizco)));
      } else if (!gesto.pellizco) {
        E.giro = gesto.giro + (e.clientX - gesto.x) * 0.008;
        E.alza = Math.max(-1.45, Math.min(1.45, gesto.alza - (e.clientY - gesto.y) * 0.006));
      }
      pedir();
    });
    const soltar = (e) => {
      punteros.delete(e.pointerId);
      if (punteros.size < 2) gesto = punteros.size === 1 ? null : null;
    };
    lienzo.addEventListener("pointerup", soltar);
    lienzo.addEventListener("pointercancel", soltar);
    lienzo.addEventListener("wheel", (e) => {
      e.preventDefault();
      E.zoom = Math.max(0.3, Math.min(6, E.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
      pedir();
    }, { passive: false });

    const alCambiarTamano = () => pedir();
    window.addEventListener("resize", alCambiarTamano);

    return {
      poner,
      /** 0 armado, 1 todas las piezas separadas en el aire. Sale de cualquier paso del armado. */
      explotar: (t, ms) => {
        const v = Math.max(0, Math.min(1, t));
        E.paso = null;
        return repartir(() => ({ abre: v, tono: 1 }), ms === undefined ? 900 : ms);
      },
      /**
       * Un paso del armado: las piezas de `ahora` salen al aire para que se vea de dónde vienen, las de `antes` ya están
       * puestas, y las que faltan quedan de fantasma. Con `null` vuelve a como estaba (todas iguales, según `explotar`).
       */
      paso: (ahora, antes, ms) => {
        if (!ahora) {
          E.paso = null;
          return repartir(() => ({ abre: E.abre, tono: 1 }), ms === undefined ? 600 : ms);
        }
        const suyas = new Set(ahora), puestas = new Set(antes || []);
        E.paso = [...suyas];
        return repartir((c) => (suyas.has(c.pieza) ? { abre: 1, tono: 1 }
          : puestas.has(c.pieza) ? { abre: 0, tono: 1 } : { abre: 0, tono: 0.18 }), ms === undefined ? 600 : ms);
      },
      /** 0 malla de alambre (el bosquejo), 1 sólido. */
      compilar: (t, ms) => animar("comp", Math.max(0, Math.min(1, t)), ms === undefined ? 1200 : ms),
      /** El piso aparece de adentro hacia afuera. */
      aparecer: (t, ms) => animar("aparece", Math.max(0, Math.min(1, t)), ms === undefined ? 700 : ms),
      girar: (giro, alza) => {
        if (giro !== undefined) E.giro = giro;
        if (alza !== undefined) E.alza = alza;
        pedir();
      },
      zoom: (z) => {
        E.zoom = Math.max(0.3, Math.min(6, z));
        pedir();
      },
      /** Para mirar y para las pruebas. «caja» es el conjunto armado en mm: [x0, y0, z0, x1, y1, z1]. */
      estado: () => ({ giro: E.giro, alza: E.alza, zoom: E.zoom, comp: E.comp, abre: E.abre, paso: E.paso,
        cuerpos: E.cuerpos.length, caja: E.caja[0].slice(), cajaAbierta: E.caja[1].slice(),
        piezas: E.cuerpos.map((c) => ({ pieza: c.pieza, abre: c.abre, tono: c.tono })) }),
      pedir,
      destruir: () => {
        if (E.cuadro) cancelAnimationFrame(E.cuadro);
        if (E.mueve) cancelAnimationFrame(E.mueve);
        window.removeEventListener("resize", alCambiarTamano);
        for (const c of E.cuerpos) gl.deleteBuffer(c.buf);
        E.cuerpos = [];
      },
    };
  };

  globalThis.TallaVisor = V;
})();
