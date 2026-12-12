#!/usr/bin/env python3
"""codigo — guarda el código G de un proyecto, después de revisarlo. Solo biblioteca estándar.

  codigo.py guardar <entrada.json {"receta": "{…}", "programas": "[{nombre, texto}, …]"}> <salida.json>

El código lo escribe la interfaz (ui/motor/corte.js y ui/motor/codigo.js). Aquí no se escribe ni se corrige ni una línea:
se lee el texto tal como llegó, se revisa con bin/codigo_revisa.py contra la receta y contra la superficie de corte que la
persona midió, y solo si TODOS los programas pasan se guardan, juntos, en una carpeta que la persona encuentra:

  ~/Talla/<proyecto>/   los programas, uno por paño y por fresa, y un LEEME.txt con el orden y lo que hay que hacer

El control de la máquina (Mach3, GRBL, Mach4 o LinuxCNC) es el que la persona eligió en Ajustes. De él salen la lista
blanca con que se revisa cada programa, la extensión del archivo y lo que el LEEME dice de cómo cargarlo y dónde va el cero.

Si uno solo no pasa, no se guarda ninguno: medio proyecto en un pendrive es peor que nada. Lo que había de una exportación
anterior del mismo proyecto pasa a la papelera de la app antes de escribir, para que un archivo viejo no quede al lado de
los nuevos y alguien lo corte por error.

Esto no mueve ninguna máquina. El archivo llega al control de la mano de una persona, que pone el cero y aprieta la partida.
"""
import json
import os
import re
import shutil
import time

import codigo_revisa
import nucleo
import receta_formato

ID = re.compile(r"[a-z0-9][a-z0-9-]{0,79}")
#: El nombre de un programa, por control: solo minúsculas, números y guiones, y la extensión de ese control.
NOMBRES = {c: re.compile(r"[a-z0-9][a-z0-9-]{0,140}" + re.escape(x["extension"])) for c, x in codigo_revisa.CONTROLES.items()}
#: Con qué termina un programa de cualquier control: lo de una exportación anterior se reconoce por esto.
EXTENSIONES = tuple(sorted({x["extension"] for x in codigo_revisa.CONTROLES.values()}))
MAX_PROGRAMAS = 60
#: Desde cuántos milímetros de franja libre se le dice a la persona que ahí van las prensas: con menos, no cabe ninguna.
PRENSA = 10
MAXIMO = 4_500_000


def _superficie():
    """La superficie de corte que la persona midió y anotó en Ajustes: (ancho, largo) en mm, o None si falta."""
    m = re.fullmatch(r"([0-9]{3,4})x([0-9]{3,4})", str(nucleo.config().get("superficie") or ""))
    return (float(m.group(1)), float(m.group(2))) if m else None


def _margen():
    """La franja libre de cada orilla que la persona anotó en Ajustes, en mm. Sin el dato, la que Talla deja siempre."""
    v = str(nucleo.config().get("margen") or "")
    if re.fullmatch(r"[0-9]{1,3}", v) and int(v) <= codigo_revisa.MARGEN_MAX:
        return int(v)
    return codigo_revisa.MARGEN


def _control():
    """El control de la máquina que la persona eligió en Ajustes. Sin el dato, o con uno que no se conoce, el de fábrica."""
    v = nucleo.config().get("control")
    return v if isinstance(v, str) and v in codigo_revisa.CONTROLES else codigo_revisa.CONTROL


def carpeta_de(ident):
    """Dónde quedan los programas de un proyecto: ~/Talla/<proyecto> (TALLA_CARPETA la mueve en las pruebas)."""
    base = nucleo.entorno("CARPETA") or os.path.join(os.path.expanduser("~"), nucleo.app()["nombre"])
    return os.path.join(base, ident)


#: Cómo se llama cada control, para la persona.
NOMBRE_DE = {"mach3": "Mach3", "grbl": "GRBL", "mach4": "Mach4", "linuxcnc": "LinuxCNC"}
#: Los controles que nadie ha corrido todavía con un archivo de Talla en una máquina: el LEEME lo dice arriba.
NUEVOS = ("grbl", "mach4", "linuxcnc")
#: Lo propio de cada control: cómo se carga el archivo, dónde va el cero, y cómo lee la espera y el fin. Cada frase salió
#: de la documentación oficial de ese control (AGENTS.md, «Los controles»). Sin tildes: es texto para cualquier PC.
PROPIO = {
    "mach3": {
        "es": ["  - Carga cada archivo con File > Load G-code.",
               "  - Pon el cero con los botones Zero X, Zero Y y Zero Z, con la fresa en la esquina y tocando",
               "    el material.",
               "  - La espera despues de prender el husillo va como G4 P5 (5 segundos). Si Mach3 esta en",
               "    milisegundos (Config > General Config > 'Dwell in ms'), desmarcalo o espera tu el husillo.",
               "  - El programa termina con M5 (para el husillo) y M30."],
        "en": ["  - Load each file with File > Load G-code.",
               "  - Set the zero with the Zero X, Zero Y and Zero Z buttons, with the bit on the corner and",
               "    touching the material.",
               "  - The pause after the spindle starts is written as G4 P5 (5 seconds). If Mach3 is set to",
               "    milliseconds (Config > General Config > 'Dwell in ms'), untick it or wait for the spindle yourself.",
               "  - The program ends with M5 (spindle stop) and M30."],
    },
    "grbl": {
        "es": ["  - GRBL no abre archivos: un programa emisor en tu computador se los manda linea por linea.",
               "    UGS y Candle, dos de los que nombra la wiki de Grbl, abren los archivos .nc.",
               "  - Pon el cero de trabajo (X0 Y0 Z0) con tu emisor, con la fresa en la esquina y tocando el material.",
               "    El programa no elige un sistema de coordenadas: usa el que este activo.",
               "  - Antes de cortar puedes mandar $C: GRBL lee el programa entero sin mover la maquina y avisa si",
               "    no entiende una linea. Para salir manda $C de nuevo: GRBL se reinicia.",
               "  - El programa prende el husillo con M3 y espera 5 segundos (G4 P5). Si GRBL no maneja tu husillo,",
               "    prendelo tu antes de la partida. Si pide mas vueltas que tu ajuste $30, GRBL entrega su tope.",
               "  - El modo laser tiene que estar apagado ($32=0). Con el modo laser, GRBL no se detiene a esperar",
               "    el husillo.",
               "  - El programa termina con M5 (para el husillo) y M2. Esta escrito para Grbl 1.1."],
        "en": ["  - GRBL does not open files: a sender program on your computer streams them line by line.",
               "    UGS and Candle, two of the senders the Grbl wiki lists, open .nc files.",
               "  - Set the work zero (X0 Y0 Z0) with your sender, with the bit on the corner and touching the material.",
               "    The program does not pick a coordinate system: it uses the active one.",
               "  - Before cutting you can send $C: GRBL reads the whole program without moving the machine and reports",
               "    any line it does not understand. To leave, send $C again: GRBL resets.",
               "  - The program starts the spindle with M3 and waits 5 seconds (G4 P5). If GRBL does not drive your",
               "    spindle, start it yourself before you press start. If it asks for more speed than your $30 setting,",
               "    GRBL gives its maximum.",
               "  - Laser mode must be off ($32=0). In laser mode GRBL does not stop to wait for the spindle.",
               "  - The program ends with M5 (spindle stop) and M2. It is written for Grbl 1.1."],
    },
    "mach4": {
        "es": ["  - Carga cada archivo en la pestana File Ops, con el boton Load G Code. Mach4 muestra los .tap y los .nc.",
               "  - Pon el cero con el boton Zero de cada eje, con la fresa en la esquina y tocando el material: deja",
               "    en cero el fixture offset activo. El programa no elige un fixture offset: usa el activo.",
               "  - La espera despues de prender el husillo va como G4 P5.0, con punto decimal: 5 segundos.",
               "  - El programa termina con M5 (para el husillo) y M30."],
        "en": ["  - Load each file on the File Ops tab, with the Load G Code button. Mach4 shows .tap and .nc files.",
               "  - Set the zero with the Zero button of each axis, with the bit on the corner and touching the",
               "    material: it zeroes the active fixture offset. The program does not pick a fixture offset:",
               "    it uses the active one.",
               "  - The pause after the spindle starts is written as G4 P5.0, with a decimal point: 5 seconds.",
               "  - The program ends with M5 (spindle stop) and M30."],
    },
    "linuxcnc": {
        "es": ["  - Abre cada archivo .ngc en tu pantalla de LinuxCNC (en AXIS, File > Open) y mira la vista previa.",
               "  - Pon el cero con Touch Off en cada eje, con la fresa en la esquina y tocando el material: deja en",
               "    cero el sistema de coordenadas activo. El programa no elige uno: usa el activo.",
               f"  - El programa pide G64 P{codigo_revisa.TOLERANCIA}: para no frenar en cada punto, LinuxCNC puede apartarse",
               f"    hasta {str(codigo_revisa.TOLERANCIA).replace('.', ',')} mm de una esquina.",
               "  - La espera despues de prender el husillo va como G4 P5 (5 segundos).",
               "  - El programa termina con M5 (para el husillo) y M2."],
        "en": ["  - Open each .ngc file in your LinuxCNC screen (in AXIS, File > Open) and look at the preview.",
               "  - Set the zero with Touch Off on each axis, with the bit on the corner and touching the material: it",
               "    zeroes the active coordinate system. The program does not pick one: it uses the active one.",
               f"  - The program asks for G64 P{codigo_revisa.TOLERANCIA}: so it does not slow down at every point, LinuxCNC may",
               f"    stray up to {codigo_revisa.TOLERANCIA} mm from a corner.",
               "  - The pause after the spindle starts is written as G4 P5 (5 seconds).",
               "  - The program ends with M5 (spindle stop) and M2."],
    },
}


def _leeme(receta, datos, ingles, margen, control=codigo_revisa.CONTROL):
    """Lo que hay que saber para cortar, en el orden en que se hace. Texto simple, para leerlo en cualquier PC."""
    m = receta["material"]
    ms = receta_formato.materiales(receta)
    nombre = NOMBRE_DE[control]
    if ingles:
        ls = [f"TALLA - {receta['id']}", "",
              *([f"Material: {m['tipo']}, {m['grueso']} mm thick."] if len(ms) == 1 else
                ["Materials: " + ", ".join(f"{x['tipo']} {x['grueso']:g} mm" for x in ms) + ".",
                 "Each panel is cut from the sheet its program names. Do not swap them: the depth is that sheet's."]),
              f"Machine control: {nombre}. These files are for {nombre} only.", "",
              *([f"NOT TESTED ON A MACHINE: nobody has run a Talla file on a machine with {nombre} yet.",
                 f"The commands come from the {nombre} documentation and a second program checked every line.",
                 "Run it in the air first.", ""] if control in NUEVOS else []),
              "RUN THE PROGRAMS IN THIS ORDER. One file per panel and per bit:", ""]
        for d in datos:
            ls.append(f"  {d['nombre']}")
            ls.append(f"      panel {d['pano']} of {d['panos']}: {d['ancho']:g} x {d['largo']:g} mm"
                      + (f" of {d['material']} {d['grueso']:g} mm" if len(ms) > 1 else "") + f"   bit: {d['fresa']}"
                      + (f" ({d['diametro']:g} mm)" if d["diametro"] else "") + f"   about {d['minutos']:g} min")
        ls += ["", "BEFORE EACH PROGRAM", "",
               "  1. Clamp the panel flat on a spoil board. " + (
                   f"Clamps go on the {margen} mm strip along each edge: the bit stays out of it."
                   if margen >= PRENSA else "Clamps must stay OUTSIDE the panel area the bit travels."),
               *([] if margen >= PRENSA else [
                   f"     Talla left only {margen} mm free along each edge. If you clamp on the edges, write how far your",
                   "     clamps reach in Settings > Your machine, and save the code again."]),
               "  2. Fit the bit this program names. Changing the bit means setting Z zero again.",
               "  3. Set X0 Y0 on the FRONT LEFT corner of the panel, and Z0 on TOP of the material.",
               "  4. The first time, run it in the air: set Z0 30 mm above the material and watch the whole path.",
               "  5. Only then set the real Z0 and press Cycle Start yourself. Keep a hand near the stop button.", "",
               f"IN {nombre.upper()}", "",
               *PROPIO[control]["en"], "",
               "WHAT TO KNOW", "",
               "  - Through cuts go 0.3 mm into the spoil board. That is on purpose.",
               "  - Parts stay held by small tabs. Cut them with a chisel or a saw, then sand.",
               "  - These numbers come from tables, not from your machine. If the bit screams or burns, stop and slow down.",
               "  - The program starts by cancelling tool length compensation (G49). Set Z0 with this bit fitted,",
               "    touching the material.",
               f"  - Talla checked that the bit stays inside the panel, out of the {margen} mm strip along each edge,",
               "    and never goes deeper than the material.",
               "    It cannot check your clamps, your zero or your machine. You can."]
    else:
        ls = [f"TALLA - {receta['id']}", "",
              *([f"Material: {m['tipo']} de {m['grueso']} mm."] if len(ms) == 1 else
                ["Materiales: " + ", ".join(f"{x['tipo']} de {x['grueso']:g} mm" for x in ms) + ".",
                 "Cada pano sale de la plancha que dice su programa. No las cambies: lo que baja la fresa es de esa plancha."]),
              f"Control de la maquina: {nombre}. Estos archivos sirven solo para {nombre}.", "",
              *([f"SIN PROBAR EN MAQUINA: nadie ha corrido todavia un archivo de Talla en una maquina con {nombre}.",
                 f"Las ordenes salen de la documentacion de {nombre} y un segundo programa reviso cada linea.",
                 "Correlo primero en el aire.", ""] if control in NUEVOS else []),
              "CORRE LOS PROGRAMAS EN ESTE ORDEN. Un archivo por pano y por fresa:", ""]
        for d in datos:
            ls.append(f"  {d['nombre']}")
            ls.append(f"      pano {d['pano']} de {d['panos']}: {d['ancho']:g} x {d['largo']:g} mm"
                      + (f" de {d['material']} de {d['grueso']:g} mm" if len(ms) > 1 else "") + f"   fresa: {d['fresa']}"
                      + (f" ({d['diametro']:g} mm)" if d["diametro"] else "") + f"   unos {d['minutos']:g} min")
        ls += ["", "ANTES DE CADA PROGRAMA", "",
               "  1. Sujeta el pano bien plano sobre una tabla de sacrificio. " + (
                   f"Las prensas van en la franja de {margen} mm de cada orilla: la fresa no entra ahi."
                   if margen >= PRENSA else "Las prensas van FUERA de donde pasa la fresa."),
               *([] if margen >= PRENSA else [
                   f"     Talla dejo solo {margen} mm libres en cada orilla. Si sujetas por las orillas, anota cuanto se meten",
                   "     tus prensas en Ajustes > Tu maquina, y vuelve a guardar el codigo."]),
               "  2. Pon la fresa que dice el programa. Si cambias de fresa, vuelve a poner el cero de Z.",
               "  3. Pon X0 Y0 en la esquina de ADELANTE A LA IZQUIERDA del pano, y Z0 ARRIBA del material.",
               "  4. La primera vez, correlo en el aire: pon el Z0 30 mm sobre el material y mira todo el recorrido.",
               "  5. Recien ahi pon el Z0 de verdad y aprieta tu la partida. Ten la mano cerca del boton de parada.", "",
               f"EN {nombre.upper()}", "",
               *PROPIO[control]["es"], "",
               "LO QUE HAY QUE SABER", "",
               "  - Los cortes que atraviesan bajan 0,3 mm en la tabla de sacrificio. Es a proposito.",
               "  - Las piezas quedan sujetas con puentes chicos. Se cortan con un formon o una sierra, y se lijan.",
               "  - Estos numeros salen de tablas, no de tu maquina. Si la fresa chilla o quema, para y baja el avance.",
               "  - El programa parte cancelando la compensacion de largo de herramienta (G49). Pon el Z0 con esta",
               "    fresa puesta, tocando el material.",
               f"  - Talla reviso que la fresa no se salga del pano, que no entre en los {margen} mm de cada orilla",
               "    y que no baje mas que el material.",
               "    No puede revisar tus prensas, tu cero ni tu maquina. Tu si."]
    return "\r\n".join(ls) + "\r\n"


def guardar(d):
    """Revisa todos los programas de un proyecto y, si todos pasan, los guarda juntos."""
    r = d.get("receta")
    if not isinstance(r, str) or len(r) > 2 * 1024 * 1024:
        return {"ok": False, "error": "No me llegó el proyecto."}
    try:
        r = json.loads(r)
    except ValueError:
        return {"ok": False, "error": "No me llegó el proyecto."}
    if not isinstance(r, dict) or receta_formato.validar(r):
        return {"ok": False, "error": "Ese proyecto no pasa la revisión del formato."}
    ps = d.get("programas")
    if not isinstance(ps, str) or len(ps) > MAXIMO:
        return {"ok": False, "error": "El código de este proyecto es demasiado grande para guardarlo de una vez."}
    try:
        ps = json.loads(ps)
    except ValueError:
        return {"ok": False, "error": "No me llegó el código."}
    if not isinstance(ps, list) or not (1 <= len(ps) <= MAX_PROGRAMAS):
        return {"ok": False, "error": "No me llegó el código."}
    superficie, margen, control = _superficie(), _margen(), _control()
    if not superficie:
        return {"ok": False, "falta": "superficie",
                "error": "Falta la superficie de corte de tu máquina. Mídela y anótala en Ajustes antes de guardar el código."}
    ident, grueso = r["id"], r["material"]["grueso"]
    ms = receta_formato.materiales(r)
    varios = len(ms) > 1
    problemas, datos, vistos = [], [], set()
    for p in ps:
        nombre = p.get("nombre") if isinstance(p, dict) else None
        texto = p.get("texto") if isinstance(p, dict) else None
        if not isinstance(nombre, str) or not NOMBRES[control].fullmatch(nombre) or not nombre.startswith(ident + "-p") or nombre in vistos:
            return {"ok": False, "error": "Un programa trae un nombre que no es de este proyecto."}
        vistos.add(nombre)
        malos = []
        if varios:
            # Con varios materiales, el grueso con que se revisa es el del material que dice la cabecera, y ese material
            # tiene que estar en la receta. Lo que baja la fresa se mide contra ese grueso.
            dice = codigo_revisa.material(texto)
            m = next((x for x in ms if dice and x["tipo"] == dice[0] and abs(x["grueso"] - dice[1]) <= codigo_revisa.TOL), None)
            if m is None:
                malos = [{"frase": "el programa es para un material que este proyecto no lleva", "valores": {}}]
            g = m["grueso"] if m else grueso
        else:
            g = grueso
        dato, revisado = codigo_revisa.revisar(texto, g, superficie, margen, control)
        malos += revisado
        if not malos and dato.get("proyecto") != ident:
            malos = [{"frase": "el programa dice que es de otro proyecto", "valores": {}}]
        if varios and not malos:
            # Un segundo control, que no depende de la cabecera: las piezas que el programa nombra tienen que ser de ese
            # material. Un programa de acrílico de 5 rotulado «terciado 15» bajaría 10 mm de más en la mesa.
            if not dato["piezas"]:
                malos = [{"frase": "el programa no dice qué piezas corta", "valores": {}}]
            for pid in dato["piezas"]:
                pieza = next((x for x in r["piezas"] if x["id"] == pid), None)
                if pieza is None:
                    malos.append({"frase": "el programa corta «{pieza}», que no está en el proyecto", "valores": {"pieza": pid}})
                elif receta_formato.material_de(r, pieza)["clave"] != m["clave"]:
                    de = receta_formato.material_de(r, pieza)
                    v = {"material": m["tipo"], "g": m["grueso"], "pieza": pid, "suyo": de["tipo"], "gs": de["grueso"]}
                    malos.append({"frase": "el programa dice {material} de {g} mm y corta «{pieza}», que es de {suyo} de {gs} mm", "valores": v})
        for m in malos:
            problemas.append({"frase": "{archivo}, " + m["frase"], "valores": {**m["valores"], "archivo": nombre}})
        datos.append({**dato, "nombre": nombre, "texto": texto})
    if problemas:
        return {"ok": False, "error": "El código no pasó la revisión. No se guardó nada.", "problemas": problemas[:20]}
    if len({(x["pano"], x["programa"]) for x in datos}) != len(datos) or len({x["panos"] for x in datos}) != 1:
        return {"ok": False, "error": "Los programas no calzan entre sí. No se guardó nada."}
    datos.sort(key=lambda x: (x["pano"], x["programa"]))

    carpeta = nucleo.carpeta_privada(carpeta_de(ident))
    # Lo de una exportación anterior no se queda al lado de lo nuevo: a la papelera de la app, todo junto. Tampoco lo que
    # se guardó para otro control: un archivo de Mach3 al lado de los de GRBL es un archivo que alguien corta por error.
    viejos = [a for a in sorted(os.listdir(carpeta)) if a.endswith(EXTENSIONES) or a == "LEEME.txt" or a == "README.txt"]
    if viejos:
        papelera = nucleo.carpeta_privada(os.path.join(nucleo.carpeta_datos(), "papelera", f"codigo-{ident}-{int(time.time() * 1000)}"))
        for a in viejos:
            shutil.move(os.path.join(carpeta, a), os.path.join(papelera, a))    # puede ser otro disco (un pendrive)
    for x in datos:
        nucleo.escribir_atomico(os.path.join(carpeta, x["nombre"]), x["texto"], nucleo.DOCUMENTO)
    ingles = nucleo.config().get("idioma_ui") == "en"
    nucleo.escribir_atomico(os.path.join(carpeta, "README.txt" if ingles else "LEEME.txt"), _leeme(r, datos, ingles, margen, control), nucleo.DOCUMENTO)
    return {"ok": True, "carpeta": carpeta, "leeme": "README.txt" if ingles else "LEEME.txt", "control": control,
            "archivos": [{k: x[k] for k in ("nombre", "pano", "panos", "fresa", "diametro", "material", "grueso", "lineas", "minutos", "hondo")} for x in datos]}


if __name__ == "__main__":
    nucleo.script({"guardar": guardar}, __doc__)
