#!/usr/bin/env python3
"""El proyecto en PDF: lo que se lleva al taller para cortar y armar. Sin precios: el presupuesto es otro PDF.

  hojas.py guardar <entrada.json {"id": "…", "receta": "{…}", "datos": "{…}"}> <salida.json>

La interfaz arma todo con el mismo motor de la pantalla (ui/motor/hojas.js, plano.js, lista.js y dibujo.js) y lo manda ya
en números y en palabras. Este archivo no confía en eso:

  1. Revisa cada dato con una lista blanca: textos cortos y de una línea, números finitos y dentro de su rango.
  2. Vuelve a medir cada plano contra la receta, que también llega y pasa por receta_formato.validar: que estén todas las
     piezas y ninguna más, con su cantidad y su grueso; que cada punta del contorno y de cada hueco de la receta esté en el
     dibujo; que cada recorrido sea el de la receta; y que el ancho, el alto, las cotas de los huecos y la escala sean las
     que este lado mide en el dibujo. Si algo no cuadra, no escribe nada: un plano con una cota mala echa a perder la pieza
     que alguien marca y corta a mano.
  3. Escribe las hojas (bin/hoja_pdf.py), A4 apaisadas, y las deja en la carpeta del proyecto: ~/Talla/<proyecto>/.

Las hojas: la portada (qué es, el dibujo armado y abierto, sus datos y, si es un borrador, lo que le falta); lo que hace
falta (qué comprar, las piezas, las fresas con su porqué, cuánto demora, lo que hay que mirar al cortar y lo que Talla no ha
medido); el plano cotado de cada pieza, igual al de la pestaña «Planos», a tamaño real cuando cabe; y los pasos del armado,
cada uno con su dibujo. El PDF anterior no se pisa: pasa a la papelera de la app.
"""
import datetime
import json
import math
import os
import shutil
import tempfile
import time

import codigo
import hoja_pdf
import nucleo
import receta_formato

#: El nombre del archivo, por idioma. Los mismos de escritorio/src/taller.rs (PROYECTOS), que es quien lo abre.
ARCHIVO = {"es": "Proyecto.pdf", "en": "Project.pdf"}
#: Lo más que pesa lo que llega: los mismos topes de la acción en app.json.
MAXIMO, RECETA_MAX = 4_000_000, 400_000
#: Lo que se acepta de cada lista.
MAX_HECHOS, MAX_BORRADOR, MAX_FIGURAS, MAX_COMPRA, MAX_FRESAS, MAX_TIEMPO, MAX_AVISOS, MAX_NOTAS = 10, 20, 2, 40, 12, 6, 20, 10
MAX_PIEZAS, MAX_PASOS = receta_formato.MAX_PIEZAS, receta_formato.MAX_PASOS
#: Los números que caben en todos los dibujos juntos (los del proyecto, los de los pasos y los planos). Lo que llega pesa a lo
#: más MAXIMO letras, y un número lleva por lo menos dos («0,»): el tope tiene que quedar más abajo para servir de algo. Los
#: ejemplos mandan unos 40.000 (pruebas/hojas.mjs).
MAX_NUMEROS = 1_000_000
MAX_CARAS = 80_000

# ── El plano: los mismos números de ui/motor/plano.js ─────────────────────────────────────────────────────────────────────
# Están escritos de nuevo a propósito. pruebas/test_hojas.py revisa que la escala y las cotas de este lado sean las de la
# pantalla en cada pieza de cada ejemplo.
HOJA = {"ancho": 297.0, "alto": 210.0, "margen": 10.0}           # mm: A4 apaisada
COTA, ENTRE, TEXTO, PIE = 10.0, 9.0, 4.2, 16.0                    # mm: las bandas de cotas y la viñeta
DIVISORES = (1.5, 2, 2.5, 3, 4, 5, 7.5, 10, 15, 20, 25, 50, 100)  # las escalas que una persona comprueba con una regla
JUNTA = 0.2          # mm: dos posiciones de hueco más cerca que esto llevan una sola cota
MAX_COTAS = 8        # cotas por lado
TOL = 0.02           # mm: lo que puede diferir una cota de lo que mide su dibujo, que llega a la centésima
SOBRE = 0.05         # mm: lo que puede apartarse del dibujo una punta de la receta
RAYA = 50.0          # mm: la raya del pie que dice si la hoja salió al 100 %
MM = 72 / 25.4       # puntos por milímetro

DICE = {
    "es": {"rotulo": "PROYECTO", "doc": "Proyecto: {nombre}", "hecho": "Hecho con Talla",
           "borrador": "Borrador: todavía no se puede cortar", "mas": "y {n} más.",
           "necesitas": "Lo que necesitas", "compra": "Qué comprar", "piezas": "Las piezas", "pieza": "Pieza",
           "cantidad": "Cantidad", "medidas": "Medidas", "fresas": "Las fresas, y para qué", "demora": "Cuánto demora",
           "alcortar": "Al cortar", "notas": "Lo que Talla no ha medido", "armado": "Cómo se arma", "paso": "Paso {n}",
           "real": "Tamaño real", "escala": "Escala 1:{n}", "una": "1 pieza", "varias": "{n} piezas",
           "raya": "Mide {n} mm impresa al 100 %", "indice": "En este PDF", "hoja": "hoja {n}", "hojas": "hojas {a} a {b}",
           "planos": "Los planos"},
    "en": {"rotulo": "PROJECT", "doc": "Project: {nombre}", "hecho": "Made with Talla",
           "borrador": "Draft: it cannot be cut yet", "mas": "and {n} more.",
           "necesitas": "What you need", "compra": "What to buy", "piezas": "The parts", "pieza": "Part",
           "cantidad": "Quantity", "medidas": "Size", "fresas": "The bits, and what for", "demora": "How long it takes",
           "alcortar": "While cutting", "notas": "What Talla has not measured", "armado": "How to assemble it",
           "paso": "Step {n}", "real": "Actual size", "escala": "Scale 1:{n}", "una": "1 part", "varias": "{n} parts",
           "raya": "Measures {n} mm printed at 100%", "indice": "In this PDF", "hoja": "page {n}", "hojas": "pages {a} to {b}",
           "planos": "The plans"},
}
MESES = {"es": ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre",
                "noviembre", "diciembre"],
         "en": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
                "November", "December"]}
VERDE = (0.04, 0.42, 0.24)
ROJO = (0.62, 0.12, 0.1)
#: El gris de cada cara del dibujo según la luz que le llega: de la más oscura a la que mira a la luz.
TONOS = (0.72, 0.82, 0.91, 1.0)
#: El plano se imprime en negro sobre blanco, como el de la pantalla al imprimirlo (ui/app.css, @media print).
TINTA, COTAS, GUIAS, PIEZA = 0.0, 0.27, 0.6, 0.94


class _Malo(Exception):
    """Algo de lo que llegó no sirve. La frase es la que ve la persona."""


# ── Leer lo que llega ─────────────────────────────────────────────────────────────────────────────────────────────────────

def _texto(v, largo):
    """Un texto de la persona o de la interfaz: en una sola línea, sin controles, cortado a su largo."""
    if not isinstance(v, str):
        return ""
    limpio = "".join(c if c.isprintable() else " " for c in v)
    return " ".join(limpio.split())[:largo]


def _numero(v, minimo=-1e6, maximo=1e6):
    """Un número finito dentro de su rango, o None. Un bool no es un número."""
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or not (minimo <= v <= maximo):
        return None
    return float(v)


def _entero(v, minimo, maximo):
    n = _numero(v, minimo, maximo)
    return int(n) if n is not None and n == int(n) else None


def _lista(x, clave, tope):
    v = x.get(clave)
    return v[:tope] if isinstance(v, list) else []


def _pares(ls, largo_a, largo_b):
    """[[rótulo, valor]…] de textos, sin los que llegan vacíos."""
    salen = []
    for p in ls:
        if isinstance(p, list) and len(p) == 2:
            a, b = _texto(p[0], largo_a), _texto(p[1], largo_b)
            if a and b:
                salen.append((a, b))
    return salen


def _textos(ls, largo):
    return [t for t in (_texto(v, largo) for v in ls) if t]


def _puntos(l, minimo):
    """Una línea de puntos plana [x, y, x, y…] de números finitos, como pares. None si no se entiende."""
    if not isinstance(l, list) or len(l) % 2 or len(l) < minimo * 2:
        return None
    sale = []
    for i in range(0, len(l), 2):
        x, y = _numero(l[i]), _numero(l[i + 1])
        if x is None or y is None:
            return None
        sale.append((x, y))
    return sale


def _caja(ps):
    xs, ys = [p[0] for p in ps], [p[1] for p in ps]
    return min(xs), min(ys), max(xs), max(ys)


def _r2(x):
    """Redondeado a la centésima, como `redondo` de plano.js (la mitad sube)."""
    return math.floor(x * 100 + 0.5) / 100


def _puntas(contorno):
    """Las puntas de cada tramo de un contorno de la receta (donde termina cada M, L, C, Q y A) y una caja que contiene
    toda la curva: los controles de una curva la encierran, y un arco no se aleja de sus puntas más que su diámetro."""
    puntas, x0, y0, x1, y1 = [], math.inf, math.inf, -math.inf, -math.inf
    x = y = 0.0

    def suma(px, py, holgura=0.0):
        nonlocal x0, y0, x1, y1
        x0, y0, x1, y1 = min(x0, px - holgura), min(y0, py - holgura), max(x1, px + holgura), max(y1, py + holgura)

    for c in contorno:
        if c[0] in ("M", "L"):
            x, y = c[1], c[2]
        elif c[0] == "C":
            suma(c[1], c[2])
            suma(c[3], c[4])
            x, y = c[5], c[6]
        elif c[0] == "Q":
            suma(c[1], c[2])
            x, y = c[3], c[4]
        elif c[0] == "A":
            radio = max(abs(c[1]), abs(c[2]), math.hypot(c[6] - x, c[7] - y) / 2)
            suma(x, y, 2 * radio)
            x, y = c[6], c[7]
        else:
            continue
        puntas.append((x, y))
        suma(x, y)
    return puntas, (x0, y0, x1, y1)


def _es_de(linea, contorno):
    """¿Esa línea de puntos es el dibujo de ese contorno de la receta? Cada punta de la receta tiene que ser un punto del
    dibujo (a SOBRE mm) y el dibujo no puede salirse de lo que encierra la curva."""
    puntas, (x0, y0, x1, y1) = _puntas(contorno)
    celdas = {}
    for px, py in linea:
        celdas.setdefault((math.floor(px / 0.1), math.floor(py / 0.1)), []).append((px, py))
    for px, py in puntas:
        cx, cy = math.floor(px / 0.1), math.floor(py / 0.1)
        if not any(math.hypot(qx - px, qy - py) <= SOBRE for dx in (-1, 0, 1) for dy in (-1, 0, 1)
                   for qx, qy in celdas.get((cx + dx, cy + dy), ())):
            return False
    a0, b0, a1, b1 = _caja(linea)
    return a0 >= x0 - SOBRE and b0 >= y0 - SOBRE and a1 <= x1 + SOBRE and b1 <= y1 + SOBRE


def _distintas(valores):
    """Las posiciones distintas, juntando las que están a JUNTA mm o menos, en orden. La misma cuenta de plano.js."""
    fuera = []
    for v in sorted(valores):
        if not fuera or abs(fuera[-1] - v) > JUNTA:
            fuera.append(v)
    return fuera[:MAX_COTAS]


def _banda(cuantas):
    """Cuánto papel se lleva la banda de cotas de un lado: la de la pieza entera más una por posición de hueco."""
    return COTA + ENTRE * cuantas + TEXTO


def escala(ancho, alto, cotas_x, cotas_y):
    """La escala a la que la pieza entra en la hoja: 1 (tamaño real) o 1 en un divisor de la lista. La de P.escala."""
    util_ancho = HOJA["ancho"] - 2 * HOJA["margen"] - _banda(cotas_y)
    util_alto = HOJA["alto"] - 2 * HOJA["margen"] - PIE - _banda(cotas_x)
    cabe = min(util_ancho / max(ancho, 1), util_alto / max(alto, 1))
    if cabe >= 1:
        return 1.0
    for d in DIVISORES:
        if 1 / d <= cabe:
            return 1 / d
    return cabe


def medir(contorno, huecos):
    """Lo que dice un plano, medido en su dibujo: {ancho, alto, x, y, cotasX, cotasY, formas}. Las mismas cuentas de
    P.medidas, hechas de nuevo aquí."""
    x0, y0, x1, y1 = _caja(contorno)
    cajas = []
    for h in huecos:
        a0, b0, a1, b1 = _caja(h)
        cajas.append((_r2(a0 - x0), _r2(b0 - y0), _r2(a1 - a0), _r2(b1 - b0)))
    formas = []
    for _, _, w, h in cajas:
        igual = next((f for f in formas if abs(f[0] - w) < 0.2 and abs(f[1] - h) < 0.2), None)
        if igual:
            igual[2] += 1
        else:
            formas.append([w, h, 1])
    return {"ancho": _r2(x1 - x0), "alto": _r2(y1 - y0), "x": x0, "y": y0, "formas": formas,
            "cotasX": _distintas([c[0] for c in cajas]), "cotasY": _distintas([c[1] for c in cajas])}


def _iguales(a, b, tol=TOL):
    return len(a) == len(b) and all(abs(x - y) <= tol for x, y in zip(a, b))


def _plano(x, pieza, receta):
    """Un plano que llegó, revisado contra su pieza de la receta. Lanza _Malo si no cuadra."""
    nombre = _texto(pieza.get("id"), 80)
    malo = _Malo(f"El plano de «{nombre}» no cuadra con la receta. No se guardó nada.")
    if not isinstance(x, dict) or x.get("id") != pieza.get("id"):
        raise malo
    if _entero(x.get("cantidad"), 1, 999) != pieza.get("cantidad"):
        raise malo
    grueso = receta_formato.material_de(receta, pieza).get("grueso")
    if _numero(x.get("grueso"), 0, 1000) is None or abs(x["grueso"] - grueso) > 1e-9:
        raise malo
    contorno = _puntos(x.get("contorno"), 3)
    if contorno is None or not _es_de(contorno, pieza["contorno"]):
        raise malo
    suyos = pieza.get("huecos") or []
    llegan = x.get("huecos") if isinstance(x.get("huecos"), list) else None
    if llegan is None or len(llegan) != len(suyos):
        raise malo
    huecos = []
    for l, h in zip(llegan, suyos):
        p = _puntos(l, 3)
        if p is None or not _es_de(p, h):
            raise malo
        huecos.append(p)
    # Los recorridos de una cajera o una ranura y los puntos de un taladro son los de la receta, uno por uno.
    rutas, centros = [], []
    for o in pieza.get("operaciones") or []:
        if isinstance(o.get("ruta"), list) and len(o["ruta"]) > 1:
            rutas.append([q for p in o["ruta"] for q in (_r2(p[0]), _r2(p[1]))])
        for p in o.get("puntos") or []:
            centros += [_r2(p[0]), _r2(p[1])]
    llegan_rutas = x.get("rutas") if isinstance(x.get("rutas"), list) else None
    if llegan_rutas is None or len(llegan_rutas) != len(rutas) or not all(
            isinstance(a, list) and _iguales(a, b, 0.011) for a, b in zip(llegan_rutas, rutas)):
        raise malo
    if not isinstance(x.get("centros"), list) or not _iguales(x["centros"], centros, 0.011):
        raise malo
    # Los adornos los arma ui/motor/adornos.js: aquí se mira que estén sobre la pieza.
    x0, y0, x1, y1 = _caja(contorno)
    adentro = lambda p: x0 - SOBRE <= p[0] <= x1 + SOBRE and y0 - SOBRE <= p[1] <= y1 + SOBRE  # noqa: E731
    adornos = {}
    for k in ("calados", "grabados"):
        ls = x.get(k) if isinstance(x.get(k), list) else None
        if ls is None or len(ls) > receta_formato.MAX_ADORNOS * 40:
            raise malo
        adornos[k] = [_puntos(l, 3) for l in ls]
        if any(p is None or not all(adentro(q) for q in p) for p in adornos[k]):
            raise malo
    # Las cotas y la escala: las que este lado mide en el dibujo, o nada.
    m = medir(contorno, huecos)
    if (_numero(x.get("ancho")) is None or _numero(x.get("alto")) is None or abs(x["ancho"] - m["ancho"]) > TOL
            or abs(x["alto"] - m["alto"]) > TOL):
        raise malo
    for k in ("cotasX", "cotasY"):
        if not isinstance(x.get(k), list) or any(_numero(v) is None for v in x[k]) or not _iguales(x[k], m[k]):
            raise malo
    formas = x.get("formas")
    if not isinstance(formas, list) or len(formas) != len(m["formas"]) or not all(
            isinstance(f, dict) and _iguales([f.get("ancho"), f.get("alto")], g[:2]) and f.get("cuantos") == g[2]
            for f, g in zip(formas, m["formas"])):
        raise malo
    e = escala(x["ancho"], x["alto"], len(x["cotasX"]), len(x["cotasY"]))
    if _numero(x.get("escala"), 1e-6, 1) is None or abs(x["escala"] - e) > 1e-9:
        raise malo
    textos = x.get("textos") if isinstance(x.get("textos"), dict) else {}
    return {
        "nombre": _texto(textos.get("pieza"), 60) or nombre, "material": _texto(textos.get("material"), 80),
        "huecos_dicen": _texto(textos.get("huecos"), 300), "cantidad": pieza["cantidad"], "escala": e,
        "ancho": x["ancho"], "alto": x["alto"], "cotasX": x["cotasX"], "cotasY": x["cotasY"], "caja": (m["x"], m["y"]),
        "contorno": contorno, "huecos": huecos, "calados": adornos["calados"], "grabados": adornos["grabados"],
        "rutas": [_puntos(r, 2) for r in rutas], "centros": [(centros[i], centros[i + 1]) for i in range(0, len(centros), 2)],
        "numeros": sum(len(l) for l in [x["contorno"], *x["huecos"], *x["calados"], *x["grabados"], *x["rutas"]]),
    }


def _leer(d):
    """Lo que llegó de la interfaz, revisado. Devuelve (datos, None) o (None, por qué no)."""
    crudo, receta = d.get("datos"), d.get("receta")
    if not isinstance(crudo, str) or len(crudo) > MAXIMO or not isinstance(receta, str) or len(receta) > RECETA_MAX:
        return None, "No me llegó el proyecto."
    try:
        x, r = json.loads(crudo), json.loads(receta)
    except ValueError:
        return None, "No me llegó el proyecto."
    if not isinstance(x, dict) or not isinstance(r, dict):
        return None, "No me llegó el proyecto."
    if r.get("id") != d.get("id") or receta_formato.validar(r):
        return None, "La receta de este proyecto no se entiende. No se guardó nada."
    nombre = _texto(x.get("nombre"), 120)
    if not nombre:
        return None, "No me llegó el proyecto."

    # Los planos: uno por pieza de la receta, en su orden, y ninguno más.
    llegan = x.get("planos") if isinstance(x.get("planos"), list) else []
    if len(llegan) != len(r["piezas"]):
        return None, "Faltan planos: la receta trae {n} piezas y llegaron {m}. No se guardó nada.".format(
            n=len(r["piezas"]), m=len(llegan))
    try:
        planos = [_plano(p, pieza, r) for p, pieza in zip(llegan, r["piezas"])]
    except _Malo as e:
        return None, str(e)

    # Los dibujos: el del proyecto, armado y abierto, y el de cada paso.
    figuras, pasos, numeros = [], [], sum(p["numeros"] for p in planos)
    for f in _lista(x, "figuras", MAX_FIGURAS):
        leida = hoja_pdf.leer_figura(f, MAX_CARAS, MAX_NUMEROS)
        if leida is None:
            return None, "El dibujo del proyecto no se entiende. No se guardó nada."
        figuras.append(leida)
        numeros += leida[2]
    armado = r.get("armado") or []
    llegan = x.get("pasos") if isinstance(x.get("pasos"), list) else []
    if len(llegan) != len(armado):
        return None, "Los pasos del armado no son los de la receta. No se guardó nada."
    for p, a in zip(llegan, armado):
        if not isinstance(p, dict) or _entero(p.get("paso"), 1, MAX_PASOS) != a.get("paso"):
            return None, "Los pasos del armado no son los de la receta. No se guardó nada."
        figura = None
        if p.get("figura") is not None:
            figura = hoja_pdf.leer_figura(p["figura"], MAX_CARAS, MAX_NUMEROS)
            if figura is None:
                return None, "El dibujo del proyecto no se entiende. No se guardó nada."
            numeros += figura[2]
        pasos.append({"paso": a["paso"], "texto": _texto(p.get("texto"), 600), "figura": figura})
    if numeros > MAX_NUMEROS:
        return None, "El proyecto es demasiado grande para el PDF."

    piezas = []
    for p in _lista(x, "piezas", MAX_PIEZAS):
        if not isinstance(p, dict):
            continue
        n, cuantas = _texto(p.get("nombre"), 60), _entero(p.get("cantidad"), 1, 999)
        medidas = [_numero(p.get(k), 0, 100_000) for k in ("ancho", "alto", "grueso")]
        if n and cuantas and None not in medidas:
            piezas.append({"nombre": n, "cantidad": cuantas, "medidas": medidas, "material": _texto(p.get("material"), 80)})
    compra = []
    for c in _lista(x, "compra", MAX_COMPRA):
        if isinstance(c, list) and len(c) == 2 and _entero(c[0], 1, 99_999) and _texto(c[1], 200):
            compra.append((int(c[0]), _texto(c[1], 200)))
    fresas = []
    for f in _lista(x, "fresas", MAX_FRESAS):
        if isinstance(f, dict) and _texto(f.get("nombre"), 120):
            fresas.append({k: _texto(f.get(k), 300) for k in ("nombre", "senas", "forma", "porque", "numeros")})
    return {
        "nombre": nombre, "descripcion": _texto(x.get("descripcion"), 300), "taller": _texto(x.get("taller"), 80),
        "hechos": _pares(_lista(x, "hechos", MAX_HECHOS), 40, 160), "borrador": _textos(_lista(x, "borrador", MAX_BORRADOR), 300),
        "figuras": figuras, "compra": compra, "piezas": piezas, "fresas": fresas,
        "tiempo": _pares(_lista(x, "tiempo", MAX_TIEMPO), 40, 80), "alcortar": _textos(_lista(x, "alcortar", MAX_AVISOS), 300),
        "notas": _pares(_lista(x, "notas", MAX_NOTAS), 60, 600), "planos": planos, "pasos": pasos,
    }, None


# ── Escribir las hojas ────────────────────────────────────────────────────────────────────────────────────────────────────

def _numero_dice(v, ingles):
    """Una medida para leer: entera si es redonda, con un decimal si no, y con coma en español. La regla de P.medida."""
    t = str(int(round(v))) if abs(v - round(v)) < 0.05 else f"{math.floor(v * 10 + 0.5) / 10:.1f}"
    return t if ingles else t.replace(".", ",")


def _fecha(dia, ingles):
    mes = MESES["en" if ingles else "es"][dia.month - 1]
    return f"{mes} {dia.day}, {dia.year}" if ingles else f"{dia.day} de {mes} de {dia.year}"


def _hoy():
    """El día de hoy (TALLA_HOY=AAAA-MM-DD lo fija en las pruebas)."""
    try:
        return datetime.date.fromisoformat(nucleo.entorno("HOY") or "")
    except ValueError:
        return datetime.date.today()


class _Hojas:
    """El PDF entero. Todas las hojas son A4 apaisadas: así entra el plano de una pieza, y el resto se lee en dos columnas."""

    M = 40.0          # el margen de las hojas de texto, en puntos

    def __init__(self, d, hoy, ingles):
        self.d, self.hoy, self.ingles = d, hoy, ingles
        self.dice = DICE["en" if ingles else "es"]
        self.h = hoja_pdf.Hoja(self.dice["doc"].format(nombre=d["nombre"]), d["taller"], hoja_pdf.A4[1], hoja_pdf.A4[0])
        self.W, self.H = self.h.ancho, self.h.alto
        self.fondo = self.H - 46
        self.sin_pie = set()           # las hojas de planos llevan su número en la viñeta
        self.partes = {}               # dónde empieza y termina cada parte, para el índice de la portada

    # ── Lo común ──
    def _una(self, texto, cuerpo, tope, negra=False):
        """Un texto en un solo renglón que cabe en `tope` puntos: si no cabe, se corta con «…»."""
        rs = hoja_pdf.renglones(texto, cuerpo, tope, negra, maximo=1)
        return rs[0] if rs else ""

    def _cabeza(self, izquierda):
        h, M = self.h, self.M
        h.texto(M, 34, self._una(izquierda, 9, self.W - 2 * M - 160, True), 9, True, 0.35)
        h.texto(self.W - M, 34, _fecha(self.hoy, self.ingles), 9, color=0.35, alinea="derecha")
        h.linea(M, 44, self.W - M, 44, 0.6, 0.8)
        return 44.0

    def _hoja_de_texto(self, titulo):
        self.h.pagina()
        y = self._cabeza(self.d["nombre"])
        self.h.texto(self.M, y + 30, titulo, 16, True)
        return y + 54

    def _parte(self, clave):
        a, _ = self.partes.get(clave, (self.h.paginas, 0))
        self.partes[clave] = (a, self.h.paginas)

    # ── La portada ──
    def portada(self):
        h, d, M, dice = self.h, self.d, self.M, self.dice
        ancho = self.W - 2 * M
        h.pagina()
        y = self._cabeza(d["taller"])
        h.texto(M, y + 28, dice["rotulo"], 9, True, VERDE)
        y = h.parrafo(M, y + 54, ancho, d["nombre"], 22, True, salto=1.2, maximo=1)
        if d["descripcion"]:
            y = h.parrafo(M, y - 4, ancho, d["descripcion"], 10, color=0.3, salto=1.35, maximo=2)
        # Si es un borrador, lo primero que se lee es qué le falta.
        if d["borrador"]:
            y += 4
            filas = []
            for t in d["borrador"][:4]:
                filas += [(r, k == 0) for k, r in enumerate(hoja_pdf.renglones(t, 9.5, ancho - 40, maximo=2))]
            resto = len(d["borrador"]) - 4
            alto = 40 + len(filas) * 13 + (13 if resto > 0 else 0)
            h.caja(M, y, ancho, alto, relleno=(0.99, 0.94, 0.93), borde=ROJO, grosor=0.8)
            h.texto(M + 14, y + 19, dice["borrador"], 11, True, ROJO)
            yy = y + 36
            for r, primera in filas:
                if primera:
                    h.texto(M + 14, yy, "·", 9.5, True, ROJO)
                h.texto(M + 26, yy, r, 9.5, color=0.15)
                yy += 13
            if resto > 0:
                h.texto(M + 26, yy, dice["mas"].format(n=resto), 9.5, color=0.35)
            y += alto + 14
        # Lo de abajo se mide primero: los dibujos se quedan con el lugar que sobra.
        col = 4
        wd = ancho / col
        hechos = [(rotulo, hoja_pdf.renglones(valor, 10, wd - 14, maximo=2)) for rotulo, valor in d["hechos"]]
        # Cada fila mide lo que su dato más largo: uno de dos renglones no se monta en el rótulo de abajo.
        altos = [24 + 12 * max(len(rs) for _, rs in hechos[i:i + col]) for i in range(0, len(hechos), col)]
        abajo = sum(altos) + 34
        alto = self.fondo - y - abajo - 10
        # Con un borrador largo y datos de dos renglones puede no quedar lugar: el dibujo cede (los pasos del armado lo
        # traen igual), y nada se sale de la hoja.
        if d["figuras"] and alto >= 90:
            n = len(d["figuras"])
            w = (ancho - 24 * (n - 1)) / n
            for k, f in enumerate(d["figuras"]):
                h.dibujo(f, M + k * (w + 24), y, w, alto, TONOS)
            y += alto + 14
        h.linea(M, y, self.W - M, y, 0.4, 0.85)
        y += 18
        for i, (rotulo, rs) in enumerate(hechos):
            x = M + wd * (i % col)
            h.texto(x, y, self._una(rotulo.upper(), 7.5, wd - 14), 7.5, color=0.5)
            for k, r in enumerate(rs):
                h.texto(x, y + 14 + k * 12, r, 10, color=0.1)
            if i % col == col - 1 or i == len(hechos) - 1:
                y += altos[i // col]
        self._indice_y = y + 6

    def indice(self):
        """El índice va al final, cuando ya se sabe en qué hoja quedó cada parte."""
        dice, ps = self.dice, []
        for clave, titulo in (("necesitas", dice["necesitas"]), ("planos", dice["planos"]), ("armado", dice["armado"])):
            if clave in self.partes:
                a, b = self.partes[clave]
                ps.append(f"{titulo}: " + (dice["hoja"].format(n=a) if a == b else dice["hojas"].format(a=a, b=b)))
        if ps and self._indice_y < self.fondo:
            self.h.ir(1)
            x = self.M + self.h.texto(self.M, self._indice_y, dice["indice"] + ":  ", 9, True, 0.35)
            self.h.texto(x, self._indice_y, "  ·  ".join(ps), 9, color=0.35)

    # ── Lo que hace falta: dos columnas que corren ──
    def necesitas(self):
        h, d, dice = self.h, self.d, self.dice
        gap = 30.0
        w = (self.W - 2 * self.M - gap) / 2
        cols = [self.M, self.M + w + gap]
        estado = {"k": 0, "y": self._hoja_de_texto(dice["necesitas"]), "arriba": None}
        estado["arriba"] = estado["y"]
        self._parte("necesitas")

        def lugar(alto):
            if estado["y"] + alto <= self.fondo or estado["y"] <= estado["arriba"]:
                return
            estado["k"] += 1
            if estado["k"] >= len(cols):
                estado["k"] = 0
                estado["arriba"] = self._hoja_de_texto(dice["necesitas"])
                self._parte("necesitas")
            estado["y"] = estado["arriba"]

        x = lambda: cols[estado["k"]]  # noqa: E731

        def titulo(t, primero):
            lugar(26 + primero)
            h.texto(x(), estado["y"] + 4, t, 12, True, VERDE)
            estado["y"] += 22

        def lineas(rs, cuerpo, salto, sangria=0, negra=False, color=0.1):
            for r in rs:
                h.texto(x() + sangria, estado["y"], r, cuerpo, negra, color)
                estado["y"] += salto

        if d["compra"]:
            primero = True
            # La columna de las cantidades mide lo que la más ancha: «99999 ×» no se sale por la izquierda.
            cuanto_w = max(hoja_pdf.ancho(f"{c} ×", 10, True) for c, _ in d["compra"]) + 6
            for cuanto, texto in d["compra"]:
                rs = hoja_pdf.renglones(texto, 10, w - cuanto_w - 8)
                if primero:
                    titulo(dice["compra"], len(rs) * 13.5)
                    primero = False
                lugar(len(rs) * 13.5)
                h.texto(x() + cuanto_w, estado["y"], f"{cuanto} ×", 10, True, 0.1, "derecha")
                lineas(rs, 10, 13.5, sangria=cuanto_w + 8)
                estado["y"] += 3
            estado["y"] += 12
        if d["piezas"]:
            titulo(dice["piezas"], 38)
            def rotulos():
                h.texto(x(), estado["y"], dice["pieza"].upper(), 7.5, color=0.5)
                h.texto(x() + w * 0.6, estado["y"], dice["cantidad"].upper(), 7.5, color=0.5, alinea="derecha")
                h.texto(x() + w, estado["y"], dice["medidas"].upper(), 7.5, color=0.5, alinea="derecha")
                h.linea(x(), estado["y"] + 5, x() + w, estado["y"] + 5, 0.4, 0.8)
                estado["y"] += 18
            rotulos()
            for p in d["piezas"]:
                alto = 15 + (11 if p["material"] else 0)
                antes = estado["k"], estado["arriba"]
                lugar(alto)
                if (estado["k"], estado["arriba"]) != antes:
                    rotulos()
                a, b, g = (_numero_dice(v, self.ingles) for v in p["medidas"])
                h.texto(x(), estado["y"], hoja_pdf.renglones(p["nombre"], 10, w * 0.45, maximo=1)[0], 10, color=0.1)
                h.texto(x() + w * 0.6, estado["y"], str(p["cantidad"]), 10, color=0.1, alinea="derecha")
                h.texto(x() + w, estado["y"], f"{a} × {b} × {g} mm", 10, color=0.1, alinea="derecha")
                if p["material"]:
                    h.texto(x(), estado["y"] + 11, hoja_pdf.renglones(p["material"], 8.5, w * 0.55, maximo=1)[0], 8.5, color=0.45)
                estado["y"] += alto
            estado["y"] += 12
        if d["fresas"]:
            primero = True
            for f in d["fresas"]:
                partes = [(hoja_pdf.renglones(f["nombre"], 10.5, w, True, maximo=2), 10.5, True, 0.1)]
                for k, color in (("senas", 0.4), ("forma", 0.25), ("porque", 0.25), ("numeros", VERDE)):
                    if f[k]:
                        partes.append((hoja_pdf.renglones(f[k], 9, w, maximo=4), 9, False, color))
                alto = sum(len(rs) * (c * 1.4) for rs, c, _, _ in partes) + 8
                if primero:
                    titulo(dice["fresas"], alto)
                    primero = False
                lugar(alto)
                for rs, c, negra, color in partes:
                    lineas(rs, c, c * 1.4, negra=negra, color=color)
                estado["y"] += 8
            estado["y"] += 8
        if d["tiempo"]:
            titulo(dice["demora"], 15 * len(d["tiempo"]))
            for rotulo, valor in d["tiempo"]:
                lugar(15)
                ancho_rotulo = h.texto(x(), estado["y"], self._una(rotulo, 10, w * 0.5, True) + ":  ", 10, True, 0.1)
                h.texto(x() + ancho_rotulo, estado["y"], self._una(valor, 10, w - ancho_rotulo), 10, color=0.1)
                estado["y"] += 15
            estado["y"] += 12
        if d["alcortar"]:
            primero = True
            for t in d["alcortar"]:
                rs = hoja_pdf.renglones(t, 9.5, w - 12, maximo=4)
                if primero:
                    titulo(dice["alcortar"], len(rs) * 13)
                    primero = False
                lugar(len(rs) * 13 + 3)
                h.texto(x(), estado["y"], "·", 9.5, True, 0.4)
                lineas(rs, 9.5, 13, sangria=12)
                estado["y"] += 3
            estado["y"] += 12
        if d["notas"]:
            primero = True
            for rotulo, texto in d["notas"]:
                rs = hoja_pdf.renglones(texto, 8.5, w, maximo=8)
                alto = 12 + len(rs) * 11.5 + 6
                if primero:
                    titulo(dice["notas"], alto)
                    primero = False
                lugar(alto)
                h.texto(x(), estado["y"], self._una(rotulo, 9, w, True), 9, True, 0.2)
                estado["y"] += 12
                lineas(rs, 8.5, 11.5, color=0.35)
                estado["y"] += 6

    # ── El plano de una pieza ──
    #: Dónde va la raya de 50 mm en la viñeta de un plano: a la izquierda de la cantidad y la escala (mm de la hoja).
    RAYA_X = HOJA["ancho"] - HOJA["margen"] - 52 - RAYA

    def plano(self, p):
        """Una hoja por pieza, como el SVG de ui/motor/plano.js: la misma escala, las mismas cotas y la misma viñeta."""
        h, dice, ingles = self.h, self.dice, self.ingles
        h.pagina()
        self.sin_pie.add(h.paginas)
        self._parte("planos")
        W, H, margen = HOJA["ancho"], HOJA["alto"], HOJA["margen"]
        e = p["escala"]
        dw, dh = p["ancho"] * e, p["alto"] * e
        bx, by = _banda(len(p["cotasY"])), _banda(len(p["cotasX"]))
        zx, zy, zw, zh = margen + bx, margen, W - 2 * margen - bx, H - 2 * margen - PIE - by
        ox, oy = zx + (zw - dw) / 2, zy + (zh - dh) / 2
        cx, cy = p["caja"]

        def pt(q):                      # de la pieza (mm, y hacia arriba) a la hoja (puntos, y hacia abajo)
            return ((ox + (q[0] - cx) * e) * MM, (oy + dh - (q[1] - cy) * e) * MM)

        def plana(ps):
            return [v for q in ps for v in pt(q)]

        # La pieza con sus huecos y sus calados (par-impar: lo de adentro queda en blanco), y encima sus bordes.
        h.figura([plana(p["contorno"])] + [plana(x) for x in p["huecos"] + p["calados"]], PIEZA)
        h.trazos([plana(p["contorno"])], True, 0.5 * MM, TINTA)
        h.trazos([plana(x) for x in p["huecos"] + p["calados"]], True, 0.4 * MM, TINTA)
        h.trazos([plana(x) for x in p["grabados"]], True, 0.35 * MM, COTAS, (1.2 * MM, 0.7 * MM))
        h.trazos([plana(x) for x in p["rutas"]], False, 0.3 * MM, COTAS, (2 * MM, 1.5 * MM))
        for q in p["centros"]:
            x, y = pt(q)
            r, l = 1.6 * MM, 2.6 * MM
            h.trazos([[v for a in range(25) for v in (x + r * math.cos(a * math.pi / 12), y + r * math.sin(a * math.pi / 12))]],
                     False, 0.3 * MM, COTAS)
            h.trazos([[x - l, y, x + l, y], [x, y - l, x, y + l]], False, 0.3 * MM, COTAS)

        def flecha(a, b):               # una punta de 2,4 mm sobre la línea a→b, dibujada en b (en mm de la hoja)
            dx, dy = b[0] - a[0], b[1] - a[1]
            largo = math.hypot(dx, dy) or 1
            ux, uy = dx / largo, dy / largo
            px, py = -uy, ux
            puntas = [b, (b[0] - ux * 2.4 + px * 0.9, b[1] - uy * 2.4 + py * 0.9), (b[0] - ux * 2.4 - px * 0.9, b[1] - uy * 2.4 - py * 0.9)]
            h.figura([[v * MM for q in puntas for v in q]], COTAS)

        def cota(a, b, valor, vertical=False):
            h.trazos([[a[0] * MM, a[1] * MM, b[0] * MM, b[1] * MM]], False, 0.25 * MM, COTAS)
            flecha(b, a)
            flecha(a, b)
            mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            texto = _numero_dice(valor, ingles)
            if vertical:
                h.texto((mx - 1.6) * MM, my * MM, texto, TEXTO * MM, color=COTAS, alinea="centro", giro=90)
            else:
                h.texto(mx * MM, (my - 1.6) * MM, texto, TEXTO * MM, color=COTAS, alinea="centro")

        def guia(x1, y1, x2, y2):
            h.trazos([[x1 * MM, y1 * MM, x2 * MM, y2 * MM]], False, 0.2 * MM, GUIAS, (1 * MM, 1 * MM))

        abajo = oy + dh
        cota((ox, abajo + COTA), (ox + dw, abajo + COTA), p["ancho"])
        for i, v in enumerate(p["cotasX"]):
            xx, yy = ox + v * e, abajo + COTA + ENTRE * (i + 1)
            guia(xx, abajo, xx, yy)
            cota((ox, yy), (xx, yy), v)
        cota((ox - COTA, oy + dh), (ox - COTA, oy), p["alto"], vertical=True)
        for i, v in enumerate(p["cotasY"]):
            yy, xx = oy + dh - v * e, ox - COTA - ENTRE * (i + 1)
            guia(ox, yy, xx, yy)
            cota((xx, oy + dh), (xx, yy), v, vertical=True)

        # La viñeta: qué pieza es, de qué, cuántas y a qué escala. Y una raya de 50 mm para ver que salió al 100 %.
        pie = H - margen - PIE
        h.linea(margen * MM, pie * MM, (W - margen) * MM, pie * MM, 0.3 * MM, 0.6)
        izquierda = (W - margen - 112) * MM - margen * MM
        h.texto(margen * MM, (pie + 6.5) * MM, hoja_pdf.renglones(p["nombre"], 5 * MM, izquierda, True, maximo=1)[0], 5 * MM, True, TINTA)
        abajo_dice = "  ·  ".join(t for t in (p["material"], p["huecos_dicen"]) if t)
        if abajo_dice:
            h.texto(margen * MM, (pie + 13) * MM, hoja_pdf.renglones(abajo_dice, 3.8 * MM, izquierda, maximo=1)[0], 3.8 * MM, color=0.4)
        cuantas = dice["una"] if p["cantidad"] == 1 else dice["varias"].format(n=p["cantidad"])
        h.texto((W - margen) * MM, (pie + 6.5) * MM, cuantas, 5 * MM, True, TINTA, "derecha")
        cual = dice["real"] if e == 1 else dice["escala"].format(n=_numero_dice(1 / e, ingles))
        h.texto((W - margen) * MM, (pie + 13) * MM, cual, 3.8 * MM, color=0.4, alinea="derecha")
        r0 = self.RAYA_X
        h.trazos([[r0 * MM, (pie + 6) * MM, (r0 + RAYA) * MM, (pie + 6) * MM]], False, 0.3 * MM, TINTA)
        for k in range(int(RAYA // 10) + 1):
            alto = 2.4 if k in (0, int(RAYA // 10)) else 1.3
            h.trazos([[(r0 + 10 * k) * MM, (pie + 6 - alto) * MM, (r0 + 10 * k) * MM, (pie + 6) * MM]], False, 0.3 * MM, TINTA)
        h.texto((r0 + RAYA / 2) * MM, (pie + 11) * MM, dice["raya"].format(n=_numero_dice(RAYA, ingles)), 7, color=0.4, alinea="centro")

    # ── El armado: seis pasos por hoja ──
    def armado(self):
        h, d, dice, M = self.h, self.d, self.dice, self.M
        gap, por_hoja = 18.0, 6
        w = (self.W - 2 * M - 2 * gap) / 3
        for i, p in enumerate(d["pasos"]):
            if i % por_hoja == 0:
                arriba = self._hoja_de_texto(dice["armado"])
                self._parte("armado")
                alto = (self.fondo - arriba - gap) / 2
            k = i % por_hoja
            x, y = M + (k % 3) * (w + gap), arriba + (k // 3) * (alto + gap)
            h.linea(x, y, x + w, y, 0.6, 0.8)
            h.texto(x, y + 18, dice["paso"].format(n=p["paso"]), 11, True, VERDE)
            yy = h.parrafo(x, y + 34, w, p["texto"], 9.5, color=0.15, salto=1.35, maximo=7)
            if p["figura"]:
                h.dibujo(p["figura"], x, yy - 2, w, max(40.0, y + alto - yy + 2), TONOS, VERDE, 0.35)

    def pies(self):
        """El número de cada hoja, al final, cuando ya se sabe cuántas son."""
        total = self.h.paginas
        for n in range(1, total + 1):
            self.h.ir(n)
            if n in self.sin_pie:          # en un plano, el número va en la viñeta, bajo la raya
                x, y = (self.RAYA_X + RAYA / 2) * MM, (HOJA["alto"] - HOJA["margen"] - 1.5) * MM
                self.h.texto(x, y, f"{n} / {total}", 7, color=0.4, alinea="centro")
                continue
            self.h.texto(self.M, self.H - 22, self.dice["hecho"], 8, color=0.55)
            self.h.texto(self.W - self.M, self.H - 22, f"{n} / {total}", 8, color=0.55, alinea="derecha")

    def bytes(self):
        self.portada()
        self.necesitas()
        for p in self.d["planos"]:
            self.plano(p)
        if self.d["pasos"]:
            self.armado()
        self.indice()
        self.pies()
        return self.h.bytes(time.strftime("%Y%m%d%H%M%S", time.gmtime())), self.h.paginas


def _hoja(d, hoy, ingles):
    """Arma el PDF. Devuelve sus bytes y cuántas hojas tiene."""
    return _Hojas(d, hoy, ingles).bytes()


def _escribir(ruta, crudo):
    """Un archivo de la persona, sin dejarlo nunca a medias: temporal en la misma carpeta y reemplazo."""
    fd, tmp = tempfile.mkstemp(prefix=".talla-", dir=os.path.dirname(ruta))
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(crudo)
        if os.name != "nt":
            os.chmod(tmp, nucleo.DOCUMENTO)
        os.replace(tmp, ruta)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def guardar(d):
    """Revisa el proyecto que armó la interfaz contra su receta y, si cuadra, lo deja en PDF en la carpeta del proyecto."""
    ident = d.get("id")
    if not isinstance(ident, str) or not codigo.ID.fullmatch(ident):
        return {"ok": False, "error": "No me llegó el proyecto."}
    datos, error = _leer(d)
    if error:
        return {"ok": False, "error": error}
    ingles = nucleo.config().get("idioma_ui") == "en"
    crudo, paginas = _hoja(datos, _hoy(), ingles)
    carpeta = nucleo.carpeta_privada(codigo.carpeta_de(ident))
    # El PDF anterior no se pisa ni se queda al lado del nuevo: a la papelera de la app.
    viejos = [a for a in ARCHIVO.values() if os.path.isfile(os.path.join(carpeta, a))]
    if viejos:
        papelera = nucleo.carpeta_privada(os.path.join(nucleo.carpeta_datos(), "papelera", f"proyecto-{ident}-{int(time.time() * 1000)}"))
        for a in viejos:
            shutil.move(os.path.join(carpeta, a), os.path.join(papelera, a))
    archivo = ARCHIVO["en" if ingles else "es"]
    _escribir(os.path.join(carpeta, archivo), crudo)
    return {"ok": True, "carpeta": carpeta, "archivo": archivo, "paginas": paginas}


if __name__ == "__main__":
    nucleo.script({"guardar": guardar}, __doc__)
