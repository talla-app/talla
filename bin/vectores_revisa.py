"""vectores_revisa — el revisor de los DXF y SVG de Talla. Solo biblioteca estándar.

Lee los TEXTOS que se van a guardar y decide si pueden salir. No sabe cómo se armaron: los escribe ui/motor/vectores.js,
en otro lenguaje, y este archivo solo los conoce por el texto. Cada paño llega como un par, un DXF y un SVG, y los dos
tienen que decir lo mismo.

Trabaja con lista blanca, como bin/codigo_revisa.py: el DXF tiene que ser exactamente el R12 que escribe Talla (la
cabecera con la versión, la tabla de capas y solo POLYLINE, VERTEX, SEQEND y CIRCLE), y el SVG solo trae grupos, trazos y
círculos, sin texto, sin enlaces, sin estilos ni scripts. Lo que no conoce, bloquea. Revisa:

  · que cada capa sea una de las de Talla, con su color, y que cada forma sea la de su capa: un contorno que suelta la
    pieza va cerrado, una ranura es una línea, un taladro es un círculo;
  · que la profundidad que dice el nombre de una capa no pase el material, y que lo que no atraviesa no lo atraviese;
  · que el paño quepa en la superficie de corte que la persona midió;
  · que toda forma quede lejos de la orilla: la franja libre de las prensas, y además el lugar para que la fresa más ancha
    que entra en la máquina rodee la pieza sin pisarla;
  · que dos piezas no se toquen ni queden tan cerca que la fresa que corta una se coma la otra;
  · que cada hueco, ranura, agujero o grabado esté dentro de una pieza;
  · que el DXF y el SVG del mismo paño traigan las mismas formas, en las mismas capas y en los mismos puntos;
  · y, con todos los paños juntos, que esté cada pieza de la receta, ni una más ni una menos.

Lo que NO puede revisar, y lo dice el LEEME: el código que escriba después el programa de la persona. Ese código no pasa
por bin/codigo_revisa.py. Tampoco ve los puentes: el programa de la persona los pone.
"""
import math
import re
import xml.etree.ElementTree as ET

import codigo_revisa

#: Los nombres de las capas, por idioma. Es la misma lista de ui/motor/vectores.js (V.CAPAS), escrita de nuevo aquí a
#: propósito: pruebas/test_app.py revisa que digan lo mismo en los dos lados.
CAPAS = {
    "es": {"fuera": "CORTE_FUERA", "dentro": "CORTE_DENTRO", "ranura": "RANURA_{p}MM_ANCHO_{a}MM", "taladro": "TALADRO_{p}MM",
           "avellanado": "AVELLANADO_{p}MM", "grabado": "GRABADO_{p}MM"},
    "en": {"fuera": "CUT_OUTSIDE", "dentro": "CUT_INSIDE", "ranura": "GROOVE_{p}MM_WIDTH_{a}MM", "taladro": "DRILL_{p}MM",
           "avellanado": "COUNTERSINK_{p}MM", "grabado": "ENGRAVE_{p}MM"},
}
#: El color de cada tipo de capa: el número de AutoCAD (ACI) del DXF y el del SVG (V.COLORES).
COLORES = {"fuera": (1, "#ff0000"), "dentro": (5, "#0000ff"), "ranura": (3, "#00ff00"), "taladro": (6, "#ff00ff"),
           "avellanado": (4, "#00ffff"), "grabado": (30, "#ff7f00")}
#: Cómo es cada forma: una línea cerrada, una abierta o un círculo.
FORMA = {"fuera": "cerrada", "dentro": "cerrada", "grabado": "cerrada", "ranura": "abierta", "taladro": "circulo",
         "avellanado": "circulo"}
#: La fresa más ancha que entra en la máquina, en mm: la misma de bin/codigo_revisa.py (y de F.MAQUINA en fresas.js).
DIAMETRO_MAX = codigo_revisa.MAQUINA["diametro_max"]
MARGEN, MARGEN_MAX = codigo_revisa.MARGEN, codigo_revisa.MARGEN_MAX
MAX_BYTES = 8 * 1024 * 1024
MAX_FORMAS = 20000
MAX_PUNTOS = 400000
MAX_RADIO = 50.0         # mm: el agujero más grande que se acepta como un taladro
MAX_PROBLEMAS = 20
TOL = 0.002              # los dos archivos traen tres decimales, y el SVG además da vuelta la Y
CERCA = 0.01             # mm: un punto a esta distancia de una línea está sobre ella

_NUM = r"(\d{1,3}(?:_\d{1,2})?)"
_COORD = re.compile(r"-?\d{1,5}\.\d{3}")
_SVG = "{http://www.w3.org/2000/svg}"
_DECLARACION = '<?xml version="1.0" encoding="UTF-8"?>'
_TRAZO = re.compile(r"M -?\d{1,5}\.\d{3} -?\d{1,5}\.\d{3}(?: L -?\d{1,5}\.\d{3} -?\d{1,5}\.\d{3})*(?: Z)?")
_MEDIDA = re.compile(r"(\d{1,5}\.\d{3})mm")


def _patron(t):
    return re.compile(re.escape(t).replace(r"\{p\}", _NUM).replace(r"\{a\}", _NUM))


_PATRONES = [(idioma, tipo, _patron(t)) for idioma, ts in CAPAS.items() for tipo, t in ts.items()]


def capa_de(nombre):
    """(idioma, tipo, profundidad, ancho) de un nombre de capa de Talla, o None si no es una."""
    if not isinstance(nombre, str) or len(nombre) > 31:
        return None
    for idioma, tipo, p in _PATRONES:
        m = p.fullmatch(nombre)
        if m:
            nums = [float(g.replace("_", ".")) for g in m.groups()]
            return idioma, tipo, (nums[0] if nums else None), (nums[1] if len(nums) > 1 else None)
    return None


class _Malo(Exception):
    def __init__(self, frase, **valores):
        super().__init__(frase)
        self.frase, self.valores = frase, valores


# ── Geometría: lo justo para medir, sin conocer al motor ─────────────────────────────────────────────────────────────

def _dentro(x, y, pol):
    """¿El punto está dentro del polígono cerrado (o sobre su borde)?"""
    n, adentro = len(pol), False
    for i in range(n):
        ax, ay = pol[i]
        bx, by = pol[(i + 1) % n]
        if _d_seg(x, y, ax, ay, bx, by) < CERCA:
            return True
        if (ay > y) != (by > y) and x < ax + (y - ay) * (bx - ax) / (by - ay):
            adentro = not adentro
    return adentro


def _d_seg(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    l2 = dx * dx + dy * dy
    t = 0.0 if l2 == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / l2))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def _cruzan(a, b, c, d):
    def lado(p, q, r):
        v = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
        return 0 if abs(v) < 1e-12 else (1 if v > 0 else -1)
    return lado(a, b, c) * lado(a, b, d) < 0 and lado(c, d, a) * lado(c, d, b) < 0


def _caja(pts):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def _distancia(p, q):
    """La distancia más corta entre dos polígonos cerrados: 0 si se cruzan o uno está dentro del otro."""
    if _dentro(p[0][0], p[0][1], q) or _dentro(q[0][0], q[0][1], p):
        return 0.0
    sp = [(p[i], p[(i + 1) % len(p)]) for i in range(len(p))]
    sq = [(q[i], q[(i + 1) % len(q)]) for i in range(len(q))]
    d = math.inf
    for a, b in sp:
        for c, e in sq:
            if _cruzan(a, b, c, e):
                return 0.0
            d = min(d, _d_seg(a[0], a[1], c[0], c[1], e[0], e[1]), _d_seg(b[0], b[1], c[0], c[1], e[0], e[1]),
                    _d_seg(c[0], c[1], a[0], a[1], b[0], b[1]), _d_seg(e[0], e[1], a[0], a[1], b[0], b[1]))
    return d


def _area2(pts):
    return sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))


# ── El DXF ───────────────────────────────────────────────────────────────────────────────────────────────────────────

def _pares(texto):
    if not isinstance(texto, str) or not texto or len(texto) > MAX_BYTES or not texto.isascii():
        raise _Malo("el DXF no es un texto que Talla escriba")
    lineas = texto.split("\n")
    if lineas[-1] == "":
        lineas.pop()
    lineas = [x[:-1] if x.endswith("\r") else x for x in lineas]
    if len(lineas) % 2:
        raise _Malo("el DXF está cortado: le falta una línea")
    pares = []
    for i in range(0, len(lineas), 2):
        c, v = lineas[i], lineas[i + 1]
        if not re.fullmatch(r" {0,2}\d{1,3}", c) or "\r" in v or not v.isprintable():
            raise _Malo("el DXF trae algo que no es de Talla en la línea {n}", n=i + 1)
        pares.append((int(c), v))
    return pares


def leer_dxf(texto):
    """Las capas declaradas ({nombre: tipo}) y las formas del DXF, en orden. Lanza _Malo con lo primero que no conoce."""
    pares, i = _pares(texto), 0

    def toma(codigo, valor=None):
        nonlocal i
        if i >= len(pares) or pares[i][0] != codigo or (valor is not None and pares[i][1] != valor):
            raise _Malo("el DXF trae algo que no es de Talla en la línea {n}", n=2 * i + 1)
        i += 1
        return pares[i - 1][1]

    def numero(codigo):
        v = toma(codigo)
        if not _COORD.fullmatch(v):
            raise _Malo("el DXF trae un número que no se entiende en la línea {n}", n=2 * i)
        return float(v)

    toma(0, "SECTION"); toma(2, "HEADER"); toma(9, "$ACADVER"); toma(1, "AC1009"); toma(0, "ENDSEC")
    toma(0, "SECTION"); toma(2, "TABLES")
    toma(0, "TABLE"); toma(2, "LTYPE"); toma(70, "1")
    toma(0, "LTYPE"); toma(2, "CONTINUOUS"); toma(70, "0"); toma(3, "Solid line"); toma(72, "65"); toma(73, "0"); toma(40, "0.0")
    toma(0, "ENDTAB")
    toma(0, "TABLE"); toma(2, "LAYER")
    cuantas = toma(70)
    if not re.fullmatch(r"\d{1,2}", cuantas):
        raise _Malo("el DXF trae algo que no es de Talla en la línea {n}", n=2 * i)
    capas = {}
    for _ in range(int(cuantas)):
        toma(0, "LAYER")
        nombre = toma(2)
        c = capa_de(nombre)
        if not c:
            raise _Malo("el DXF trae una capa que no es de Talla: «{capa}»", capa=nombre[:40])
        if nombre in capas:
            raise _Malo("el DXF declara dos veces la capa «{capa}»", capa=nombre)
        toma(70, "0"); toma(62, str(COLORES[c[1]][0])); toma(6, "CONTINUOUS")
        capas[nombre] = c
    toma(0, "ENDTAB"); toma(0, "ENDSEC")
    toma(0, "SECTION"); toma(2, "ENTITIES")
    formas, puntos = [], 0
    while i < len(pares) and pares[i] != (0, "ENDSEC"):
        tipo = toma(0)
        if tipo not in ("POLYLINE", "CIRCLE"):
            raise _Malo("el DXF trae una entidad que Talla no escribe: {tipo}", tipo=tipo[:20])
        capa = toma(8)
        if capa not in capas:
            raise _Malo("el DXF dibuja en una capa que no declaró: «{capa}»", capa=capa[:40])
        t = capas[capa][1]
        toma(62, str(COLORES[t][0]))
        if tipo == "CIRCLE":
            x, y = numero(10), numero(20)
            toma(30, "0.0")
            r = numero(40)
            formas.append({"capa": capa, "tipo": t, "circulo": (x, y, r)})
        else:
            toma(66, "1"); toma(10, "0.0"); toma(20, "0.0"); toma(30, "0.0")
            bandera = toma(70)
            if bandera not in ("0", "1"):
                raise _Malo("el DXF trae una polilínea que Talla no escribe")
            pts = []
            while i < len(pares) and pares[i] == (0, "VERTEX"):
                toma(0, "VERTEX"); toma(8, capa)
                pts.append((numero(10), numero(20)))
                toma(30, "0.0")
                puntos += 1
                if puntos > MAX_PUNTOS:
                    raise _Malo("el DXF tiene demasiados puntos")
            toma(0, "SEQEND"); toma(8, capa)
            formas.append({"capa": capa, "tipo": t, "cerrada": bandera == "1", "pts": pts})
        if len(formas) > MAX_FORMAS:
            raise _Malo("el DXF tiene demasiadas formas")
    toma(0, "ENDSEC"); toma(0, "EOF")
    if i != len(pares):
        raise _Malo("el DXF sigue después del final")
    return capas, formas


# ── El SVG ───────────────────────────────────────────────────────────────────────────────────────────────────────────

def leer_svg(texto):
    """(ancho, largo, formas) del SVG, con la Y ya dada vuelta como en la máquina. Lanza _Malo con lo que no conoce."""
    if not isinstance(texto, str) or not texto or len(texto) > MAX_BYTES or not texto.isascii():
        raise _Malo("el SVG no es un texto que Talla escriba")
    # Sin DOCTYPE, entidades, comentarios ni CDATA: solo la declaración y los elementos de la lista.
    if not texto.startswith(_DECLARACION + "\n") or "<!" in texto or texto.count("<?") != 1:
        raise _Malo("el SVG trae algo que no es de Talla al comienzo")
    try:
        raiz = ET.fromstring(texto[len(_DECLARACION):].encode("ascii"))
    except ET.ParseError:
        raise _Malo("el SVG está roto: no se puede leer") from None
    vacio = lambda t: t is None or not t.strip()
    if raiz.tag != _SVG + "svg" or set(raiz.attrib) != {"version", "width", "height", "viewBox"} or raiz.attrib["version"] != "1.1":
        raise _Malo("el SVG no empieza como uno de Talla")
    mw, mh = _MEDIDA.fullmatch(raiz.attrib["width"]), _MEDIDA.fullmatch(raiz.attrib["height"])
    if not mw or not mh or raiz.attrib["viewBox"] != f"0 0 {mw.group(1)} {mh.group(1)}":
        raise _Malo("el SVG no dice su medida en milímetros")
    ancho, largo = float(mw.group(1)), float(mh.group(1))
    if not vacio(raiz.text):
        raise _Malo("el SVG trae texto suelto")
    formas, vistas, puntos = [], set(), 0
    for g in raiz:
        if g.tag != _SVG + "g" or set(g.attrib) != {"id", "fill", "stroke", "stroke-width"} or not vacio(g.text) or not vacio(g.tail):
            raise _Malo("el SVG trae algo que Talla no escribe")
        c = capa_de(g.attrib["id"])
        if not c:
            raise _Malo("el SVG trae una capa que no es de Talla: «{capa}»", capa=g.attrib["id"][:40])
        if g.attrib["id"] in vistas:
            raise _Malo("el SVG repite la capa «{capa}»", capa=g.attrib["id"])
        vistas.add(g.attrib["id"])
        t = c[1]
        if g.attrib["fill"] != "none" or g.attrib["stroke"] != COLORES[t][1] or g.attrib["stroke-width"] != "0.2":
            raise _Malo("el SVG pinta la capa «{capa}» de otra forma", capa=g.attrib["id"])
        for e in g:
            if len(e) or not vacio(e.text) or not vacio(e.tail):
                raise _Malo("el SVG trae algo que Talla no escribe")
            if e.tag == _SVG + "path" and set(e.attrib) == {"d"}:
                d = e.attrib["d"]
                if len(d) > MAX_BYTES or not _TRAZO.fullmatch(d):
                    raise _Malo("el SVG trae un trazo que Talla no escribe")
                nums = [float(x) for x in _COORD.findall(d)]
                pts = [(nums[k], largo - nums[k + 1]) for k in range(0, len(nums), 2)]
                puntos += len(pts)
                formas.append({"capa": g.attrib["id"], "tipo": t, "cerrada": d.endswith(" Z"), "pts": pts})
            elif e.tag == _SVG + "circle" and set(e.attrib) == {"cx", "cy", "r"} and all(_COORD.fullmatch(e.attrib[k]) for k in ("cx", "cy", "r")):
                formas.append({"capa": g.attrib["id"], "tipo": t,
                               "circulo": (float(e.attrib["cx"]), largo - float(e.attrib["cy"]), float(e.attrib["r"]))})
            else:
                raise _Malo("el SVG trae algo que Talla no escribe")
            if len(formas) > MAX_FORMAS or puntos > MAX_PUNTOS:
                raise _Malo("el SVG tiene demasiadas formas")
    if not vacio(raiz.tail):
        raise _Malo("el SVG sigue después del final")
    return ancho, largo, formas


# ── Un paño entero ───────────────────────────────────────────────────────────────────────────────────────────────────

def _iguales(a, b):
    if a["capa"] != b["capa"] or ("circulo" in a) != ("circulo" in b):
        return False
    if "circulo" in a:
        return all(abs(x - y) <= TOL for x, y in zip(a["circulo"], b["circulo"]))
    return a["cerrada"] == b["cerrada"] and len(a["pts"]) == len(b["pts"]) and all(
        abs(p[0] - q[0]) <= TOL and abs(p[1] - q[1]) <= TOL for p, q in zip(a["pts"], b["pts"]))


def revisar_pano(dxf, svg, grueso, superficie, margen=MARGEN):
    """Revisa el par de archivos de un paño. Devuelve (dato, problemas): problemas es [{frase, valores}], vacío si pasa."""
    malos = []

    def mal(frase, **valores):
        if len(malos) < MAX_PROBLEMAS:
            malos.append({"frase": frase, "valores": valores})

    if isinstance(grueso, bool) or not isinstance(grueso, (int, float)) or not (0 < grueso <= 200):
        return {}, [{"frase": "no sé de qué grueso es el material", "valores": {}}]
    if (not isinstance(superficie, (tuple, list)) or len(superficie) != 2
            or not all(isinstance(v, (int, float)) and not isinstance(v, bool) and 0 < v <= 10000 for v in superficie)):
        return {}, [{"frase": "no sé cuánto mide la superficie de corte", "valores": {}}]
    if isinstance(margen, bool) or not isinstance(margen, (int, float)) or not (0 <= margen <= MARGEN_MAX):
        return {}, [{"frase": "no sé cuánto hay que dejar libre en cada orilla", "valores": {}}]
    try:
        capas, de_dxf = leer_dxf(dxf)
        ancho, largo, de_svg = leer_svg(svg)
    except _Malo as e:
        return {}, [{"frase": e.frase, "valores": e.valores}]

    idiomas = {c[0] for c in capas.values()}
    if len(idiomas) > 1:
        mal("las capas vienen en dos idiomas")
    usadas = {f["capa"] for f in de_dxf}
    if usadas != set(capas):
        mal("el DXF declara capas que no usa")
    # Los dos archivos dicen lo mismo: las mismas formas en cada capa, en el mismo orden y en los mismos puntos.
    por_capa = lambda fs: {c: [f for f in fs if f["capa"] == c] for c in {f["capa"] for f in fs}}
    a, b = por_capa(de_dxf), por_capa(de_svg)
    if set(a) != set(b) or any(len(a[c]) != len(b[c]) or not all(_iguales(x, y) for x, y in zip(a[c], b[c])) for c in a):
        mal("el DXF y el SVG del paño no traen las mismas formas")

    if ancho > superficie[0] + TOL or largo > superficie[1] + TOL:
        mal("el paño mide {a} × {b} mm y no entra en tu superficie de corte de {x} × {y} mm",
            a=f"{ancho:g}", b=f"{largo:g}", x=f"{superficie[0]:g}", y=f"{superficie[1]:g}")
    orilla = margen + DIAMETRO_MAX
    fueras, borde = [], math.inf
    for f in de_dxf:
        t, (_, _, p, ancho_ranura) = f["tipo"], capas[f["capa"]]
        forma = FORMA[t]
        if forma == "circulo":
            x, y, r = f["circulo"]
            if not (0 < r <= MAX_RADIO):
                mal("la capa «{capa}» trae un agujero de un tamaño que no se puede hacer", capa=f["capa"])
                continue
            extremos = [(x - r, y - r), (x + r, y + r)]
        else:
            pts = f["pts"]
            if forma == "cerrada" and (not f["cerrada"] or len(pts) < 3 or abs(_area2(pts)) < 1e-6):
                mal("en la capa «{capa}» hay una forma que no está cerrada", capa=f["capa"])
                continue
            if forma == "abierta" and (f["cerrada"] or len(pts) < 2):
                mal("en la capa «{capa}» hay una forma que no es una línea", capa=f["capa"])
                continue
            extremos = pts
        if p is not None:
            if t == "taladro" and not (0 < p <= grueso + TOL):
                mal("la capa «{capa}» baja {p} mm y el material mide {g}", capa=f["capa"], p=f"{p:g}", g=f"{grueso:g}")
            elif t != "taladro" and not (0 < p < grueso):
                mal("la capa «{capa}» baja {p} mm y no debería atravesar el material de {g} mm", capa=f["capa"], p=f"{p:g}", g=f"{grueso:g}")
        if ancho_ranura is not None and not (0 < ancho_ranura <= DIAMETRO_MAX):
            mal("la capa «{capa}» pide una fresa que no entra en la máquina", capa=f["capa"])
        x0, y0, x1, y1 = _caja(extremos)
        borde = min(borde, x0, y0, ancho - x1, largo - y1)
        if t == "fuera":
            fueras.append(f["pts"])
    if borde < orilla - TOL:
        mal("una forma queda a {d} mm de la orilla del paño. Con la franja libre de {m} mm, una fresa de {f} mm no alcanza a rodearla",
            d=f"{max(borde, 0):.1f}", m=f"{margen:g}", f=f"{DIAMETRO_MAX:g}")
    if not fueras:
        mal("el paño no trae ninguna pieza")

    # Dos piezas: ni encima ni tan cerca que la fresa que rodea una se coma la otra.
    cajas = [_caja(p) for p in fueras]
    separacion = math.inf
    for i in range(len(fueras)):
        for j in range(i + 1, len(fueras)):
            ci, cj = cajas[i], cajas[j]
            lejos = max(cj[0] - ci[2], ci[0] - cj[2], cj[1] - ci[3], ci[1] - cj[3])
            if lejos >= separacion:
                continue
            separacion = min(separacion, _distancia(fueras[i], fueras[j]))
    if separacion < DIAMETRO_MAX - TOL:
        mal("dos piezas quedan a {d} mm una de otra: una fresa de {f} mm que rodee una se come la otra",
            d=f"{separacion:.1f}", f=f"{DIAMETRO_MAX:g}")
    # Lo de adentro, adentro de una pieza.
    for f in de_dxf:
        if f["tipo"] == "fuera":
            continue
        pts = [f["circulo"][:2]] if "circulo" in f else f["pts"]
        if not any(all(_dentro(x, y, q) for x, y in pts) for q in fueras):
            mal("en la capa «{capa}» hay una forma fuera de las piezas", capa=f["capa"])
    dato = {"ancho": ancho, "largo": largo, "piezas": len(fueras), "idioma": next(iter(idiomas), "es"),
            "capas": {c: sum(1 for f in de_dxf if f["capa"] == c) for c in capas},
            "separacion": None if separacion == math.inf else round(separacion, 1),
            "borde": None if borde == math.inf else round(borde, 1)}
    return dato, malos


def revisar(panos, grueso, superficie, piezas, margen=MARGEN):
    """Revisa todos los paños de un proyecto: [(dxf, svg)], y `piezas` es cuántas piezas trae la receta (contando las
    copias). Devuelve (datos, problemas): un dato por paño, y cada problema con «pano» en sus valores."""
    datos, malos = [], []
    if not isinstance(panos, (list, tuple)) or not panos:
        return [], [{"frase": "no llegó ningún paño", "valores": {}}]
    for n, par in enumerate(panos, 1):
        d, ms = revisar_pano(par[0], par[1], grueso, superficie, margen) if isinstance(par, (list, tuple)) and len(par) == 2 else (
            {}, [{"frase": "a un paño le falta uno de sus dos archivos", "valores": {}}])
        datos.append(d)
        malos += [{"frase": m["frase"], "valores": {**m["valores"], "pano": n}} for m in ms]
    if not malos:
        hay = sum(d["piezas"] for d in datos)
        if hay != piezas:
            malos.append({"frase": "la receta trae {n} piezas y los archivos traen {m}", "valores": {"n": piezas, "m": hay}})
        if len({d["idioma"] for d in datos}) > 1:
            malos.append({"frase": "las capas vienen en dos idiomas", "valores": {}})
    return datos, malos[:MAX_PROBLEMAS]
