"""Un PDF escrito a mano, con la biblioteca estándar: texto en Helvetica, líneas y figuras rellenas.

Talla no trae librerías, y un presupuesto o un plano no necesitan más que esto: letras, rayas y el dibujo del proyecto en
líneas. Aquí no hay nada del presupuesto ni del proyecto: solo cómo se escribe una hoja y cómo se lee y se pone el dibujo
en números de ui/motor/dibujo.js. Lo usan bin/presupuesto.py y bin/hojas.py.

  · Las medidas van en puntos (1/72 de pulgada) y desde ARRIBA a la izquierda, como se lee una hoja. Una A4 mide 595 × 842.
  · La letra es Helvetica, que todo lector de PDF trae: no se incrusta ninguna fuente. El texto va en WinAnsi (cp1252),
    que tiene las letras del español y del inglés; lo que no existe ahí sale como «?».
  · Los anchos de las letras son los de la fuente (su AFM), para poder alinear a la derecha y cortar los renglones.
  · Todo lo que llega es dato: los textos se escapan y los números que no son finitos se botan.
"""
import math
import unicodedata
import zlib

A4 = (595.28, 841.89)

#: Anchos de Helvetica y de Helvetica-Bold para los caracteres 32 a 126, en milésimas del cuerpo.
_NORMAL = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
           556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
           1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
           667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
           333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
           556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584]
_NEGRA = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
          556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
          975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
          667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
          333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
          611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584]
#: Los signos fuera de ese rango que un presupuesto usa: (normal, negra).
_OTROS = {"¿": (611, 611), "¡": (333, 333), "×": (584, 584), "·": (278, 278), "°": (400, 400), "–": (556, 556),
          "—": (1000, 1000), "«": (556, 556), "»": (556, 556), "’": (222, 278), "‘": (222, 278), "“": (333, 500),
          "”": (333, 500), "€": (556, 556), "…": (1000, 1000), "£": (556, 556), "½": (834, 834), "º": (365, 365),
          "ª": (370, 370), " ": (278, 278)}


def _ancho_letra(c, negra):
    n = ord(c)
    if 32 <= n <= 126:
        return (_NEGRA if negra else _NORMAL)[n - 32]
    if c in _OTROS:
        return _OTROS[c][1 if negra else 0]
    base = unicodedata.normalize("NFD", c)[0]            # una letra con tilde mide lo que su letra
    if base != c and 32 <= ord(base) <= 126:
        return (_NEGRA if negra else _NORMAL)[ord(base) - 32]
    return 556


def ancho(texto, cuerpo, negra=False):
    """Cuánto mide un texto en una línea, en puntos."""
    return sum(_ancho_letra(c, negra) for c in str(texto)) * cuerpo / 1000.0


def renglones(texto, cuerpo, tope, negra=False, maximo=None):
    """Un texto cortado en renglones que caben en `tope` puntos. Una palabra más larga que el renglón se parte."""
    salen, linea = [], ""
    for palabra in str(texto).split():
        while ancho(palabra, cuerpo, negra) > tope and len(palabra) > 1:
            corte = len(palabra) - 1
            while corte > 1 and ancho((linea + " " if linea else "") + palabra[:corte], cuerpo, negra) > tope:
                corte -= 1
            if linea and corte <= 1:                      # no entra ni una letra más en este renglón: al siguiente
                salen.append(linea)
                linea = ""
                continue
            salen.append((linea + " " if linea else "") + palabra[:corte])
            linea, palabra = "", palabra[corte:]
        prueba = (linea + " " + palabra) if linea else palabra
        if linea and ancho(prueba, cuerpo, negra) > tope:
            salen.append(linea)
            linea = palabra
        else:
            linea = prueba
    if linea:
        salen.append(linea)
    if maximo and len(salen) > maximo:
        salen = salen[:maximo]
        ultima = salen[-1]
        while ultima and ancho(ultima + "…", cuerpo, negra) > tope:
            ultima = ultima[:-1]
        salen[-1] = ultima.rstrip() + "…"
    return salen


def _n(v):
    """Un número como lo quiere el PDF: con dos decimales a lo más y sin ceros de sobra. Lo que no es un número, cero."""
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
        return "0"
    t = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if t in ("", "-0") else t


def _escrito(texto):
    """Un texto como cadena de PDF: en WinAnsi, con el paréntesis y la barra escapados. Sin saltos ni controles."""
    limpio = "".join(c if c.isprintable() else " " for c in str(texto))
    crudo = limpio.encode("cp1252", errors="replace")
    return b"(" + crudo.replace(b"\\", b"\\\\").replace(b"(", b"\\(").replace(b")", b"\\)") + b")"


def leer_figura(f, max_caras=80_000, max_numeros=3_000_000):
    """Un dibujo en números (TallaDibujo.figura de ui/motor/dibujo.js), revisado. None si no se entiende.

    Devuelve (caja, caras, cuántos números). Cada cara es (tono, anillos, líneas, cierra, marcada). Solo números finitos y
    acotados: es lo que llega de la interfaz."""
    if not isinstance(f, dict):
        return None
    caja, caras = f.get("caja"), f.get("caras")
    if not isinstance(caja, list) or len(caja) != 4 or not isinstance(caras, list) or not (1 <= len(caras) <= max_caras):
        return None
    for v in caja:
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or abs(v) > 1e6:
            return None
    if caja[2] <= 0 or caja[3] <= 0:
        return None
    caja = [float(v) for v in caja]
    cuenta, salen = 0, []

    def listas(ls, minimo):
        nonlocal cuenta
        if not isinstance(ls, list):
            return None
        for l in ls:
            if not isinstance(l, list) or len(l) < minimo or len(l) % 2:
                return None
            for v in l:
                if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or abs(v) > 1e6:
                    return None
            cuenta += len(l)
        return ls

    for c in caras:
        if not isinstance(c, dict) or c.get("t") not in (0, 1, 2, 3) or isinstance(c.get("t"), bool):
            return None
        r, l = listas(c.get("r"), 6), listas(c.get("l"), 4)
        if r is None or l is None or cuenta > max_numeros:
            return None
        salen.append((c["t"], r, l, c.get("c") == 1, c.get("m") == 1))
    return caja, salen, cuenta


def _color(c):
    """Un gris (0 negro, 1 blanco) o un color (r, g, b), siempre entre 0 y 1."""
    if isinstance(c, (int, float)):
        c = (c, c, c)
    return tuple(min(1.0, max(0.0, float(x))) if math.isfinite(float(x)) else 0.0 for x in c)


class Hoja:
    """Un documento. `pagina()` abre una hoja nueva y lo que se dibuja después va en ella. `bytes()` da el archivo."""

    def __init__(self, titulo="", autor="", ancho=A4[0], alto=A4[1]):
        self.titulo, self.autor = str(titulo), str(autor)
        self.ancho, self.alto = float(ancho), float(alto)
        self._paginas = []
        self._en = -1

    # ── Las páginas ──
    def pagina(self):
        """Abre una hoja nueva. Lo que se dibuje después va en ella."""
        self._paginas.append([b"1 j 1 J"])          # las esquinas y las puntas de las líneas, redondas
        self._en = len(self._paginas) - 1
        return len(self._paginas)

    def ir(self, n):
        """Vuelve a la hoja `n` (desde 1) para seguir dibujando en ella: el pie con «2 / 3» se pone al final."""
        if 1 <= n <= len(self._paginas):
            self._en = n - 1

    @property
    def paginas(self):
        return len(self._paginas)

    def _pon(self, *trozos):
        if not self._paginas:
            self.pagina()
        self._paginas[self._en].append(b" ".join(t if isinstance(t, bytes) else str(t).encode("ascii") for t in trozos))

    def _y(self, y):
        return self.alto - y

    # ── El texto ──
    def texto(self, x, y, texto, cuerpo=10, negra=False, color=0.0, alinea="izquierda", giro=0):
        """Una línea de texto con la base de las letras en `y`. `alinea`: izquierda, derecha o centro (respecto de x).
        `giro` en grados, contra el reloj como se ve la hoja: con 90 el texto se lee de abajo hacia arriba (una cota de un
        alto). La alineación va a lo largo del texto girado."""
        texto = str(texto)
        if not texto:
            return 0.0
        w = ancho(texto, cuerpo, negra)
        corre = w if alinea == "derecha" else w / 2 if alinea == "centro" else 0.0
        r, g, b = _color(color)
        fuente = [f"/F{2 if negra else 1}", _n(cuerpo), "Tf", _n(r), _n(g), _n(b), "rg"]
        if not giro:
            self._pon("BT", *fuente, _n(x - corre), _n(self._y(y)), "Td", _escrito(texto), "Tj", "ET")
            return w
        a = math.radians(giro)
        c, s = math.cos(a), math.sin(a)
        # En la hoja la y crece hacia abajo; en el PDF, hacia arriba. El texto corre por (c, s) en el PDF.
        px, py = x - corre * c, self._y(y) - corre * s
        self._pon("BT", *fuente, _n(c), _n(s), _n(-s), _n(c), _n(px), _n(py), "Tm", _escrito(texto), "Tj", "ET")
        return w

    def parrafo(self, x, y, tope, texto, cuerpo=10, negra=False, color=0.0, salto=1.4, maximo=None):
        """Un texto en varios renglones. Devuelve la `y` de la base del renglón que vendría después."""
        for linea in renglones(texto, cuerpo, tope, negra, maximo):
            self.texto(x, y, linea, cuerpo, negra, color)
            y += cuerpo * salto
        return y

    # ── Las rayas y las figuras ──
    def linea(self, x1, y1, x2, y2, grosor=0.5, color=0.0):
        r, g, b = _color(color)
        self._pon(_n(grosor), "w", _n(r), _n(g), _n(b), "RG", _n(x1), _n(self._y(y1)), "m", _n(x2), _n(self._y(y2)), "l", "S")

    def caja(self, x, y, w, h, relleno=None, borde=None, grosor=0.5):
        """Un rectángulo con su esquina de arriba a la izquierda en (x, y)."""
        ops = []
        if relleno is not None:
            ops += [_n(v) for v in _color(relleno)] + ["rg"]
        if borde is not None:
            ops += [_n(grosor), "w"] + [_n(v) for v in _color(borde)] + ["RG"]
        ops += [_n(x), _n(self._y(y + h)), _n(w), _n(h), "re", "B" if relleno is not None and borde is not None else "f" if relleno is not None else "S"]
        if relleno is not None or borde is not None:
            self._pon(*ops)

    def _camino(self, puntos, cierra):
        ops = []
        for i in range(0, len(puntos) - 1, 2):
            ops += [_n(puntos[i]), _n(self._y(puntos[i + 1])), "m" if i == 0 else "l"]
        if cierra:
            ops.append("h")
        return ops

    def figura(self, anillos, relleno):
        """Una figura rellena. `anillos` son listas planas [x, y, x, y…]; con la regla par-impar, los de adentro son huecos."""
        ops = [_n(v) for v in _color(relleno)] + ["rg"]
        hay = False
        for a in anillos:
            if len(a) >= 6:
                ops += self._camino(a, True)
                hay = True
        if hay:
            self._pon(*ops, "f*")

    def trazos(self, lineas, cierra=False, grosor=0.5, color=0.0, guiones=None):
        """Varias líneas quebradas del mismo color, cada una una lista plana [x, y, x, y…]. `guiones`: (raya, espacio) en
        puntos, para una línea cortada; la hoja vuelve a la línea entera después."""
        ops = [_n(grosor), "w"] + [_n(v) for v in _color(color)] + ["RG"]
        if guiones:
            ops += ["[" + " ".join(_n(max(0.1, float(v))) for v in guiones) + "]", "0", "d"]
        hay = False
        for l in lineas:
            if len(l) >= 4:
                ops += self._camino(l, cierra)
                hay = True
        if hay:
            self._pon(*ops, "S", *(["[]", "0", "d"] if guiones else []))

    def dibujo(self, figura, x, y, ancho, alto, tonos, marca=None, grosor=0.45):
        """Un dibujo en números (leer_figura) dentro de un recuadro, entero y centrado. Las caras van de atrás hacia
        adelante. `tonos`: el gris de cada tono de cara. Una cara marcada va en el color `marca`, con la luz de su tono."""
        (fx, fy, fw, fh), caras, _ = figura
        k = min(ancho / fw, alto / fh)
        ox, oy = x + (ancho - fw * k) / 2 - fx * k, y + (alto - fh * k) / 2 - fy * k

        def lleva(l):
            return [v * k + (ox if i % 2 == 0 else oy) for i, v in enumerate(l)]

        for tono, anillos, lineas, cierra, marcada in caras:
            if marcada and marca is not None:
                luz = tonos[tono]
                self.figura([lleva(a) for a in anillos], tuple(1 - (1 - c) * (1.35 - luz) for c in _color(marca)))
                self.trazos([lleva(l) for l in lineas], cierra, grosor * 1.3, tuple(c * 0.7 for c in _color(marca)))
            else:
                self.figura([lleva(a) for a in anillos], tonos[tono])
                self.trazos([lleva(l) for l in lineas], cierra, grosor, 0.12)

    # ── El archivo ──
    def bytes(self, fecha=""):
        """El PDF entero. `fecha` es «AAAAMMDDHHMMSS» en hora universal; sin ella el archivo no dice cuándo se hizo."""
        if not self._paginas:
            self.pagina()
        objetos = []                                         # el objeto k+1 es objetos[k]

        def nuevo(cuerpo=b""):
            objetos.append(cuerpo)
            return len(objetos)

        def en_utf16(t):
            return b"<FEFF" + t.encode("utf-16-be").hex().upper().encode("ascii") + b">"

        catalogo, paginas = nuevo(), nuevo()
        f1 = nuevo(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
        f2 = nuevo(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")
        datos = b"<< /Producer (Talla)"
        if self.titulo:
            datos += b" /Title " + en_utf16(self.titulo)
        if self.autor:
            datos += b" /Author " + en_utf16(self.autor)
        if fecha and fecha.isdigit() and len(fecha) == 14:
            datos += b" /CreationDate (D:" + fecha.encode("ascii") + b"Z)"
        info = nuevo(datos + b" >>")
        hijos = []
        for trozos in self._paginas:
            crudo = zlib.compress(b"\n".join(trozos), 9)
            contenido = nuevo(b"<< /Length " + str(len(crudo)).encode() + b" /Filter /FlateDecode >>\nstream\n" + crudo + b"\nendstream")
            hijos.append(nuevo(
                f"<< /Type /Page /Parent {paginas} 0 R /MediaBox [0 0 {_n(self.ancho)} {_n(self.alto)}] /Contents {contenido} 0 R "
                f"/Resources << /Font << /F1 {f1} 0 R /F2 {f2} 0 R >> >> >>".encode("ascii")))
        objetos[catalogo - 1] = f"<< /Type /Catalog /Pages {paginas} 0 R >>".encode("ascii")
        objetos[paginas - 1] = ("<< /Type /Pages /Kids [" + " ".join(f"{h} 0 R" for h in hijos) + f"] /Count {len(hijos)} >>").encode("ascii")

        sale = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        donde = []
        for k, cuerpo in enumerate(objetos):
            donde.append(len(sale))
            sale += f"{k + 1} 0 obj\n".encode("ascii") + cuerpo + b"\nendobj\n"
        tabla = len(sale)
        sale += f"xref\n0 {len(objetos) + 1}\n".encode("ascii") + b"0000000000 65535 f \n"
        for d in donde:
            sale += f"{d:010d} 00000 n \n".encode("ascii")
        sale += f"trailer\n<< /Size {len(objetos) + 1} /Root {catalogo} 0 R /Info {info} 0 R >>\nstartxref\n{tabla}\n%%EOF\n".encode("ascii")
        return bytes(sale)
