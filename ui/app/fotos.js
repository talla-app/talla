// Talla, la interfaz: leer una imagen y dejarla como JPEG dentro de los topes (la foto que se publica, las de referencia, el calco).
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).

//: Los topes son los de bin/foto_formato.py (FOTO, MINIATURA, LADO_MINIMO): pruebas/test_app.py revisa que no se separen.
export const FOTO_GRANDE = { lado: 1600, peso: 450 * 1024 };
export const FOTO_CHICA = { lado: 640, peso: 120 * 1024 };
const FOTO_LADO_MIN = 64;
export const FOTO_ENTRA = 40 * 1024 * 1024;      // un archivo más pesado que esto ni se lee
export const FOTO_TIPOS = ["image/jpeg", "image/png", "image/webp"];
export const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
//: El id de algo del catálogo y el nombre de una cuenta de GitHub: los mismos patrones de bin/foto_formato.py (ID) y de
//: bin/proyecto_formato.py (AUTOR). Lo que llega de la lista ya pasó por ellos en Python; aquí se revisa otra vez.
export const ID_OBRA = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const AUTOR = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
export const GALERIA_MAX = 60;                   // cuántos proyectos se muestran de una vez
export const FOTOS_POR_VEZ = 12;                 // el mismo tope de bin/comunidad.py (MAX_IDS) y de comunidad.rs (MAX_FOTOS)
export const pesoB64 = (t) => Math.floor(t.length * 3 / 4) - (t.endsWith("==") ? 2 : t.endsWith("=") ? 1 : 0);
export const enKB = (n) => Math.max(1, Math.round(n / 1024));

/** Lee una imagen. createImageBitmap aplica el giro que anotó la cámara; si no está, un <img> con «data:» (la CSP no deja «blob:»). */
export async function leerImagen(archivo) {
  try {
    return await createImageBitmap(archivo, { imageOrientation: "from-image" });
  } catch { /* sigue con el <img> */ }
  const url = await new Promise((ok, mal) => {
    const l = new FileReader();
    l.onload = () => ok(String(l.result));
    l.onerror = () => mal(new Error("lectura"));
    l.readAsDataURL(archivo);
  });
  return new Promise((ok, mal) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => mal(new Error("imagen"));
    im.src = url;
  });
}
/**
 * El fondo sobre el que se aplana una imagen con transparencia: blanco, o casi negro si lo que no es transparente es
 * claro. Un logo blanco sobre fondo transparente, aplanado sobre blanco, es una hoja en blanco: la IA no ve nada en ella.
 * Se mira una copia chica de la imagen. Sin transparencia, o si no se puede mirar, blanco.
 */
function fondoPara(imagen, w, h) {
  try {
    const k = Math.min(1, 64 / Math.max(w, h)), a = Math.max(1, Math.round(w * k)), b = Math.max(1, Math.round(h * k));
    const chica = document.createElement("canvas");
    chica.width = a;
    chica.height = b;
    const c = chica.getContext("2d", { willReadFrequently: true });
    c.drawImage(imagen, 0, 0, a, b);
    const d = c.getImageData(0, 0, a, b).data;
    let transparentes = 0, luz = 0, peso = 0;
    for (let i = 0; i < d.length; i += 4) {
      const opaco = d[i + 3] / 255;
      if (opaco < 0.5) transparentes++;
      luz += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) * opaco;
      peso += opaco;
    }
    return transparentes * 50 >= d.length / 4 && peso > 0 && luz / peso > FONDO_CLARO ? FONDO_OSCURO : "#ffffff";
  } catch {
    return "#ffffff";
  }
}
//: Desde qué claridad (0 a 255) lo que no es transparente cuenta como claro, y el fondo que se le pone entonces.
const FONDO_CLARO = 150, FONDO_OSCURO = "#1c1c1c";
/**
 * La imagen como JPEG en base64: el lado más largo hasta `tope.lado` y hasta `tope.peso` bytes. Baja primero la calidad y
 * después el tamaño, hasta que cabe; null si no se pudo. Un PNG con transparencia queda sobre blanco, o sobre casi negro
 * si el dibujo es claro (fondoPara).
 */
export function comoJpeg(imagen, tope) {
  const w = imagen.naturalWidth || imagen.width, h = imagen.naturalHeight || imagen.height;
  if (!(w >= FOTO_LADO_MIN && h >= FOTO_LADO_MIN)) return null;
  const fondo = fondoPara(imagen, w, h);
  const tela = document.createElement("canvas");
  for (const parte of [1, 0.8, 0.64, 0.5]) {
    const k = Math.min(1, (tope.lado * parte) / Math.max(w, h));
    const a = Math.round(w * k), b = Math.round(h * k);
    if (a < FOTO_LADO_MIN || b < FOTO_LADO_MIN) return null;      // demasiado alargada: achicada no se ve nada
    tela.width = a;
    tela.height = b;
    const c = tela.getContext("2d");
    if (!c) return null;
    c.fillStyle = fondo;
    c.fillRect(0, 0, a, b);
    c.drawImage(imagen, 0, 0, a, b);
    for (const calidad of [0.86, 0.76, 0.66, 0.56]) {
      const t = tela.toDataURL("image/jpeg", calidad).split(",")[1] || "";
      if (BASE64.test(t) && pesoB64(t) <= tope.peso) return { datos: t, ancho: a, alto: b, pesa: pesoB64(t) };
    }
  }
  return null;
}
