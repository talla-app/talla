"""Lo común de las pruebas de Python de Talla (pruebas/test_*.py): correr un script de bin/ como lo corre la app, con una
carpeta temporal y la IA falsa, y los ayudantes que usan varios archivos. Nunca toca datos reales.

Las recetas de ejemplo (recetas/) sí se leen: vienen con la app y no son de nadie. Lo que guarda la persona va a la carpeta de
datos, que aquí siempre es temporal. Importar este archivo deja bin/ en sys.path.
"""
import io
import json
import re
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
import zlib

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "bin"))


def ia_falsa(carpeta):
    """Deja la IA falsa (pruebas/ia_falsa.py) como `claude` y como `codex` en `carpeta`. Nunca se llama a una IA de verdad."""
    os.makedirs(carpeta, exist_ok=True)
    for nombre in ("claude", "codex"):
        destino = os.path.join(carpeta, nombre)
        shutil.copy(os.path.join(RAIZ, "pruebas", "ia_falsa.py"), destino)
        os.chmod(destino, 0o755)
    return carpeta


def correr(script, *args, entrada=None, mias=None, ia=None, despues=None, config=None, antes=None, entorno_mas=None):
    """Corre bin/<script> como lo corre el host: lo de la persona en un archivo de entrada y el último argumento es la salida.

    `mias`: {"id.json": receta} que se deja en la carpeta de datos antes de correr, como si la persona la hubiera guardado.
    `ia`: variables de IA_FALSA_* para la IA falsa. Con esto, devuelve (salida, llamadas): lo que respondió el script y la lista
    de lo que recibió la IA falsa en cada vuelta.
    `despues`: una función que mira la carpeta de datos antes de que se borre. Con esto, devuelve (salida, lo que vio).
    `config`: lo que la persona ya tiene anotado en Ajustes (config.json).
    `antes`: una función que deja cosas en la casa temporal antes de correr (lo que ya había de una vez anterior).
    `entorno_mas`: variables de más para el script (TALLA_HOY fija el día)."""
    with tempfile.TemporaryDirectory() as tmp:
        datos = os.path.join(tmp, "datos")
        if config is not None:
            os.makedirs(datos, exist_ok=True)
            with open(os.path.join(datos, "config.json"), "w", encoding="utf-8") as f:
                json.dump(config, f)
        for nombre, receta in (mias or {}).items():
            os.makedirs(os.path.join(datos, "recetas"), exist_ok=True)
            with open(os.path.join(datos, "recetas", nombre), "w", encoding="utf-8") as f:
                json.dump(receta, f)
        archivos = []
        if entrada is not None:
            ruta = os.path.join(tmp, "entrada.json")
            with open(ruta, "w", encoding="utf-8") as f:
                json.dump(entrada, f)
            archivos.append(ruta)
        salida = os.path.join(tmp, "salida.json")
        entorno = {**os.environ, "HOME": tmp, "TALLA_DATOS": datos, **(entorno_mas or {})}
        if antes is not None:
            antes(tmp)
        registro = os.path.join(tmp, "ia.jsonl")
        if ia is not None:
            entorno["PATH"] = ia_falsa(os.path.join(tmp, "bin")) + os.pathsep + os.environ.get("PATH", "")
            entorno["IA_FALSA_REGISTRO"] = registro
            entorno["IA_FALSA_VUELTAS"] = os.path.join(tmp, "vueltas")
            entorno.update(ia)
        r = subprocess.run([sys.executable, os.path.join(RAIZ, "bin", script), *args, *archivos, salida],
                           capture_output=True, text=True, timeout=60, env=entorno)
        if r.returncode != 0:
            raise AssertionError(r.stderr)
        with open(salida, encoding="utf-8") as f:
            respuesta = json.load(f)
        if despues is not None:
            return respuesta, despues(datos)
        if ia is None:
            return respuesta
        llamadas = [json.loads(l) for l in open(registro, encoding="utf-8")] if os.path.isfile(registro) else []
        return respuesta, llamadas


def ejemplo(ident):
    with open(os.path.join(RAIZ, "recetas", ident + ".json"), encoding="utf-8") as f:
        return json.load(f)


def la_interfaz():
    """El código propio de la interfaz, entero: ui/app.js (la entrada) y cada módulo de ui/app/, uno después de otro."""
    carpeta = os.path.join(RAIZ, "ui", "app")
    rutas = [os.path.join(RAIZ, "ui", "app.js")] + [os.path.join(carpeta, f) for f in sorted(os.listdir(carpeta)) if f.endswith(".js")]
    partes = []
    for ruta in rutas:
        with open(ruta, encoding="utf-8") as f:
            partes.append(f.read())
    return "\n".join(partes)


def _motor(archivo):
    """El código de un motor de ui/motor/, para revisar que diga lo mismo que el formato."""
    with open(os.path.join(RAIZ, "ui", "motor", archivo), encoding="utf-8") as f:
        return f.read()


def _leer_pdf(crudo):
    """Lee un PDF de bin/hoja_pdf.py sin creerle: revisa la tabla de objetos y devuelve el texto de cada hoja.

    No es un lector de PDF: es lo justo para ver que el archivo está bien armado (cada objeto donde la tabla dice, cada
    contenido del largo que declara) y qué quedó escrito."""
    assert crudo.startswith(b"%PDF-1.4\n"), crudo[:20]
    fin = re.search(rb"startxref\n(\d+)\n%%EOF\n\Z", crudo)
    assert fin, "no termina con su tabla"
    tabla = int(fin.group(1))
    cabeza = re.match(rb"xref\n0 (\d+)\n", crudo[tabla:])
    assert cabeza, "la tabla no está donde dice"
    cuantos, donde = int(cabeza.group(1)), tabla + cabeza.end()
    assert crudo[donde:donde + 20] == b"0000000000 65535 f \n"
    for k in range(1, cuantos):
        fila = crudo[donde + 20 * k:donde + 20 * k + 20]
        assert re.fullmatch(rb"\d{10} 00000 n \n", fila), fila
        assert crudo[int(fila[:10]):].startswith(f"{k} 0 obj\n".encode()), f"el objeto {k} no está donde dice la tabla"
    assert f"/Size {cuantos} ".encode() in crudo[tabla:]
    hojas = []
    for m in re.finditer(rb"<< /Length (\d+) /Filter /FlateDecode >>\nstream\n", crudo):
        largo = int(m.group(1))
        assert crudo[m.end() + largo:].startswith(b"\nendstream"), "un contenido no mide lo que declara"
        hojas.append(zlib.decompress(crudo[m.end():m.end() + largo]))
    assert len(hojas) == len(re.findall(rb"/Type /Page ", crudo)) == int(re.search(rb"/Count (\d+)", crudo).group(1))
    return [(_textos_pdf(h), h) for h in hojas]


def _textos_pdf(contenido):
    """Los textos de una hoja, en el orden en que se escribieron, ya sin escapes."""
    salen, i = [], 0
    while True:
        i = contenido.find(b"(", i)
        if i < 0:
            return salen
        letras, i = bytearray(), i + 1
        while contenido[i:i + 1] != b")":
            if contenido[i:i + 1] == b"\\":
                i += 1
            letras += contenido[i:i + 1]
            i += 1
        salen.append(letras.decode("cp1252"))
        i += 1


def la_foto():
    """Un JPEG de verdad y ya limpio (64 × 64, un solo color): pruebas/foto_de_prueba.jpg."""
    with open(os.path.join(RAIZ, "pruebas", "foto_de_prueba.jpg"), "rb") as f:
        return f.read()


def las_fotos(n):
    """`n` JPEG distintos y ya limpios: la foto de prueba diciendo que mide 64 × 64, 80 × 64, 96 × 64…"""
    return [con_medidas(la_foto(), 64 + 16 * i, 64) for i in range(n)]


def con_datos_de_camara(jpeg):
    """El mismo JPEG con un bloque EXIF (donde una cámara guarda la ubicación), un comentario y algo pegado al final."""
    exif = b"Exif\x00\x00" + b"GPS-DE-PRUEBA -33.4489,-70.6693 Telefono de Ana"
    nota = b"Sacada en la casa de Ana"
    return (jpeg[:2] + b"\xff\xe1" + (len(exif) + 2).to_bytes(2, "big") + exif
            + b"\xff\xfe" + (len(nota) + 2).to_bytes(2, "big") + nota + jpeg[2:] + b"ALGO-AL-FINAL")


def con_medidas(jpeg, ancho, alto):
    """El mismo JPEG diciendo que mide otra cosa (el cuadro va después de FF C0: largo, bits, alto y ancho)."""
    i = jpeg.index(b"\xff\xc0")
    return jpeg[:i + 5] + alto.to_bytes(2, "big") + ancho.to_bytes(2, "big") + jpeg[i + 9:]


def un_zip(archivos):
    salida = io.BytesIO()
    with zipfile.ZipFile(salida, "w", zipfile.ZIP_DEFLATED) as z:
        for nombre, datos in archivos:
            z.writestr(nombre, datos)
    return salida.getvalue()


def el_letrero(**cambios):
    """Un proyecto de verdad (un ejemplo de Talla) con otro nombre, como si lo hubiera hecho y guardado Ana."""
    return {**ejemplo("numero-casa"), "id": "letrero-de-ana", "nombre": {"es": "Letrero de Ana", "en": "Ana's sign"}, **cambios}


class Casa:
    """Una casa temporal donde correr varias acciones seguidas, como en una sesión de la app: lo que deja una lo ve la otra."""

    def __enter__(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.raiz = self._tmp.name
        self.datos = os.path.join(self.raiz, "datos")
        os.makedirs(self.datos)
        self._n = 0
        return self

    def __exit__(self, *_):
        self._tmp.cleanup()

    def dejar(self, carpeta, nombre, obj):
        """Deja un JSON en la carpeta de datos, como si ya estuviera de antes."""
        os.makedirs(os.path.join(self.datos, carpeta), exist_ok=True)
        ruta = os.path.join(self.datos, carpeta, nombre)
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(obj if isinstance(obj, str) else json.dumps(obj))
        return ruta

    def hay(self, *partes):
        carpeta = os.path.join(self.raiz, *partes)
        return sorted(os.listdir(carpeta)) if os.path.isdir(carpeta) else []

    def correr(self, script, orden, entrada):
        self._n += 1
        ruta, salida = os.path.join(self.raiz, f"entrada-{self._n}.json"), os.path.join(self.raiz, f"salida-{self._n}.json")
        with open(ruta, "w", encoding="utf-8") as f:
            json.dump(entrada, f)
        r = subprocess.run([sys.executable, os.path.join(RAIZ, "bin", script), orden, ruta, salida], capture_output=True, text=True,
                           timeout=60, env={**os.environ, "HOME": self.raiz, "TALLA_DATOS": self.datos})
        if r.returncode != 0:
            raise AssertionError(r.stderr)
        with open(salida, encoding="utf-8") as f:
            return json.load(f)
