#!/usr/bin/env python3
"""Escribe ui/app/limites.js: los topes y las listas que la interfaz comparte con bin/ y con app.json.

La fuente es Python (y app.json, para lo que el host deja pasar). Antes, cada número estaba escrito a mano en la
interfaz y una prueba espejo comparaba los dos lados. Ahora la interfaz importa lo que sale de aquí, y la batería
revisa que el archivo esté al día.

    python3 herramientas/limites.py            deja ui/app/limites.js al día
    python3 herramientas/limites.py --revisar  falla si no lo está (lo corre pruebas/correr.sh)

Un tope nuevo que comparten los dos lados: decláralo en su módulo de bin/, súmalo a `limites()` y corre este script.
Lo que escribe uno y revisa otro (el código G, los DXF, el modelo 3D) NO va aquí: el revisor tiene su copia a propósito.
"""
import json
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "bin"))

import comunidad  # noqa: E402
import foto_formato  # noqa: E402
import proyecto_formato  # noqa: E402
import receta  # noqa: E402
import receta_charla  # noqa: E402
import receta_formato  # noqa: E402

SALIDA = os.path.join(RAIZ, "ui", "app", "limites.js")


class Patron(str):
    """Un patrón que en la interfaz es una expresión regular entera (de principio a fin)."""


def limites():
    """[(nombre en la interfaz, valor, de dónde sale)], en el orden en que se escriben."""
    with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
        acciones = json.load(f)["acciones"]
    habla = acciones["recetaConversar"]["datos"]
    return [
        ("CHARLA", {"texto": receta_charla.MAX_TEXTO, "turnos": receta_charla.MAX_TURNOS, "largo": receta_charla.MAX_CHARLA,
                    "receta": habla["receta"]["max"], "piezas": receta_charla.MAX_ELEGIDAS, "tengo": habla["tengo"]["max"]},
         "Conversar con la IA: lo que la interfaz recorta antes de mandar (bin/receta_charla.py, y recetaConversar en app.json)."),
        ("PREGUNTAS", {"cuantas": receta_charla.MAX_PREGUNTAS, "largo": receta_charla.LARGO_PREGUNTA,
                       "opciones": receta_charla.MAX_OPCIONES, "opcion": receta_charla.LARGO_OPCION, "pedido": receta.MAX_PEDIDO,
                       # Lo que se escribe en cada pregunta es solo de la interfaz: el pedido entero se corta en «pedido».
                       "respuesta": min(300, receta.MAX_PEDIDO)},
         "Las preguntas de la IA antes de diseñar (bin/receta_charla.py y MAX_PEDIDO de bin/receta.py)."),
        ("VISTAZO", {"cambios": receta_charla.MAX_VISTOS, "veo": receta_charla.LARGO_VEO, "dice": receta_charla.LARGO_CAMBIO,
                     "porque": receta_charla.LARGO_PORQUE, "fotos": receta.FOTOS_AL_MIRAR, "largo": receta_charla.MAX_VISTAZO},
         "La mirada al dibujo: los topes de lo que responde la IA y cuántas fotos de referencia van con la hoja."),
        ("FOTO_ETAPAS", list(receta.ETAPAS_CON_FOTO), "Las etapas que miran las fotos de referencia (ETAPAS_CON_FOTO de bin/receta.py)."),
        ("FOTOS_MAX", receta.MAX_FOTOS, "Cuántas fotos de referencia van, a lo más (MAX_FOTOS de bin/receta.py)."),
        ("MATERIALES_MAX", receta_formato.MAX_MATERIALES, "Cuántos materiales de más lleva un proyecto, aparte del principal (MAX_MATERIALES de bin/receta_formato.py)."),
        ("PARA_MATERIAL", receta.LARGO_PARA, "Lo más que se escribe de para qué es cada material (LARGO_PARA de bin/receta.py)."),
        ("FOTO_GRANDE", dict(foto_formato.FOTO), "La foto de un proyecto que se publica: lado en puntos y peso en bytes (bin/foto_formato.py)."),
        ("FOTO_CHICA", dict(foto_formato.MINIATURA), "Y su foto chica."),
        ("FOTO_LADO_MIN", foto_formato.LADO_MINIMO, "Una foto más chica que esto, de lado, no sirve."),
        ("ID_OBRA", Patron(foto_formato.ID), "El id de un proyecto (bin/foto_formato.py)."),
        ("AUTOR", Patron(proyecto_formato.AUTOR), "La cuenta de GitHub de quien publicó (bin/proyecto_formato.py)."),
        ("BASE64", Patron(acciones["proyectoPublicar"]["datos"]["foto"]["patron"]), "Una foto como texto: lo que deja pasar el host (proyectoPublicar en app.json)."),
        ("FOTOS_POR_VEZ", comunidad.MAX_IDS, "Cuántas fotos de la galería se piden de una vez (MAX_IDS de bin/comunidad.py; MAX_FOTOS en comunidad.rs)."),
        ("REPLICA", {"de": receta_formato.REPLICA_DE, "medidas": list(receta_formato.REPLICA_MEDIDAS), "rango": list(receta_formato.REPLICA_RANGO)},
         "Una réplica: el largo de lo que se copia, las medidas que se anotan y entre cuánto y cuánto, en mm (bin/receta_formato.py)."),
        ("BASADO_EN", proyecto_formato.BASADO_EN, "El aviso de una réplica publicada: el mismo de la app y del catálogo (bin/proyecto_formato.py)."),
        ("REGLA_REPUESTO", receta_formato.REGLA_REPUESTO, "La regla de los repuestos, letra por letra la del pedido a la IA (bin/receta_formato.py)."),
        ("PARA", dict(receta_formato.PARA), "Un repuesto, para qué es: el largo de cada dato."),
        ("AJUSTE", dict(receta_formato.AJUSTES), "Cómo calza un repuesto: la holgura que sugiere cada ajuste, en mm."),
        ("HOLGURA", list(receta_formato.HOLGURA), "Y entre cuánto y cuánto va la holgura, en mm."),
    ]


def js(v):
    """Un valor de Python como se escribe en JavaScript."""
    if isinstance(v, Patron):
        return "new RegExp(%s)" % json.dumps("^%s$" % v, ensure_ascii=False)
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, float) and v == int(v):
        return str(int(v))
    if isinstance(v, (int, float)):
        return repr(v)
    if isinstance(v, str):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, (list, tuple)):
        return "[" + ", ".join(js(x) for x in v) + "]"
    if isinstance(v, dict):
        for k in v:
            if not re.fullmatch(r"[A-Za-z_$][\w$]*", k):
                raise ValueError(f"clave que no es un nombre: {k!r}")
        return "{ " + ", ".join(f"{k}: {js(x)}" for k, x in v.items()) + " }"
    raise ValueError(f"no sé escribir {v!r}")


def texto():
    fuera = [
        "// Talla, la interfaz: los topes y las listas que la interfaz comparte con bin/ y con app.json.",
        "// Este archivo lo escribe herramientas/limites.py desde las constantes de Python y de app.json, que son la fuente.",
        "// No se edita a mano: cambia el número en su fuente y corre `python3 herramientas/limites.py`. La batería revisa que esté al día.",
        "",
    ]
    for nombre, valor, de_donde in limites():
        fuera += [f"//: {de_donde}", f"export const {nombre} = {js(valor)};"]
    return "\n".join(fuera) + "\n"


def main():
    nuevo = texto()
    if "--revisar" in sys.argv[1:]:
        try:
            with open(SALIDA, encoding="utf-8") as f:
                hay = f.read()
        except OSError:
            hay = ""
        if hay != nuevo:
            print("✗ ui/app/limites.js no está al día con bin/ y app.json: corre «python3 herramientas/limites.py».", file=sys.stderr)
            return 1
        print("✓ Los topes de la interfaz están al día con bin/ y app.json")
        return 0
    with open(SALIDA, "w", encoding="utf-8") as f:
        f.write(nuevo)
    print(f"ui/app/limites.js: {len(limites())} nombres")
    return 0


if __name__ == "__main__":
    sys.exit(main())
