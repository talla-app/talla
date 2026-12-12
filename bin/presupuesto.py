#!/usr/bin/env python3
"""El presupuesto: el PDF que la persona le manda a su cliente.

  presupuesto.py guardar <entrada.json> <salida.json>

La cuenta la saca la interfaz (ui/motor/presupuesto.js) con lo que la persona anota: cuánto vale su plancha, su hora de
máquina y su hora de trabajo. Aquí llega ya hecha, como datos, y este archivo hace tres cosas:

  1. Revisa cada dato con una lista blanca: textos cortos y de una línea, números finitos y dentro de su rango.
  2. Vuelve a sumar. El total tiene que ser la suma de las líneas; si no cuadra, no se escribe nada.
  3. Escribe la hoja (bin/hoja_pdf.py) y la deja en la carpeta del proyecto, junto al código: ~/Talla/<proyecto>/.

El presupuesto anterior no se pisa: pasa a la papelera de la app. El nombre del cliente y los montos van solo al PDF: no
quedan en la config ni salen del computador. El tiempo de máquina es un cálculo de Talla, no una medición, y la interfaz
lo dice antes de cobrar por él.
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

#: Los mismos topes de ui/motor/presupuesto.js (pruebas/test_app.py los compara).
TOPE = 1_000_000_000
DIAS = 365
LARGOS = {"cliente": 80, "taller": 80, "nota": 300, "otros": 80, "moneda": 4}
#: Lo que cabe en una hoja: líneas de la cuenta, datos del proyecto, piezas, cosas que lleva y dibujos.
MAX_LINEAS, MAX_HECHOS, MAX_PIEZAS, MAX_LLEVA, MAX_FIGURAS = 8, 8, 200, 40, 2
MAX_CARAS, MAX_NUMEROS = 80_000, 3_000_000
MAXIMO = 4_000_000
#: El nombre del archivo, por idioma. Los mismos de escritorio/src/taller.rs, que es quien lo abre.
ARCHIVO = {"es": "Presupuesto.pdf", "en": "Quote.pdf"}

MESES = {"es": ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre",
                "noviembre", "diciembre"],
         "en": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
                "November", "December"]}
DICE = {
    "es": {"titulo": "PRESUPUESTO", "para": "Para {cliente}", "total": "Total", "hecho": "Hecho con Talla",
           "vale": "Este presupuesto vale por {n} días, hasta el {fecha}.", "vale1": "Este presupuesto vale por 1 día, hasta el {fecha}.",
           "como": "Cómo está hecho", "piezas": "Las piezas", "pieza": "Pieza", "cantidad": "Cantidad", "medidas": "Medidas",
           "lleva": "También lleva", "pie": "Las medidas van en milímetros. Los dibujos no están a escala.", "doc": "Presupuesto: {nombre}"},
    "en": {"titulo": "QUOTE", "para": "For {cliente}", "total": "Total", "hecho": "Made with Talla",
           "vale": "This quote is valid for {n} days, until {fecha}.", "vale1": "This quote is valid for 1 day, until {fecha}.",
           "como": "How it is built", "piezas": "The parts", "pieza": "Part", "cantidad": "Quantity", "medidas": "Size",
           "lleva": "It also includes", "pie": "Sizes are in millimeters. Drawings are not to scale.", "doc": "Quote: {nombre}"},
}
VERDE = (0.04, 0.42, 0.24)
#: El gris de cada cara del dibujo según la luz que le llega: de la más oscura a la que mira a la luz.
TONOS = (0.72, 0.82, 0.91, 1.0)
MARGEN = 50.0


def _texto(v, largo):
    """Un texto de la persona o de la interfaz: en una sola línea, sin controles, cortado a su largo."""
    if not isinstance(v, str):
        return ""
    limpio = "".join(c if c.isprintable() else " " for c in v)
    return " ".join(limpio.split())[:largo]


def _entero(v, minimo, maximo):
    """Un entero dentro de su rango, o None. Un bool no es un número, y 12.0 sí es 12."""
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or v != int(v):
        return None
    v = int(v)
    return v if minimo <= v <= maximo else None


def _medida(v, maximo=100_000):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or not (0 <= v <= maximo):
        return None
    return float(v)


def _plata(monto, moneda, ingles):
    """«$12.500» en español y «$12,500» en inglés. El mismo formato de TallaPresupuesto.plata."""
    return moneda + f"{monto:,}".replace(",", "," if ingles else ".")


def _numero(v, ingles):
    """Una medida para leer: sin decimales de sobra, y con coma en español."""
    t = f"{v:.1f}".rstrip("0").rstrip(".")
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


def _figura(f):
    """Un dibujo en números (TallaDibujo.figura), revisado. None si no se entiende. Devuelve (caja, caras, cuántos números)."""
    return hoja_pdf.leer_figura(f, MAX_CARAS, MAX_NUMEROS)


def _leer(d):
    """Lo que llegó de la interfaz, revisado. Devuelve (datos, None) o (None, por qué no)."""
    crudo = d.get("datos")
    if not isinstance(crudo, str) or len(crudo) > MAXIMO:
        return None, "No me llegó el presupuesto."
    try:
        x = json.loads(crudo)
    except ValueError:
        return None, "No me llegó el presupuesto."
    if not isinstance(x, dict):
        return None, "No me llegó el presupuesto."
    nombre = _texto(x.get("nombre"), 120)
    if not nombre:
        return None, "No me llegó el presupuesto."

    lineas = []
    for l in x.get("lineas") if isinstance(x.get("lineas"), list) else []:
        monto = _entero(l.get("monto") if isinstance(l, dict) else None, 1, TOPE)
        texto = _texto(l.get("texto") if isinstance(l, dict) else None, 160)
        if monto is None or not texto:
            return None, "Una línea del presupuesto no se entiende. No se guardó nada."
        lineas.append((texto, monto))
    if not lineas:
        return None, "Anota al menos un valor para sacar la cuenta."
    if len(lineas) > MAX_LINEAS:
        return None, "Una línea del presupuesto no se entiende. No se guardó nada."
    total = _entero(x.get("total"), 1, TOPE * MAX_LINEAS)
    if total is None or total != sum(m for _, m in lineas):
        return None, "Los montos no suman el total. No se guardó nada."

    hechos = []
    for h in (x.get("hechos") if isinstance(x.get("hechos"), list) else [])[:MAX_HECHOS]:
        if isinstance(h, list) and len(h) == 2:
            rotulo, valor = _texto(h[0], 40), _texto(h[1], 120)
            if rotulo and valor:
                hechos.append((rotulo, valor))
    piezas = []
    for p in (x.get("piezas") if isinstance(x.get("piezas"), list) else [])[:MAX_PIEZAS]:
        if not isinstance(p, dict):
            continue
        n, cuantas = _texto(p.get("nombre"), 60), _entero(p.get("cantidad"), 1, 999)
        medidas = [_medida(p.get(k)) for k in ("ancho", "alto", "grueso")]
        if n and cuantas and None not in medidas:
            piezas.append((n, cuantas, medidas))
    lleva = [t for t in (_texto(v, 200) for v in (x.get("lleva") if isinstance(x.get("lleva"), list) else [])[:MAX_LLEVA]) if t]
    figuras = []
    for f in (x.get("figuras") if isinstance(x.get("figuras"), list) else [])[:MAX_FIGURAS]:
        leida = _figura(f)
        if leida is None:
            return None, "El dibujo del proyecto no se entiende. No se guardó nada."
        figuras.append(leida)
    if sum(f[2] for f in figuras) > MAX_NUMEROS:
        return None, "El dibujo del proyecto es demasiado grande para el presupuesto."
    validez = _entero(x.get("validez"), 0, DIAS)
    return {
        "nombre": nombre, "lineas": lineas, "total": total, "detalle": x.get("detalle") is True,
        "cliente": _texto(x.get("cliente"), LARGOS["cliente"]), "taller": _texto(x.get("taller"), LARGOS["taller"]),
        "nota": _texto(x.get("nota"), LARGOS["nota"]), "moneda": _texto(x.get("moneda"), LARGOS["moneda"]) or "$",
        "validez": 0 if validez is None else validez, "hechos": hechos, "piezas": piezas, "lleva": lleva, "figuras": figuras,
    }, None


def _dibuja(h, figura, x, y, ancho, alto):
    """El dibujo del proyecto dentro de un recuadro, entero y centrado. Las caras van de atrás hacia adelante."""
    h.dibujo(figura, x, y, ancho, alto, TONOS)


def _cabeza(h, d, hoy, ingles):
    """Lo de arriba de cada hoja: de quién es y la fecha. Devuelve dónde sigue."""
    derecha = h.ancho - MARGEN
    h.texto(MARGEN, 62, d["taller"], 10, color=0.35)
    h.texto(derecha, 62, _fecha(hoy, ingles), 10, color=0.35, alinea="derecha")
    h.linea(MARGEN, 76, derecha, 76, 0.6, 0.8)
    return 76.0


def _pie(h, dice, n, de):
    y = h.alto - 36
    h.texto(MARGEN, y, dice["hecho"], 8, color=0.55)
    h.texto(h.ancho - MARGEN, y, f"{n} / {de}", 8, color=0.55, alinea="derecha")


def _hoja(d, hoy, ingles):
    """Arma el PDF. Devuelve sus bytes y cuántas hojas tiene."""
    dice = DICE["en" if ingles else "es"]
    h = hoja_pdf.Hoja(dice["doc"].format(nombre=d["nombre"]), d["taller"])
    derecha, fondo = h.ancho - MARGEN, h.alto - 62
    ancho = derecha - MARGEN

    # ── Hoja 1: qué es y cuánto vale ──
    h.pagina()
    y = _cabeza(h, d, hoy, ingles)
    h.texto(MARGEN, y + 30, dice["titulo"], 9, True, VERDE)
    y = h.parrafo(MARGEN, y + 62, ancho, d["nombre"], 24, True, salto=1.2, maximo=2)
    if d["cliente"]:
        h.texto(MARGEN, y - 6, dice["para"].format(cliente=d["cliente"]), 11, color=0.2)
        y += 16
    # Lo de abajo se mide primero: el dibujo se queda con el lugar que sobra.
    filas = (len(d["hechos"]) + 1) // 2
    nota = hoja_pdf.renglones(d["nota"], 9.5, ancho, maximo=5) if d["nota"] else []
    textos = [hoja_pdf.renglones(t, 10.5, ancho - 120, maximo=2) for t, _ in d["lineas"]] if d["detalle"] else []
    aire = 12 if textos else 4                      # entre los datos del proyecto y la cuenta
    abajo = filas * 32 + aire + sum(len(t) * 14 + 10 for t in textos) + 56 + len(nota) * 13.3 + (16 if d["validez"] else 0) + 26
    alto = max(120.0, min(290.0, fondo - y - abajo))
    if d["figuras"]:
        _dibuja(h, d["figuras"][0], MARGEN, y, ancho, alto)
        y += alto + 18
    else:
        y += 12
    for i, (rotulo, valor) in enumerate(d["hechos"]):
        x = MARGEN + (ancho / 2 + 10) * (i % 2)
        h.texto(x, y, rotulo.upper(), 7.5, color=0.5)
        h.texto(x, y + 14, hoja_pdf.renglones(valor, 10.5, ancho / 2 - 10, maximo=1)[0], 10.5, color=0.1)
        if i % 2 == 1 or i == len(d["hechos"]) - 1:
            y += 32
    y += aire
    for (_, monto), renglones in zip(d["lineas"], textos):
        h.linea(MARGEN, y - 12, derecha, y - 12, 0.4, 0.85)
        for k, r in enumerate(renglones):
            h.texto(MARGEN, y + k * 14, r, 10.5, color=0.15)
        h.texto(derecha, y, _plata(monto, d["moneda"], ingles), 10.5, color=0.15, alinea="derecha")
        y += len(renglones) * 14 + 10
    h.caja(MARGEN, y - 10, ancho, 42, relleno=0.95)
    h.texto(MARGEN + 14, y + 17, dice["total"], 12, True)
    h.texto(derecha - 14, y + 19, _plata(d["total"], d["moneda"], ingles), 20, True, VERDE, "derecha")
    y += 56
    for r in nota:
        h.texto(MARGEN, y, r, 9.5, color=0.3)
        y += 13.3
    if d["validez"]:
        hasta = _fecha(hoy + datetime.timedelta(days=d["validez"]), ingles)
        h.texto(MARGEN, y + 2, dice["vale1" if d["validez"] == 1 else "vale"].format(n=d["validez"], fecha=hasta), 9.5, color=0.3)

    # ── Hoja 2: cómo está hecho ──
    if d["piezas"] or len(d["figuras"]) > 1 or d["lleva"]:
        def otra():
            h.pagina()
            arriba = _cabeza(h, d, hoy, ingles)
            h.texto(MARGEN, arriba + 22, d["nombre"], 9, True, 0.35)
            return arriba + 40

        y = otra()
        h.texto(MARGEN, y + 16, dice["como"], 16, True)
        y += 34
        if len(d["figuras"]) > 1:
            alto = 300.0 if len(d["piezas"]) <= 10 else 220.0
            _dibuja(h, d["figuras"][1], MARGEN, y, ancho, alto)
            y += alto + 22
        if d["piezas"]:
            h.texto(MARGEN, y, dice["piezas"], 11, True)
            y += 20
            columnas = (MARGEN, MARGEN + ancho * 0.56, derecha)
            def rotulos(yy):
                h.texto(columnas[0], yy, dice["pieza"].upper(), 7.5, color=0.5)
                h.texto(columnas[1], yy, dice["cantidad"].upper(), 7.5, color=0.5, alinea="derecha")
                h.texto(columnas[2], yy, dice["medidas"].upper(), 7.5, color=0.5, alinea="derecha")
                h.linea(MARGEN, yy + 6, derecha, yy + 6, 0.4, 0.8)
                return yy + 22
            y = rotulos(y)
            for nombre, cuantas, (a, b, g) in d["piezas"]:
                if y > fondo - 10:
                    y = rotulos(otra() + 16)
                h.texto(columnas[0], y, hoja_pdf.renglones(nombre, 10.5, ancho * 0.45, maximo=1)[0], 10.5, color=0.1)
                h.texto(columnas[1], y, str(cuantas), 10.5, color=0.1, alinea="derecha")
                h.texto(columnas[2], y, f"{_numero(a, ingles)} × {_numero(b, ingles)} × {_numero(g, ingles)} mm", 10.5, color=0.1, alinea="derecha")
                y += 17
            y += 14
        if d["lleva"]:
            if y > fondo - 60:
                y = otra() + 16
            h.texto(MARGEN, y, dice["lleva"], 11, True)
            y += 18
            for t in d["lleva"]:
                renglones = hoja_pdf.renglones(t, 10, ancho - 14, maximo=3)
                if y + len(renglones) * 14 > fondo:
                    y = otra() + 16
                h.texto(MARGEN, y, "·", 10, True, 0.4)
                for r in renglones:
                    h.texto(MARGEN + 14, y, r, 10, color=0.15)
                    y += 14
                y += 3
        if y < fondo - 4:
            h.texto(MARGEN, min(fondo, y + 14), dice["pie"], 8.5, color=0.5)

    # El pie con el número de hoja va al final, cuando ya se sabe cuántas son.
    for n in range(1, h.paginas + 1):
        h.ir(n)
        _pie(h, dice, n, h.paginas)
    return h.bytes(time.strftime("%Y%m%d%H%M%S", time.gmtime())), h.paginas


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
    """Revisa el presupuesto que armó la interfaz y, si cuadra, lo deja en PDF en la carpeta del proyecto."""
    ident = d.get("id")
    if not isinstance(ident, str) or not codigo.ID.fullmatch(ident):
        return {"ok": False, "error": "No me llegó el presupuesto."}
    datos, error = _leer(d)
    if error:
        return {"ok": False, "error": error}
    ingles = nucleo.config().get("idioma_ui") == "en"
    crudo, paginas = _hoja(datos, _hoy(), ingles)
    carpeta = nucleo.carpeta_privada(codigo.carpeta_de(ident))
    # El presupuesto anterior no se pisa ni se queda al lado del nuevo: a la papelera de la app.
    viejos = [a for a in ARCHIVO.values() if os.path.isfile(os.path.join(carpeta, a))]
    if viejos:
        papelera = nucleo.carpeta_privada(os.path.join(nucleo.carpeta_datos(), "papelera", f"presupuesto-{ident}-{int(time.time() * 1000)}"))
        for a in viejos:
            shutil.move(os.path.join(carpeta, a), os.path.join(papelera, a))
    archivo = ARCHIVO["en" if ingles else "es"]
    _escribir(os.path.join(carpeta, archivo), crudo)
    return {"ok": True, "carpeta": carpeta, "archivo": archivo, "paginas": paginas}


if __name__ == "__main__":
    nucleo.script({"guardar": guardar}, __doc__)
