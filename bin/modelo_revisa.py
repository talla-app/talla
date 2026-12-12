#!/usr/bin/env python3
"""El revisor del modelo para imprimir en 3D.

No conoce al que arma la malla (ui/motor/modelo.js): recibe números y dice si eso es un sólido que una impresora puede
imprimir. Está en otro lenguaje a propósito, igual que el revisor del código G (bin/codigo_revisa.py): un error del que
escribe no lo repite el que revisa.

Qué revisa de cada cuerpo, con una lista blanca:

  1. La forma de los datos: un nombre corto, una lista de medidas y una lista de triángulos. Nada más.
  2. Cada medida es un número finito, en milímetros, entre 0 y MAX_LADO.
  3. Cada triángulo nombra tres vértices distintos que existen.
  4. El cuerpo es un sólido cerrado: cada lado de cada triángulo está una sola vez, y su vuelta también una sola vez.
  5. Las caras miran hacia afuera: el volumen sale positivo.

También lee de vuelta los dos archivos que escribe bin/modelo.py (STL y 3MF). Lo que se compara con el modelo es lo que
quedó escrito, no lo que se quiso escribir.

Un STL no guarda qué triángulo es de qué cuerpo: guarda puntos sueltos, y el programa que lo abre une los que son iguales.
Por eso dos piezas que se tocan (una espiga en su caja) quedan cosidas entre sí y el archivo deja de ser un sólido limpio.
`cosidos` lee el STL como lo lee ese programa y cuenta los lados que quedan sin pareja. Lo midió un lector que no es de
Talla: el banco armado salía con 171 pedazos sueltos.

Solo biblioteca estándar. No importa nada de la app.
"""
import io
import math
import re
import struct
import xml.etree.ElementTree as ET
import zipfile

#: Las mismas de ui/motor/modelo.js (pruebas/test_app.py revisa que digan lo mismo).
ESCALAS = (1, 2, 3, 4, 5, 8, 10, 15, 20, 25, 50)
MODOS = ("armado", "piezas")
MAX_CAMAS = 20
MAX_CUERPOS = 400
MAX_TRIANGULOS = 400_000
MAX_LADO = 3000
DECIMALES = 4

NOMBRE = re.compile(r"[a-z0-9][a-z0-9-]{0,99}")
#: Lo que una medida puede quedar bajo cero por el redondeo, en mm.
HOLGURA = 1e-3
NUCLEO = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02"
MAX_ARCHIVO = 64 * 1024 * 1024


def _problema(frase, **valores):
    return {"frase": frase, "valores": valores}


def volumen(v, c):
    """El volumen que encierra una malla, en mm³. Negativo si las caras miran hacia adentro."""
    s = 0.0
    for i in range(0, len(c), 3):
        a, b, d = c[i] * 3, c[i + 1] * 3, c[i + 2] * 3
        s += (v[a] * (v[b + 1] * v[d + 2] - v[b + 2] * v[d + 1])
              - v[a + 1] * (v[b] * v[d + 2] - v[b + 2] * v[d])
              + v[a + 2] * (v[b] * v[d + 1] - v[b + 1] * v[d]))
    return s / 6.0


def caja(v):
    """La caja de una lista de medidas [x, y, z, …]: (mínimos, máximos)."""
    return ([min(v[e::3]) for e in range(3)], [max(v[e::3]) for e in range(3)])


def sueltos(c):
    """Cuántos lados de la malla no tienen su pareja. Cero quiere decir que el sólido cierra."""
    lados = {}
    for i in range(0, len(c), 3):
        t = (c[i], c[i + 1], c[i + 2])
        for j in range(3):
            lado = (t[j], t[(j + 1) % 3])
            lados[lado] = lados.get(lado, 0) + 1
    return sum(1 for (a, b), veces in lados.items() if veces != 1 or lados.get((b, a)) != 1)


def cuerpo(x):
    """Un cuerpo que llegó de la interfaz, revisado.

    Devuelve (limpio, problemas). `limpio` es {"nombre", "v", "c"} con las listas ya copiadas, o None. `problemas` es una
    lista de {"frase", "valores"}: vacía quiere decir que el cuerpo se puede imprimir.
    """
    if not isinstance(x, dict) or set(x) != {"nombre", "v", "c"}:
        return None, [_problema("un cuerpo no trae lo que tiene que traer")]
    nombre = x["nombre"]
    if not isinstance(nombre, str) or not NOMBRE.fullmatch(nombre):
        return None, [_problema("un cuerpo trae un nombre que no se entiende")]
    v, c = x["v"], x["c"]
    if not isinstance(v, list) or not isinstance(c, list) or len(v) % 3 or len(c) % 3 or len(v) < 12 or len(c) < 12:
        return None, [_problema("«{pieza}» no trae una malla", pieza=nombre)]
    if len(c) // 3 > MAX_TRIANGULOS or len(v) > len(c) * 3:
        return None, [_problema("«{pieza}» trae demasiados triángulos", pieza=nombre)]
    for n in v:
        # bool es un int para Python: aquí no vale.
        if type(n) not in (int, float) or not math.isfinite(n) or n < -HOLGURA or n > MAX_LADO:
            return None, [_problema("«{pieza}» trae una medida que no sirve", pieza=nombre)]
    nv = len(v) // 3
    for i in c:
        if type(i) is not int or i < 0 or i >= nv:
            return None, [_problema("«{pieza}» nombra un punto que no existe", pieza=nombre)]
    for i in range(0, len(c), 3):
        if c[i] == c[i + 1] or c[i + 1] == c[i + 2] or c[i] == c[i + 2]:
            return None, [_problema("«{pieza}» trae un triángulo sin área", pieza=nombre)]
    if sueltos(c):
        return None, [_problema("«{pieza}» no forma un sólido cerrado", pieza=nombre)]
    v = [float(n) for n in v]
    if volumen(v, c) <= 0:
        return None, [_problema("«{pieza}» tiene las caras al revés", pieza=nombre)]
    return {"nombre": nombre, "v": v, "c": list(c)}, []


def resumen(triangulos):
    """Lo que se puede medir de una lista de triángulos [((x, y, z), (x, y, z), (x, y, z)), …]."""
    if not triangulos:
        return {"triangulos": 0, "volumen": 0.0, "min": [0.0, 0.0, 0.0], "max": [0.0, 0.0, 0.0]}
    vol = 0.0
    minimo, maximo = [math.inf] * 3, [-math.inf] * 3
    for a, b, d in triangulos:
        vol += (a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0]))
        for p in (a, b, d):
            for e in range(3):
                minimo[e] = min(minimo[e], p[e])
                maximo[e] = max(maximo[e], p[e])
    return {"triangulos": len(triangulos), "volumen": vol / 6.0, "min": minimo, "max": maximo}


def de_cuerpos(cuerpos):
    """Los triángulos de una lista de cuerpos ya revisados, para compararlos con lo que quedó escrito."""
    ts = []
    for x in cuerpos:
        v, c = x["v"], x["c"]
        for i in range(0, len(c), 3):
            ts.append(tuple((v[k * 3], v[k * 3 + 1], v[k * 3 + 2]) for k in (c[i], c[i + 1], c[i + 2])))
    return ts


def cosidos(triangulos):
    """Cuántos lados quedan sin pareja al unir los puntos iguales, como hace el programa que abre un STL."""
    donde, c = {}, []
    for t in triangulos:
        for p in t:
            c.append(donde.setdefault(p, len(donde)))
    return sueltos(c)


def leer_stl(crudo):
    """Los triángulos de un STL binario. Lanza ValueError si el archivo no es lo que dice ser."""
    if not isinstance(crudo, (bytes, bytearray)) or len(crudo) < 84 or len(crudo) > MAX_ARCHIVO:
        raise ValueError("no es un STL")
    if crudo[:5].lower() == b"solid":
        raise ValueError("el encabezado se confunde con un STL de texto")
    (n,) = struct.unpack_from("<I", crudo, 80)
    if len(crudo) != 84 + 50 * n:
        raise ValueError("el largo del STL no calza con sus triángulos")
    ts = []
    for i in range(n):
        f = struct.unpack_from("<12fH", crudo, 84 + 50 * i)
        if not all(math.isfinite(q) for q in f[:12]):
            raise ValueError("el STL trae una medida que no sirve")
        ts.append((f[3:6], f[6:9], f[9:12]))
    return ts


def leer_3mf(crudo):
    """Los objetos de un 3MF: [(nombre, triángulos)]. Lanza ValueError si el archivo no es lo que dice ser."""
    if not isinstance(crudo, (bytes, bytearray)) or len(crudo) > MAX_ARCHIVO:
        raise ValueError("no es un 3MF")
    try:
        with zipfile.ZipFile(io.BytesIO(crudo)) as z:
            nombres = z.namelist()
            if sorted(nombres) != sorted(["[Content_Types].xml", "_rels/.rels", "3D/3dmodel.model"]):
                raise ValueError("el 3MF trae archivos que no son suyos")
            if sum(i.file_size for i in z.infolist()) > MAX_ARCHIVO:
                raise ValueError("el 3MF es demasiado grande")
            tipos, rels, modelo = (z.read(n) for n in ("[Content_Types].xml", "_rels/.rels", "3D/3dmodel.model"))
    except zipfile.BadZipFile:
        raise ValueError("no es un 3MF") from None
    if b"3dmanufacturing-3dmodel+xml" not in tipos or b"/3D/3dmodel.model" not in rels:
        raise ValueError("el 3MF no dice dónde está su modelo")
    try:
        raiz = ET.fromstring(modelo)
    except ET.ParseError:
        raise ValueError("el modelo del 3MF no es un XML entero") from None
    ns = "{" + NUCLEO + "}"
    if raiz.tag != ns + "model" or raiz.get("unit") != "millimeter":
        raise ValueError("el modelo del 3MF no está en milímetros")
    objetos, conjuntos = {}, {}
    for o in raiz.findall(f"{ns}resources/{ns}object"):
        partes = [p.get("objectid") for p in o.findall(f"{ns}components/{ns}component")]
        if partes:
            # Un conjunto: un objeto hecho de otros que ya están escritos más arriba, sin moverlos.
            if any(p not in objetos for p in partes) or any(p.get("transform") for p in o.iter(f"{ns}component")):
                raise ValueError("el conjunto del 3MF nombra una parte que no existe")
            conjuntos[o.get("id")] = partes
            continue
        vs = [(float(p.get("x")), float(p.get("y")), float(p.get("z"))) for p in o.findall(f"{ns}mesh/{ns}vertices/{ns}vertex")]
        ts = []
        for t in o.findall(f"{ns}mesh/{ns}triangles/{ns}triangle"):
            ts.append(tuple(vs[int(t.get(k))] for k in ("v1", "v2", "v3")))
        objetos[o.get("id")] = (o.get("name") or "", ts)
    puestos = [i.get("objectid") for i in raiz.findall(f"{ns}build/{ns}item")]
    if len(puestos) == 1 and puestos[0] in conjuntos:
        puestos = conjuntos[puestos[0]]
    if not puestos or sorted(puestos) != sorted(objetos):
        raise ValueError("el 3MF no pone en la cama los mismos objetos que trae")
    return [objetos[k] for k in puestos]


def igual(esperado, leido, tolerancia=1e-3):
    """¿Lo que se leyó del archivo es el modelo que se quiso escribir?

    Compara cuántos triángulos hay, la caja, el volumen y, al final, cada punto de cada triángulo, en el mismo orden. La
    holgura es de una milésima de milímetro: un STL guarda cada medida en 32 bits, con siete cifras buenas.
    """
    a, b = resumen(esperado), resumen(leido)
    if a["triangulos"] != b["triangulos"]:
        return False
    for e in range(3):
        if abs(a["min"][e] - b["min"][e]) > tolerancia or abs(a["max"][e] - b["max"][e]) > tolerancia:
            return False
    if abs(a["volumen"] - b["volumen"]) > max(1e-3, abs(a["volumen"]) * 1e-4):
        return False
    for t, u in zip(esperado, leido):
        for p, q in zip(t, u):
            if abs(p[0] - q[0]) > tolerancia or abs(p[1] - q[1]) > tolerancia or abs(p[2] - q[2]) > tolerancia:
                return False
    return True
