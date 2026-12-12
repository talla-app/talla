#!/usr/bin/env python3
"""El modelo para imprimir en 3D: los archivos STL y 3MF de un proyecto.

  modelo.py guardar <entrada.json> <salida.json>

La forma la arma la interfaz (ui/motor/modelo.js) con la misma malla que se ve en pantalla. Aquí llega como números, y
este archivo hace cuatro cosas:

  1. Revisa cada cuerpo con bin/modelo_revisa.py, que no conoce al que lo armó: que sea un sólido cerrado, con las caras
     hacia afuera y con medidas que sirvan. Si un solo cuerpo no pasa, no se guarda ningún archivo.
  2. Escribe cada cama como STL binario y como 3MF, los dos en milímetros.
  3. Lee de vuelta lo que escribió y lo compara con el modelo: mismos triángulos, misma caja, mismo volumen. El STL además
     tiene que cerrar leído como lo lee cualquier programa, que une los puntos iguales (ver `separar`).
  4. Deja los archivos en la carpeta del proyecto, junto al código: ~/Talla/<proyecto>/, con un LEEME.

Lo de una exportación anterior de la misma manera (armado o piezas) no se pisa: pasa a la papelera de la app.

Talla no escribe el código de la impresora: eso lo hace el programa de impresión de la persona, que conoce su máquina.
Nadie ha impreso todavía un modelo de Talla, y el LEEME lo dice.
"""
import io
import json
import math
import os
import re
import shutil
import struct
import tempfile
import time
import zipfile

import codigo
import modelo_revisa
import nucleo

#: Lo que puede pesar el modelo que manda la interfaz. El mismo tope de app.json y de ui/motor/modelo.js (M.MAX_TEXTO).
MAXIMO = 4_000_000
LEEME = {"es": "LEEME-3D.txt", "en": "README-3D.txt"}
#: Cómo se llama cada archivo: <proyecto>-<armado|piezas>-1a<escala>[-cama<n>].<stl|3mf>
ARCHIVO = r"-(armado|piezas)-1a([0-9]{1,2})(?:-cama([0-9]{1,2}))?\.(stl|3mf)"
ENCABEZADO = b"Talla - modelo en milimetros"
#: Cuánto se corre cada cuerpo de un STL cuando hace falta separarlos, en mm: una milésima por paso.
PASO = 0.001
#: Las maneras de separarlos que se prueban, en orden: si con la primera dos puntos caen justo en el mismo lugar, va la otra.
SALTOS = (1, 2, 3)

_TIPOS = ('<?xml version="1.0" encoding="UTF-8"?>\n'
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
          '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>'
          '</Types>\n')
_RELS = ('<?xml version="1.0" encoding="UTF-8"?>\n'
         '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
         '<Relationship Target="/3D/3dmodel.model" Id="rel0" '
         'Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>'
         '</Relationships>\n')


def _num(n):
    """Una medida como texto: hasta cuatro decimales, sin ceros de más y sin «-0»."""
    t = f"{n:.{modelo_revisa.DECIMALES}f}".rstrip("0").rstrip(".")
    return "0" if t in ("-0", "") else t


def stl(cuerpos):
    """Los cuerpos de una cama como un STL binario, en milímetros."""
    partes = [ENCABEZADO.ljust(80, b" "), struct.pack("<I", sum(len(x["c"]) // 3 for x in cuerpos))]
    for x in cuerpos:
        v, c = x["v"], x["c"]
        for i in range(0, len(c), 3):
            a, b, d = (v[k * 3:k * 3 + 3] for k in (c[i], c[i + 1], c[i + 2]))
            u = (b[0] - a[0], b[1] - a[1], b[2] - a[2])
            w = (d[0] - a[0], d[1] - a[1], d[2] - a[2])
            n = (u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0])
            largo = math.sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2)
            n = tuple(q / largo for q in n) if largo > 0 else (0.0, 0.0, 0.0)
            partes.append(struct.pack("<12fH", *n, *a, *b, *d, 0))
    return b"".join(partes)


def separar(cuerpos, salto=1):
    """Los mismos cuerpos, cada uno corrido unas milésimas de milímetro, para que en un STL no compartan ningún punto.

    Un STL armado tiene piezas que se tocan, y el programa que lo abre cose los puntos iguales de piezas distintas. Con cada
    cuerpo corrido una cantidad propia en cada eje (a lo más 0,04 mm, mucho menos de lo que imprime una boquilla), ningún
    punto de un cuerpo coincide con el de otro y cada pieza sigue siendo un sólido aparte. El 3MF no lo necesita: ahí cada
    cuerpo es un objeto. `salto` cambia cuánto se corre cada uno, por si dos puntos caen justo en el mismo lugar.
    """
    corridos = []
    for k, x in enumerate(cuerpos):
        d = ((k * salto % 31) * PASO, (k * salto % 37) * PASO, (k * salto % 41) * PASO)
        corridos.append({"nombre": x["nombre"], "c": x["c"], "v": [n + d[i % 3] for i, n in enumerate(x["v"])]})
    return corridos


def tresmf(cuerpos, titulo, conjunto=False):
    """Los cuerpos de una cama como un 3MF, en milímetros: un objeto por cuerpo.

    Con `conjunto` (el proyecto armado) va además un objeto hecho de todos los demás, y ese es el único que se pone en la
    cama: el programa de impresión lo abre como una sola cosa con sus partes. Sin él (las piezas sueltas) cada objeto se pone
    por su cuenta, y la persona puede moverlos uno por uno.
    """
    m = ['<?xml version="1.0" encoding="UTF-8"?>\n',
         f'<model unit="millimeter" xml:lang="es" xmlns="{modelo_revisa.NUCLEO}">\n',
         f' <metadata name="Title">{titulo}</metadata>\n <metadata name="Application">Talla</metadata>\n <resources>\n']
    for k, x in enumerate(cuerpos, 1):
        v, c = x["v"], x["c"]
        m.append(f'  <object id="{k}" type="model" name="{x["nombre"]}">\n   <mesh>\n    <vertices>\n')
        m.extend(f'     <vertex x="{_num(v[i])}" y="{_num(v[i + 1])}" z="{_num(v[i + 2])}"/>\n' for i in range(0, len(v), 3))
        m.append("    </vertices>\n    <triangles>\n")
        m.extend(f'     <triangle v1="{c[i]}" v2="{c[i + 1]}" v3="{c[i + 2]}"/>\n' for i in range(0, len(c), 3))
        m.append("    </triangles>\n   </mesh>\n  </object>\n")
    todos = range(1, len(cuerpos) + 1)
    if conjunto:
        m.append(f'  <object id="{len(cuerpos) + 1}" type="model" name="{titulo}">\n   <components>\n')
        m.extend(f'    <component objectid="{k}"/>\n' for k in todos)
        m.append("   </components>\n  </object>\n")
        todos = [len(cuerpos) + 1]
    m.append(" </resources>\n <build>\n")
    m.extend(f'  <item objectid="{k}"/>\n' for k in todos)
    m.append(" </build>\n</model>\n")
    crudo = io.BytesIO()
    with zipfile.ZipFile(crudo, "w", zipfile.ZIP_DEFLATED) as z:
        # La fecha fija hace que el mismo modelo dé siempre el mismo archivo, byte por byte.
        for nombre, texto in (("[Content_Types].xml", _TIPOS), ("_rels/.rels", _RELS), ("3D/3dmodel.model", "".join(m))):
            info = zipfile.ZipInfo(nombre, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, texto.encode("utf-8"))
    return crudo.getvalue()


def _leer(d):
    """El modelo que llegó de la interfaz, revisado. Devuelve (modelo, None, []) o (None, por qué no, problemas)."""
    nada = "No me llegó el modelo."
    crudo = d.get("modelo")
    if not isinstance(crudo, str) or len(crudo) > MAXIMO:
        return None, nada, []
    try:
        x = json.loads(crudo)
    except ValueError:
        return None, nada, []
    if not isinstance(x, dict) or set(x) != {"que", "escala", "camas"}:
        return None, nada, []
    que, escala, camas = x["que"], x["escala"], x["camas"]
    if que not in modelo_revisa.MODOS or type(escala) is not int or escala not in modelo_revisa.ESCALAS:
        return None, nada, []
    if not isinstance(camas, list) or not (1 <= len(camas) <= modelo_revisa.MAX_CAMAS) or (que == "armado" and len(camas) != 1):
        return None, nada, []
    limpias, problemas, vistos, triangulos = [], [], set(), 0
    for cama in camas:
        if not isinstance(cama, dict) or set(cama) != {"cuerpos"} or not isinstance(cama["cuerpos"], list) \
                or not (1 <= len(cama["cuerpos"]) <= modelo_revisa.MAX_CUERPOS):
            return None, nada, []
        cuerpos = []
        for c in cama["cuerpos"]:
            limpio, malos = modelo_revisa.cuerpo(c)
            problemas.extend(malos)
            if not limpio:
                continue
            if limpio["nombre"] in vistos:
                problemas.append({"frase": "«{pieza}» viene dos veces", "valores": {"pieza": limpio["nombre"]}})
                continue
            vistos.add(limpio["nombre"])
            triangulos += len(limpio["c"]) // 3
            cuerpos.append(limpio)
        limpias.append(cuerpos)
    if problemas:
        return None, "El modelo no pasó la revisión. No se guardó nada.", problemas[:20]
    if triangulos > modelo_revisa.MAX_TRIANGULOS:
        return None, "El modelo de este proyecto es demasiado grande para guardarlo.", []
    return {"que": que, "escala": escala, "camas": limpias, "triangulos": triangulos}, None, []


def nombres(ident, que, escala, camas):
    """Cómo se llama el archivo de cada cama, sin la extensión."""
    base = f"{ident}-{que}-1a{escala}"
    return [base] if camas == 1 else [f"{base}-cama{k}" for k in range(1, camas + 1)]


def _medidas(mide, ingles):
    """«172 x 60 x 90 mm»: sin decimales de sobra, y con coma en español."""
    def numero(v):
        t = f"{v:.1f}".rstrip("0").rstrip(".")
        return t if ingles else t.replace(".", ",")
    return " x ".join(numero(m) for m in mide) + " mm"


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


def _leeme(ident, modelo, escritos, otros, ingles):
    """El LEEME del modelo: qué es cada archivo y cómo se usa."""
    que, escala = modelo["que"], modelo["escala"]
    es = not ingles
    que_es = {
        "armado": ("el proyecto armado" if es else "the assembled project"),
        "piezas": ("las piezas sueltas, acostadas en la cama" if es else "the loose parts, lying flat on the bed"),
    }
    tamano = lambda n: (("a tamaño real" if es else "at full size") if n == 1 else (f"a escala 1:{n}" if es else f"at 1:{n} scale"))
    titulo = f"{ident} - " + ("modelo para imprimir en 3D" if es else "model for 3D printing")
    l = [titulo, "=" * len(titulo), "", "Qué hay en esta carpeta" if es else "What is in this folder", ""]
    for a in escritos:
        l.append(f"  {a['nombre']}.stl / .3mf")
        cama = (f"cama {a['cama']} de {len(escritos)}: " if es else f"bed {a['cama']} of {len(escritos)}: ") if len(escritos) > 1 else ""
        l.append(f"      {cama}{que_es[que]}, {tamano(escala)}. " + ("Mide " if es else "It measures ") + _medidas(a["mide"], ingles) + ".")
    pares = {}
    for nombre, dato in otros.items():
        pares.setdefault(nombre.rsplit(".", 1)[0], (dato, []))[1].append("." + nombre.rsplit(".", 1)[1])
    for base, ((q, n), como) in sorted(pares.items()):
        l.append(f"  {base}{' / '.join(sorted(como, reverse=True))}")
        l.append(f"      {que_es[q]}, {tamano(n)}. " + ("Es de una exportación anterior." if es else "It is from an earlier export."))
    l += ["", "Cómo se usa" if es else "How to use it", ""]
    if es:
        l += ["  1. Abre un archivo en tu programa de impresión (Cura, PrusaSlicer, Bambu Studio u otro). El STL y el 3MF",
              "     llevan la misma forma: usa el que tu programa abra mejor.",
              "  2. Las medidas están en milímetros. Si tu programa pregunta la unidad del STL, elige milímetros.",
              "  3. Mira la vista previa por capas antes de imprimir."]
        if que == "armado":
            l += ["  4. El modelo va armado, de una pieza. Tu programa de impresión pone los soportes donde hagan falta."]
        else:
            l += ["  4. Cada pieza va acostada sobre la cama y no necesita soportes. Si hay más de una cama, imprime un",
                  "     archivo por vez.",
                  "  5. Las piezas impresas calzan justas. Si un encaje no entra, líjalo un poco."]
        l += ["", "Lo que tienes que saber", "",
              "  - Talla entrega la forma. El código de tu impresora lo escribe tu programa de impresión, que conoce tu",
              "    máquina y tu filamento.",
              "  - El modelo lleva la forma de cada pieza, sus huecos y sus calados. Las cajeras y los grabados que no",
              "    atraviesan la pieza no van.",
              "  - Nadie ha impreso todavía un modelo de Talla. Revisa la vista previa de tu programa antes de imprimir."]
    else:
        l += ["  1. Open a file in your slicer (Cura, PrusaSlicer, Bambu Studio or another). The STL and the 3MF hold the",
              "     same shape: use the one your slicer opens best.",
              "  2. Sizes are in millimetres. If your slicer asks for the unit of the STL, choose millimetres.",
              "  3. Look at the layer preview before you print."]
        if que == "armado":
            l += ["  4. The model is assembled, in one piece. Your slicer adds supports where they are needed."]
        else:
            l += ["  4. Each part lies flat on the bed and needs no supports. If there is more than one bed, print one file",
                  "     at a time.",
                  "  5. Printed parts fit tightly. If a joint does not go in, sand it a little."]
        l += ["", "What you need to know", "",
              "  - Talla gives you the shape. Your slicer writes the code for your printer: it knows your machine and",
              "    your filament.",
              "  - The model holds the shape of each part, its holes and its cut-outs. Pockets and engravings that do not",
              "    go through the part are not included.",
              "  - Nobody has printed a Talla model yet. Check your slicer's preview before you print."]
    return "\n".join(l) + "\n"


def guardar(d):
    """Revisa el modelo que armó la interfaz y, si todos sus cuerpos pasan, lo deja en STL y en 3MF en la carpeta del proyecto."""
    ident = d.get("id")
    if not isinstance(ident, str) or not codigo.ID.fullmatch(ident):
        return {"ok": False, "error": "No me llegó el modelo."}
    modelo, error, problemas = _leer(d)
    if error:
        return {"ok": False, "error": error, **({"problemas": problemas} if problemas else {})}
    que, escala = modelo["que"], modelo["escala"]

    # Primero todo en memoria, y leído de vuelta: si un archivo no es el modelo, no se toca la carpeta.
    escritos = []
    for k, (nombre, cuerpos) in enumerate(zip(nombres(ident, que, escala, len(modelo["camas"])), modelo["camas"]), 1):
        esperado = modelo_revisa.de_cuerpos(cuerpos)
        en_3mf = tresmf(cuerpos, nombre, conjunto=que == "armado")
        try:
            # El STL, primero tal cual. Si al leerlo quedan cuerpos cosidos entre sí, se escribe de nuevo con los cuerpos
            # separados, y se vuelve a leer.
            del_stl, en_stl = cuerpos, stl(cuerpos)
            de_stl = modelo_revisa.leer_stl(en_stl)
            for salto in SALTOS:
                if not modelo_revisa.cosidos(de_stl):
                    break
                del_stl = separar(cuerpos, salto)
                en_stl = stl(del_stl)
                de_stl = modelo_revisa.leer_stl(en_stl)
            de_3mf = modelo_revisa.leer_3mf(en_3mf)
            bien = (not modelo_revisa.cosidos(de_stl)
                    and modelo_revisa.igual(modelo_revisa.de_cuerpos(del_stl), de_stl)
                    and modelo_revisa.igual(esperado, [t for _, ts in de_3mf for t in ts])
                    and [n for n, _ in de_3mf] == [x["nombre"] for x in cuerpos])
        except (ValueError, TypeError, KeyError, IndexError, struct.error):
            bien = False
        if not bien:
            return {"ok": False, "error": "Lo que quedó escrito no es el modelo. No se guardó nada."}
        minimo, maximo = modelo_revisa.caja([n for x in cuerpos for n in x["v"]])
        escritos.append({"nombre": nombre, "cama": k, "stl": en_stl, "3mf": en_3mf, "cuerpos": len(cuerpos),
                         "triangulos": len(esperado), "mide": [round(maximo[e] - minimo[e], 4) for e in range(3)]})

    carpeta = nucleo.carpeta_privada(codigo.carpeta_de(ident))
    ingles = nucleo.config().get("idioma_ui") == "en"
    leeme = LEEME["en" if ingles else "es"]
    patron = re.compile(re.escape(ident) + ARCHIVO)
    viejos, otros = [], {}
    for a in sorted(os.listdir(carpeta)):
        m = patron.fullmatch(a)
        if m and m.group(1) == que:
            viejos.append(a)
        elif m:
            otros[a] = (m.group(1), int(m.group(2)))
        elif a in LEEME.values() and a != leeme:
            # La guía en el otro idioma ya no dice lo que hay. La de este idioma se escribe encima: es de Talla, no de la persona.
            viejos.append(a)
    if viejos:
        # Lo de una exportación anterior no se queda al lado de lo nuevo: a la papelera de la app, todo junto.
        papelera = nucleo.carpeta_privada(os.path.join(nucleo.carpeta_datos(), "papelera", f"modelo-{ident}-{int(time.time() * 1000)}"))
        for a in viejos:
            shutil.move(os.path.join(carpeta, a), os.path.join(papelera, a))
    for a in escritos:
        _escribir(os.path.join(carpeta, a["nombre"] + ".stl"), a.pop("stl"))
        _escribir(os.path.join(carpeta, a["nombre"] + ".3mf"), a.pop("3mf"))
    nucleo.escribir_atomico(os.path.join(carpeta, leeme), _leeme(ident, modelo, escritos, otros, ingles), nucleo.DOCUMENTO)
    return {"ok": True, "carpeta": carpeta, "leeme": leeme, "que": que, "escala": escala, "archivos": escritos}


if __name__ == "__main__":
    nucleo.script({"guardar": guardar}, __doc__)
