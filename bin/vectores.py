#!/usr/bin/env python3
"""vectores — guarda las piezas de un proyecto en DXF y en SVG, después de revisarlas. Solo biblioteca estándar.

  vectores.py guardar <entrada.json {"receta": "{…}", "archivos": "[{nombre, texto}, …]"}> <salida.json>

Los archivos los escribe la interfaz (ui/motor/vectores.js), un DXF y un SVG por paño, con las piezas acomodadas igual que
en el código de Talla. Aquí no se escribe ni se corrige nada: se leen los textos como llegaron, se revisan con
bin/vectores_revisa.py contra la receta, la superficie de corte medida y la franja libre, y solo si TODOS pasan se
guardan, juntos, en la carpeta del proyecto:

  ~/Talla/<proyecto>/   <proyecto>-p1.dxf, <proyecto>-p1.svg, … y un LEEME-DXF.txt con las capas y lo que falta hacer

Lo que había de una exportación anterior en DXF o SVG pasa a la papelera de la app antes de escribir.

Estos archivos van a otro programa, que escribe su propio código G. Ese código no lo revisa Talla, y el LEEME lo dice.
"""
import json
import os
import re
import shutil
import time

import codigo
import nucleo
import receta_formato
import vectores_revisa

#: El nombre de un archivo: el del proyecto, el paño y la extensión.
# Con varios materiales, después del paño va su material y su grueso («lampara-p2-acrilico-5.dxf»; 5,5 mm se escribe «5-5»).
_MATERIAL = r"(?:-(" + "|".join(re.escape(m) for m in receta_formato.MATERIALES) + r")-([0-9]{1,3}(?:-[0-9]{1,2})?))?"
NOMBRE = re.compile(r"([a-z0-9][a-z0-9-]{0,79})-p([0-9]{1,3})" + _MATERIAL + r"\.(dxf|svg)")
# Lo que sigue a «<proyecto>-p»: así el id del proyecto, que también lleva guiones, no se confunde con el material.
RESTO = re.compile(r"([0-9]{1,3})" + _MATERIAL + r"\.(dxf|svg)")
EXTENSIONES = (".dxf", ".svg")
#: La guía, en español y en inglés. Los mismos nombres de escritorio/src/taller.rs (GUIAS_VECTORES).
LEEME = {"es": "LEEME-DXF.txt", "en": "README-DXF.txt"}
MAX_PANOS = 60
MAXIMO = 4_500_000

#: Lo que es cada tipo de capa, para la persona. Sin tildes: es texto para cualquier PC.
QUE_ES = {
    "es": {"fuera": "el contorno de cada pieza. Cortalo por FUERA de la linea, atravesando el material.",
           "dentro": "los huecos y los calados. Cortalos por DENTRO de la linea, atravesando el material.",
           "ranura": "ranuras que no atraviesan: la linea es por donde pasa el CENTRO de la fresa. El nombre dice la "
                     "profundidad y el ancho.",
           "taladro": "agujeros: cada circulo es del tamano de la broca. El nombre dice la profundidad.",
           "avellanado": "el cono de un tornillo: el circulo es lo que deja la punta en V arriba. El nombre dice la profundidad.",
           "grabado": "adornos grabados: la punta en V sigue la linea. El nombre dice la profundidad."},
    "en": {"fuera": "the outline of each part. Cut OUTSIDE the line, through the material.",
           "dentro": "holes and cut-outs. Cut INSIDE the line, through the material.",
           "ranura": "grooves that do not go through: the line is where the CENTRE of the bit travels. The name gives the "
                     "depth and the width.",
           "taladro": "holes: each circle is the size of the drill. The name gives the depth.",
           "avellanado": "a screw countersink: the circle is what the V bit leaves at the top. The name gives the depth.",
           "grabado": "engraved decorations: the V bit follows the line. The name gives the depth."},
}


def _leeme(receta, datos, nombres, idioma, margen):
    """Lo que hay que saber para usar los archivos en otro programa. Texto simple, para leerlo en cualquier PC."""
    m = receta["material"]
    ms = receta_formato.materiales(receta)
    capas = {}
    for d in datos:
        for c, n in d["capas"].items():
            capas[c] = capas.get(c, 0) + n
    tipo_de = {c: vectores_revisa.capa_de(c)[1] for c in capas}
    separa = min((d["separacion"] for d in datos if d["separacion"] is not None), default=None)
    borde = min(d["borde"] for d in datos)
    en = idioma == "en"
    ls = [f"TALLA - {receta['id']}", ""]
    if en:
        ls += [f"Material: {m['tipo']}, {m['grueso']} mm thick." if len(ms) == 1 else
               "Materials: " + ", ".join(f"{x['tipo']} {x['grueso']:g} mm" for x in ms) + ". Each panel's file name says its sheet.", "",
               "THESE FILES ARE FOR ANOTHER PROGRAM. That program writes its own G-code, and Talla does NOT check it:",
               "the G-code reviewer in Talla only sees the code Talla writes. Look at your program's preview and run",
               "the first cut in the air.", "",
               "ONE DXF AND ONE SVG PER PANEL. The two files have the same shapes:", ""]
        for d, (dxf, svg) in zip(datos, nombres):
            ls.append(f"  {dxf}   {svg}")
            ls.append(f"      {d['ancho']:g} x {d['largo']:g} mm" + (f" of {d['material']} {d['grueso']:g} mm" if "material" in d else "")
                      + f"   {d['piezas']} part" + ("s" if d["piezas"] != 1 else ""))
        ls += ["", "UNITS AND ZERO", "",
               "  - Everything is in millimetres. A DXF R12 file does not store its unit: if your program asks, pick",
               "    millimetres. The SVG says it in its width and height.",
               "  - Import without moving or scaling. X0 Y0 is the FRONT LEFT corner of the panel, as in Talla's code.",
               "  - Check one size after you import: the panel measures what the list above says.", "",
               "THE LAYERS", ""]
        for c in sorted(capas, key=lambda c: (list(vectores_revisa.FORMA).index(tipo_de[c]), c)):
            ls.append(f"  {c} ({capas[c]}): {QUE_ES['en'][tipo_de[c]]}")
        ls += ["", "WHAT TALLA DOES NOT DO HERE", "",
               "  - There are no tabs. Add at least 2 to each part, or the parts come loose at the end of the cut.",
               "  - Through cuts must go a little into the spoil board. Talla's code goes 0.3 mm.",
               "  - Your program picks the bit. " + (
                   f"Parts are at least {separa:g} mm apart, " if separa is not None else "") +
               f"and at least {borde:g} mm from the edge of the panel:",
               "    the bit that cuts the outline must fit there.",
               f"  - Clamps go on the {margen} mm strip along each edge. Your program must keep the bit out of it.",
               "  - The bit Talla would use, its speed and its feed are on the Cut tab. They come from tables, not",
               "    from your machine."]
    else:
        ls += [f"Material: {m['tipo']} de {m['grueso']} mm." if len(ms) == 1 else
               "Materiales: " + ", ".join(f"{x['tipo']} de {x['grueso']:g} mm" for x in ms) + ". El nombre de cada pano dice de que plancha es.", "",
               "ESTOS ARCHIVOS SON PARA OTRO PROGRAMA. Ese programa escribe su propio codigo G, y Talla NO lo revisa:",
               "el revisor de Talla solo ve el codigo que escribe Talla. Mira la vista previa de tu programa y corre",
               "el primer corte en el aire.", "",
               "UN DXF Y UN SVG POR PANO. Los dos archivos traen las mismas formas:", ""]
        for d, (dxf, svg) in zip(datos, nombres):
            ls.append(f"  {dxf}   {svg}")
            ls.append(f"      {d['ancho']:g} x {d['largo']:g} mm" + (f" de {d['material']} de {d['grueso']:g} mm" if "material" in d else "")
                      + f"   {d['piezas']} pieza" + ("s" if d["piezas"] != 1 else ""))
        ls += ["", "UNIDAD Y CERO", "",
               "  - Todo esta en milimetros. Un DXF R12 no guarda su unidad: si tu programa pregunta, elige",
               "    milimetros. El SVG lo dice en su ancho y su alto.",
               "  - Importalos sin mover ni escalar. X0 Y0 es la esquina de ADELANTE A LA IZQUIERDA del pano, igual",
               "    que en el codigo de Talla.",
               "  - Revisa una medida al importar: el pano mide lo que dice la lista de arriba.", "",
               "LAS CAPAS", ""]
        for c in sorted(capas, key=lambda c: (list(vectores_revisa.FORMA).index(tipo_de[c]), c)):
            ls.append(f"  {c} ({capas[c]}): {QUE_ES['es'][tipo_de[c]]}")
        ls += ["", "LO QUE TALLA NO HACE AQUI", "",
               "  - No hay puentes. Ponle al menos 2 a cada pieza, o las piezas se sueltan al final del corte.",
               "  - Los cortes que atraviesan tienen que bajar un poco en la tabla de sacrificio. El codigo de Talla baja 0,3 mm.",
               "  - La fresa la elige tu programa. " + (
                   f"Entre pieza y pieza quedan al menos {separa:g} mm, ".replace(".", ",") if separa is not None else "") +
               f"y hasta la orilla del pano al menos {borde:g} mm:".replace(".", ","),
               "    la fresa que corta el contorno tiene que caber ahi.",
               f"  - Las prensas van en la franja de {margen} mm de cada orilla. Tu programa no puede meter la fresa ahi.",
               "  - La fresa que usaria Talla, sus vueltas y su avance estan en la pestana Corte. Salen de tablas, no",
               "    de tu maquina."]
    return "\r\n".join(ls) + "\r\n"


def guardar(d):
    """Revisa los archivos de todos los paños de un proyecto y, si todos pasan, los guarda juntos."""
    r = d.get("receta")
    if not isinstance(r, str) or len(r) > 2 * 1024 * 1024:
        return {"ok": False, "error": "No me llegó el proyecto."}
    try:
        r = json.loads(r)
    except ValueError:
        return {"ok": False, "error": "No me llegó el proyecto."}
    if not isinstance(r, dict) or receta_formato.validar(r):
        return {"ok": False, "error": "Ese proyecto no pasa la revisión del formato."}
    xs = d.get("archivos")
    if not isinstance(xs, str) or len(xs) > MAXIMO:
        return {"ok": False, "error": "Los archivos de este proyecto son demasiado grandes para guardarlos de una vez."}
    try:
        xs = json.loads(xs)
    except ValueError:
        return {"ok": False, "error": "No me llegaron los archivos."}
    if not isinstance(xs, list) or not (2 <= len(xs) <= 2 * MAX_PANOS):
        return {"ok": False, "error": "No me llegaron los archivos."}
    superficie, margen = codigo._superficie(), codigo._margen()
    if not superficie:
        return {"ok": False, "falta": "superficie",
                "error": "Falta la superficie de corte de tu máquina. Mídela y anótala en Ajustes antes de guardar los archivos."}
    ident = r["id"]
    ms = receta_formato.materiales(r)
    varios = len(ms) > 1
    textos, sufijo = {}, {}
    for x in xs:
        nombre = x.get("nombre") if isinstance(x, dict) else None
        texto = x.get("texto") if isinstance(x, dict) else None
        m = NOMBRE.fullmatch(nombre) if isinstance(nombre, str) else None
        resto = RESTO.fullmatch(nombre[len(ident) + 2:]) if m and nombre.startswith(ident + "-p") else None
        if not resto or nombre in textos or not isinstance(texto, str):
            return {"ok": False, "error": "Un archivo trae un nombre que no es de este proyecto."}
        # El material del nombre: con varios materiales tiene que venir y ser uno del proyecto; con uno solo, no viene.
        mat = None
        if resto.group(2):
            g = float(resto.group(3).replace("-", "."))
            mat = next((y for y in ms if y["tipo"] == resto.group(2) and abs(y["grueso"] - g) < 0.01), None)
        if varios != bool(resto.group(2)) or (resto.group(2) and mat is None):
            return {"ok": False, "error": "Un archivo trae un nombre que no es de este proyecto."}
        textos[nombre] = texto
        sufijo[int(resto.group(1))] = nombre[len(ident) + 2 + len(resto.group(1)):-4], mat
    # Los paños van del 1 en adelante, sin saltos, y cada uno con su DXF y su SVG, con el mismo material en los dos.
    n = len(textos) // 2
    nombres = [(f"{ident}-p{k}{sufijo.get(k, ('', None))[0]}.dxf", f"{ident}-p{k}{sufijo.get(k, ('', None))[0]}.svg")
               for k in range(1, n + 1)]
    if len(textos) % 2 or {a for par in nombres for a in par} != set(textos):
        return {"ok": False, "error": "A un paño le falta uno de sus dos archivos. No se guardó nada."}
    piezas = sum(p.get("cantidad", 1) for p in r["piezas"])
    if varios:
        # Cada paño se revisa con el grueso de su material, y las piezas se cuentan por material: un paño de acrílico
        # con el nombre del terciado deja a los dos materiales con la cuenta mala.
        datos, malos = [], []
        for y in ms:
            ks = [k for k in range(1, n + 1) if sufijo[k][1]["clave"] == y["clave"]]
            suyas = sum(p.get("cantidad", 1) for p in r["piezas"] if receta_formato.material_de(r, p)["clave"] == y["clave"])
            if not ks:
                if suyas:
                    malos.append({"frase": "faltan los paños de {material} de {g} mm", "valores": {"material": y["tipo"], "g": y["grueso"]}})
                continue
            d, mm = vectores_revisa.revisar([(textos[nombres[k - 1][0]], textos[nombres[k - 1][1]]) for k in ks], y["grueso"],
                                            superficie, suyas, margen)
            for k, x in zip(ks, d):
                x["material"], x["grueso"] = y["tipo"], y["grueso"]
            datos += list(zip(ks, d))
            malos += [{**z, "valores": {**z["valores"], "pano": ks[z["valores"]["pano"] - 1]}} if "pano" in z["valores"] else z for z in mm]
        datos = [x for _, x in sorted(datos, key=lambda kx: kx[0])]
    else:
        datos, malos = vectores_revisa.revisar([(textos[a], textos[b]) for a, b in nombres], r["material"]["grueso"], superficie,
                                               piezas, margen)
    if malos:
        problemas = []
        for m in malos:
            v = dict(m["valores"])
            if "pano" in v:
                k = v.pop("pano")
                problemas.append({"frase": "{archivo}, " + m["frase"], "valores": {**v, "archivo": f"{nombres[k - 1][0]} / {nombres[k - 1][1]}"}})
            else:
                problemas.append({"frase": m["frase"], "valores": v})
        return {"ok": False, "error": "Los archivos no pasaron la revisión. No se guardó nada.", "problemas": problemas[:20]}

    carpeta = nucleo.carpeta_privada(codigo.carpeta_de(ident))
    # Lo de una exportación anterior no se queda al lado de lo nuevo: a la papelera de la app, todo junto.
    viejos = [a for a in sorted(os.listdir(carpeta)) if a.endswith(EXTENSIONES) or a in LEEME.values()]
    if viejos:
        papelera = nucleo.carpeta_privada(os.path.join(nucleo.carpeta_datos(), "papelera", f"vectores-{ident}-{int(time.time() * 1000)}"))
        for a in viejos:
            shutil.move(os.path.join(carpeta, a), os.path.join(papelera, a))    # puede ser otro disco (un pendrive)
    for a, b in nombres:
        nucleo.escribir_atomico(os.path.join(carpeta, a), textos[a], nucleo.DOCUMENTO)
        nucleo.escribir_atomico(os.path.join(carpeta, b), textos[b], nucleo.DOCUMENTO)
    idioma = "en" if nucleo.config().get("idioma_ui") == "en" else "es"
    nucleo.escribir_atomico(os.path.join(carpeta, LEEME[idioma]), _leeme(r, datos, nombres, idioma, margen), nucleo.DOCUMENTO)
    return {"ok": True, "carpeta": carpeta, "leeme": LEEME[idioma],
            "archivos": [{"nombre": a} for par in nombres for a in par],
            "panos": [{k: x[k] for k in ("ancho", "largo", "piezas", "separacion", "borde")} for x in datos]}


if __name__ == "__main__":
    nucleo.script({"guardar": guardar}, __doc__)
