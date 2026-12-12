"""codigo_revisa — el revisor del código G de Talla. Solo biblioteca estándar.

Lee el TEXTO que va a ir a la máquina y decide si puede salir. No sabe cómo se armó ni le importa: el que escribe el código
(ui/motor/corte.js y ui/motor/codigo.js) y el que lo revisa (este archivo) son dos programas distintos, en dos lenguajes, y
solo se conocen por el texto. Si el que escribe se equivoca, este tiene que frenarlo.

Trabaja con lista blanca: una línea que no es exactamente una de las pocas órdenes que Talla escribe, bloquea. No hay «casi».
La lista es por control (Mach3, GRBL, Mach4, LinuxCNC: `CONTROLES`): el preámbulo, la espera del husillo y el fin del
programa se escriben distinto en cada uno, y una orden de otro control no pasa. Los movimientos son los mismos en todos.
Lo que revisa, línea por línea y llevando la cuenta de dónde está la fresa:

  · que el archivo traiga su cabecera y que lo que declara (control, grueso, paño, fresa) calce con la receta y con la
    máquina anotada en Ajustes;
  · que ningún comentario sea de los que un control toma como una orden (en LinuxCNC, «(LOGOPEN,…)» abre un archivo);
  · que ningún movimiento saque la fresa del paño, y que el paño quepa en la superficie de corte que la persona midió;
  · que la fresa no entre en la franja libre de cada orilla, que es donde la persona pone las prensas;
  · que la fresa nunca baje más que el material (más medio milímetro) ni más de lo que corta su filo;
  · que un movimiento en rápido nunca toque el material: viaja arriba y baja solo hasta quedar cerca;
  · que no corte con el husillo parado ni sin haberle dado su espera, ni más rápido que el tope de la máquina, ni baje
    más de una pasada de una vez;
  · que termine con la fresa arriba, el husillo parado y el fin del programa, y que no haya nada después.

Lo que NO puede revisar desde el texto, y lo dice quien lo llama: que el recorrido sea el de la pieza (eso lo revisan las
pruebas del motor, por invariantes) y que los puentes alcancen a sujetarla. Y nada de esto reemplaza correr el programa en
el aire la primera vez.
"""
import math
import re

VERSION = 2

# Los controles para los que Talla escribe. Es la misma lista de ui/motor/codigo.js (K.CONTROLES), escrita de nuevo aquí
# a propósito: pruebas/test_app.py revisa que digan lo mismo en los dos lados. De cada uno:
#   marca      cómo se llama en la cabecera del archivo;
#   extension  con qué termina el nombre del archivo;
#   inicio     las líneas del preámbulo, en orden y antes que cualquier otra orden;
#   espera     cómo se escribe la espera del husillo, en segundos (Mach4 la lee en segundos solo con punto decimal);
#   fin        el número de la orden M que termina el programa.
# De qué documento salió cada diferencia está en AGENTS.md («Los controles»).
_INICIO = "G21 G90 G17 G40 G49 G80 G94"
TOLERANCIA = 0.05        # mm: la tolerancia de recorrido que se le pide a LinuxCNC (G64 P)
CONTROLES = {
    "mach3": {"marca": "MACH3", "extension": ".nc", "inicio": (_INICIO,), "espera": re.compile(r"G4 P(\d{1,2})"), "fin": 30},
    "grbl": {"marca": "GRBL", "extension": ".nc", "inicio": (_INICIO,), "espera": re.compile(r"G4 P(\d{1,2})"), "fin": 2},
    "mach4": {"marca": "MACH4", "extension": ".tap", "inicio": (_INICIO,), "espera": re.compile(r"G4 P(\d{1,2}\.\d)"), "fin": 30},
    "linuxcnc": {"marca": "LINUXCNC", "extension": ".ngc", "inicio": (_INICIO, f"G64 P{TOLERANCIA}"),
                 "espera": re.compile(r"G4 P(\d{1,2})"), "fin": 2},
}
CONTROL = "mach3"        # el de fábrica
# Con qué empieza un comentario que un control toma como una orden y no como un comentario (K.ACTIVOS en codigo.js).
ACTIVOS_CON_COMA = ("MSG", "DEBUG", "PRINT", "LOG", "LOGOPEN", "LOGAPPEND", "ABORT", "WORKPIECE", "AXIS")
ACTIVOS_SOLOS = ("LOGCLOSE", "PROBEOPEN", "PROBECLOSE")

# El perfil de la máquina y de las fresas. Son los mismos números de ui/motor/fresas.js (F.MAQUINA, LARGO_UTIL) y de
# ui/motor/corte.js (C.SOBRE, C.Z_SEGURO, C.Z_CERCA), escritos de nuevo aquí a propósito: pruebas/test_app.py revisa que
# digan lo mismo en los dos lados.
MAQUINA = {"avance_max": 2500.0, "pasada_max": 4.0, "rpm": (8000.0, 24000.0), "diametro_max": 6.35}
LARGO_UTIL = {1: 4, 2: 8, 3: 12, 3.175: 17, 4: 15, 6: 22, 6.35: 25, 8: 30, 10: 35, 12: 40}
Z_SEGURO = 15.0          # la fresa viaja en rápido a esta altura sobre el material
Z_CERCA = 2.0            # hasta aquí puede bajar en rápido
SOBRE = 0.3              # lo que baja de más un corte que atraviesa
SOBRE_MAX = 0.5          # y lo más que se le acepta al archivo
BAJADA_MAX = 800.0       # mm/min: lo más rápido que la fresa puede ir mientras baja
HONDO_V = 5.0            # mm: lo más que baja una punta en V (un grabado)
ESPERA_MIN = 1.0         # segundos: lo menos que se espera al husillo. Menos que esto es una espera mal escrita
ESPERA_MAX = 30.0        # y lo más
MARGEN = 3               # mm: la franja libre de cada orilla que Talla deja siempre (F.MARGEN en ui/motor/fresas.js)
MARGEN_MAX = 100         # y lo más que la persona puede pedir (F.MARGEN_MAX)
MAX_LINEAS = 400000
MAX_BYTES = 6 * 1024 * 1024
MAX_PROBLEMAS = 20
TOL = 0.0015             # el archivo trae tres decimales

_TEXTO = r"[A-Za-z0-9 .,:=_+\-]"
_CABECERA = (
    re.compile(r"\(TALLA (\d{1,3}) - (" + _TEXTO + r"{1,70}) - PANO (\d{1,3}) DE (\d{1,3}) - PROGRAMA (\d{1,3}) DE (\d{1,3})\)"),
    re.compile(r"\(CONTROL ([A-Z0-9]{1,12})\)"),
    re.compile(r"\(FRESA (" + _TEXTO + r"{1,70}) D(\d{1,3}\.\d{3}) L(\d{1,3}\.\d{3})\)"),
    re.compile(r"\(MATERIAL (" + _TEXTO + r"{1,70}) G(\d{1,3}\.\d{3})\)"),
    re.compile(r"\(PANO (\d{1,5}\.\d{3}) x (\d{1,5}\.\d{3})\)"),
)
_COMENTARIO = re.compile(r"\(" + _TEXTO + r"{0,120}\)")
# El rótulo de un trabajo: «(base: contorno)», «(pata 2: hueco 1)». Dice de qué pieza es lo que viene. Con varios materiales,
# bin/codigo.py revisa con la receta que todas las piezas que nombra un programa son del material de su cabecera.
_ROTULO = re.compile(r"\((?:PIEZA )?([a-z0-9]+(?:-[a-z0-9]+)*)(?: [0-9]{1,3})?: " + _TEXTO + r"{0,100}\)")


def material(texto):
    """Lo que dice la cabecera de un programa sobre su material: (tipo, grueso), o None si no se entiende."""
    if not isinstance(texto, str):
        return None
    lineas = texto.split("\n", len(_CABECERA))
    if len(lineas) <= 3:
        return None
    m = _CABECERA[3].fullmatch(lineas[3].rstrip("\r"))
    return (m.group(1).strip(), float(m.group(2))) if m else None
_PALABRA = re.compile(r"([GMXYZFSP])(-?\d{1,6}(?:\.\d{1,4})?)")


def activo(comentario):
    """¿Ese comentario lo toma un control como una orden? Se mira sin espacios y sin mayúsculas, como lo lee LinuxCNC."""
    t = re.sub(r"\s+", "", comentario.strip("()")).upper()
    return any(t.startswith(p + ",") for p in ACTIVOS_CON_COMA) or any(t.startswith(p) for p in ACTIVOS_SOLOS)


def largo_util(diametro):
    """Cuántos milímetros corta de largo una fresa de ese diámetro. La tabla es la de ui/motor/fresas.js."""
    for d, l in LARGO_UTIL.items():
        if abs(d - diametro) < 1e-6:
            return float(l)
    return float(round(diametro * 3.5))


def revisar(texto, grueso, superficie, margen=MARGEN, control=CONTROL):
    """Revisa un programa. Devuelve (datos, problemas).

    `grueso` es el del material de la receta, en mm; `superficie` es (ancho, largo) de lo que alcanza la máquina, en mm.
    `margen` es la franja libre de cada orilla del paño, en mm: la que la persona anotó en Ajustes para sus prensas.
    `control` es el de la máquina, el que la persona eligió en Ajustes: el archivo tiene que decir que es para ese, y
    solo pasan las órdenes escritas como las lee ese control.
    `problemas` es una lista de {"frase", "valores"}: vacía quiere decir que el archivo puede salir. `datos` trae lo que
    se leyó (proyecto, paño, fresa, líneas, minutos, la caja que recorre), para mostrarlo y para el LEEME.
    """
    e = []

    def mal(frase, **valores):
        if len(e) < MAX_PROBLEMAS:
            e.append({"frase": frase, "valores": valores})

    datos = {}
    if not isinstance(texto, str) or not texto.strip():
        mal("el programa está vacío")
        return datos, e
    if len(texto.encode("utf-8", "replace")) > MAX_BYTES:
        mal("el programa es demasiado grande")
        return datos, e
    if any(ord(c) > 126 or (ord(c) < 32 and c not in "\r\n") for c in texto):
        mal("el programa trae letras que una máquina puede leer mal (tildes o símbolos)")
        return datos, e
    lineas = [l.rstrip("\r") for l in texto.split("\n")]
    while lineas and not lineas[-1].strip():
        lineas.pop()
    if len(lineas) > MAX_LINEAS:
        mal("el programa tiene demasiadas líneas")
        return datos, e
    if len(lineas) < len(_CABECERA) + 4:
        mal("al programa le falta la cabecera o el final")
        return datos, e

    # ── La cabecera: qué dice el archivo de sí mismo, y si calza con la receta y con la máquina ──
    cab = [rx.fullmatch(lineas[i]) for i, rx in enumerate(_CABECERA)]
    if not all(cab):
        mal("la cabecera del programa no es la de Talla")
        return datos, e
    version, proyecto, pano, panos, programa, programas = cab[0].groups()
    marca = cab[1].group(1)
    fresa, diametro, largo = cab[2].group(1), float(cab[2].group(2)), float(cab[2].group(3))
    material, g_dice = cab[3].group(1), float(cab[3].group(2))
    ancho, alto = float(cab[4].group(1)), float(cab[4].group(2))
    dice_control = next((c for c, x in CONTROLES.items() if x["marca"] == marca), None)
    datos.update({"proyecto": proyecto.strip(), "pano": int(pano), "panos": int(panos), "programa": int(programa),
                  "programas": int(programas), "fresa": fresa.strip(), "diametro": diametro, "material": material.strip(),
                  "grueso": g_dice, "ancho": ancho, "largo": alto, "lineas": len(lineas), "control": dice_control,
                  "piezas": []})
    if int(version) != VERSION:
        mal("la cabecera es de otra versión de Talla")
    if not isinstance(control, str) or control not in CONTROLES:
        mal("no sé para qué control hay que revisar el programa")
        return datos, e
    ctl = CONTROLES[control]
    if dice_control is None:
        mal("el programa es para un control que Talla no conoce")
        return datos, e
    if dice_control != control:
        # Se revisa igual, con la lista del control de la máquina: así se ve también qué orden no le sirve.
        mal("el programa es para {dice} y la máquina anotada en Ajustes usa {es}", dice=marca, es=ctl["marca"])
    if not (1 <= int(pano) <= int(panos)) or not (1 <= int(programa) <= int(programas)):
        mal("la cabecera numera mal sus paños o sus programas")
    if not isinstance(grueso, (int, float)) or not (0.5 <= grueso <= 60):
        mal("no sé de qué grueso es el material")
        return datos, e
    if abs(g_dice - grueso) > TOL:
        mal("el programa es para un material de {dice} mm y la receta dice {es}", dice=g_dice, es=grueso)
    es_v = diametro == 0
    if not es_v and diametro > MAQUINA["diametro_max"] + 1e-9:
        mal("la fresa de {d} mm no entra en la tuerca de la máquina", d=diametro)
    corta = HONDO_V if es_v else largo_util(diametro)
    if not es_v and largo > corta + TOL:
        mal("el programa dice que la fresa de {d} mm corta {dice} mm de largo, y corta {es}", d=diametro, dice=largo, es=corta)
    if not (isinstance(superficie, (tuple, list)) and len(superficie) == 2 and all(isinstance(v, (int, float)) and v > 0 for v in superficie)):
        mal("falta la superficie de corte de la máquina")
        return datos, e
    if ancho > superficie[0] + TOL or alto > superficie[1] + TOL:
        mal("el paño mide {a} x {b} mm y la máquina alcanza {x} x {y}", a=ancho, b=alto, x=superficie[0], y=superficie[1])
    if isinstance(margen, bool) or not isinstance(margen, (int, float)) or not (0 <= margen <= MARGEN_MAX):
        mal("no sé cuánto hay que dejar libre en cada orilla del paño")
        return datos, e
    radio = diametro / 2
    fondo = -(grueso + SOBRE_MAX)

    # ── El cuerpo: una orden por línea, y la cuenta de dónde está la fresa ──
    x = y = z = None
    avance = None
    husillo = fin = False
    esperado = False         # ¿el husillo ya tuvo su espera desde que se prendió?
    listos = 0               # cuántas líneas del preámbulo ya pasaron
    piso = 0.0
    zmin, largo_corte, segundos = 0.0, 0.0, 0.0
    caja = [math.inf, math.inf, -math.inf, -math.inf]
    for n, cruda in enumerate(lineas[len(_CABECERA):], len(_CABECERA) + 1):
        if len(e) >= MAX_PROBLEMAS:
            break
        s = cruda.strip()
        if not s:
            continue
        if fin:
            mal("línea {n}: hay algo escrito después del fin del programa", n=n)
            break
        if s.startswith("("):
            if not _COMENTARIO.fullmatch(s):
                mal("línea {n}: un comentario trae algo que no es texto simple", n=n)
            elif activo(s):
                mal("línea {n}: un comentario que la máquina toma como una orden", n=n)
            else:
                r = _ROTULO.fullmatch(s)
                if r and r.group(1) not in datos["piezas"]:
                    datos["piezas"].append(r.group(1))
            continue
        palabras = s.split(" ")
        pares = [_PALABRA.fullmatch(p) for p in palabras]
        if not all(pares):
            mal("línea {n}: no es una orden que Talla escriba", n=n)
            continue
        pares = [(m.group(1), float(m.group(2))) for m in pares]
        letras = [l for l, _ in pares]
        if listos < len(ctl["inicio"]):
            # El preámbulo de ese control: sus líneas, en orden y seguidas, antes que cualquier otra orden.
            if s == ctl["inicio"][listos]:
                listos += 1
                continue
            mal("línea {n}: el programa hace algo antes de terminar su preparación: milímetros, posiciones absolutas y lo que pide su control", n=n)
            listos = len(ctl["inicio"])         # se dice una vez, y esa línea se revisa igual: la cuenta de la fresa sigue
        if s in ctl["inicio"]:
            mal("línea {n}: el programa se prepara dos veces", n=n)
            continue
        if letras == ["M", "S"] and pares[0][1] == 3:
            rpm = pares[1][1]
            if not (MAQUINA["rpm"][0] - 1e-9 <= rpm <= MAQUINA["rpm"][1] + 1e-9):
                mal("línea {n}: prende el husillo a {rpm} vueltas y la máquina da entre {a} y {b}", n=n, rpm=rpm, a=MAQUINA["rpm"][0], b=MAQUINA["rpm"][1])
            if z is None or z < Z_SEGURO - TOL:
                mal("línea {n}: prende el husillo sin tener la fresa arriba", n=n)
            husillo = True
            esperado = False
            datos["rpm"] = rpm
            continue
        if letras == ["G", "P"] and pares[0][1] == 4:
            if not ctl["espera"].fullmatch(s):
                # Cada control tiene una sola forma de escribirla. El manual de Mach4 la lleva con punto decimal («G4 P5.»).
                # En Mach3, con «Dwell in ms» marcado, P son milésimas: por eso tampoco pasa un número de otro largo.
                mal("línea {n}: la espera no está escrita como la lee {control}", n=n, control=ctl["marca"])
            elif not (ESPERA_MIN <= pares[1][1] <= ESPERA_MAX):
                mal("línea {n}: una espera fuera de lo normal", n=n)
            # Una espera mal escrita ya se dijo: el corte que viene no la cuenta otra vez como «sin esperar».
            if husillo:
                esperado = True
            segundos += pares[1][1]
            continue
        if letras == ["M"] and pares[0][1] == 5:
            if z is None or z < Z_SEGURO - TOL:
                mal("línea {n}: para el husillo con la fresa abajo", n=n)
            husillo = False
            continue
        if letras == ["M"] and pares[0][1] == ctl["fin"] and s == "M%d" % ctl["fin"]:
            if husillo:
                mal("línea {n}: termina con el husillo girando", n=n)
            fin = True
            continue
        # Lo único que queda es un movimiento: G0 o G1, con X, Y, Z y (solo cortando) F, cada uno una vez.
        if letras[0] != "G" or pares[0][1] not in (0, 1) or len(pares) < 2 or len(set(letras)) != len(letras) \
                or not set(letras[1:]) <= ({"X", "Y", "Z", "F"} if pares[0][1] == 1 else {"X", "Y", "Z"}):
            mal("línea {n}: no es una orden que Talla escriba", n=n)
            continue
        corta_ahora = pares[0][1] == 1
        v = dict(pares[1:])
        if "F" in v:
            if not (0 < v["F"] <= MAQUINA["avance_max"] + 1e-9):
                mal("línea {n}: avanza a {f} mm por minuto y el tope de la máquina es {max}", n=n, f=v["F"], max=MAQUINA["avance_max"])
            avance = v["F"]
        if not ({"X", "Y", "Z"} & set(v)):
            mal("línea {n}: un movimiento que no dice a dónde va", n=n)
            continue
        if z is None:
            # El primer movimiento es subir la fresa, y nada más.
            if corta_ahora or set(v) != {"Z"} or v["Z"] < Z_SEGURO - TOL:
                mal("línea {n}: el programa se mueve antes de subir la fresa", n=n)
            z = v.get("Z", Z_SEGURO)
            continue
        if (x is None or y is None) and (("X" in v) != ("Y" in v)):
            mal("línea {n}: el primer viaje no dice dónde está en X y en Y", n=n)
        nx, ny, nz = v.get("X", x), v.get("Y", y), v.get("Z", z)
        mueve = ("X" in v and (x is None or abs(nx - x) > 1e-9)) or ("Y" in v and (y is None or abs(ny - y) > 1e-9))
        if nx is not None and ny is not None:
            if nx < radio - TOL or ny < radio - TOL or nx > ancho - radio + TOL or ny > alto - radio + TOL:
                mal("línea {n}: la fresa se sale del paño (X {x}, Y {y})", n=n, x=nx, y=ny)
            elif (nx < radio + margen - TOL or ny < radio + margen - TOL
                  or nx > ancho - radio - margen + TOL or ny > alto - radio - margen + TOL):
                # Vale también para un viaje con la fresa arriba: una prensa es más alta que la altura de viaje.
                mal("línea {n}: la fresa entra en la franja libre de {m} mm de la orilla (X {x}, Y {y})", n=n, m=margen, x=nx, y=ny)
            caja = [min(caja[0], nx), min(caja[1], ny), max(caja[2], nx), max(caja[3], ny)]
        if nz < fondo - TOL:
            mal("línea {n}: baja a {z} mm y el material mide {g}", n=n, z=nz, g=grueso)
        if -nz > corta + TOL:
            mal("línea {n}: baja {p} mm y la fresa corta {l} mm de largo", n=n, p=-nz, l=corta)
        if nz > Z_SEGURO + TOL:
            mal("línea {n}: sube más de la cuenta", n=n)
        tramo = math.hypot(nx - x, ny - y) if (mueve and x is not None and y is not None) else 0.0
        if not corta_ahora:
            if mueve:
                if z < Z_SEGURO - TOL or nz < Z_SEGURO - TOL:
                    mal("línea {n}: viaja en rápido sin tener la fresa arriba", n=n)
                piso = 0.0                   # llegó a otro lugar: ahí el material está entero
            elif nz < z and nz < Z_CERCA - TOL:
                mal("línea {n}: baja en rápido hasta tocar el material", n=n)
            segundos += math.hypot(tramo, nz - z) / (3000.0 / 60)
        else:
            if not husillo:
                mal("línea {n}: corta con el husillo parado", n=n)
            elif not esperado:
                mal("línea {n}: corta sin esperar a que el husillo tome sus vueltas", n=n)
                esperado = True                  # se dice una vez
            if avance is None:
                mal("línea {n}: corta sin decir a qué velocidad", n=n)
            if x is None or y is None:
                mal("línea {n}: corta sin haber viajado a ningún lugar", n=n)
            if nz < z - TOL and avance is not None and avance > BAJADA_MAX + 1e-9:
                mal("línea {n}: baja a {f} mm por minuto y lo más que aguanta la fresa bajando es {max}", n=n, f=avance, max=BAJADA_MAX)
            if nz < piso - MAQUINA["pasada_max"] - TOL:
                mal("línea {n}: baja {mm} mm de una vez y la máquina aguanta {max} por pasada", n=n, mm=round(piso - nz, 3), max=MAQUINA["pasada_max"])
            if abs(nz - z) <= TOL / 3 or tramo <= TOL / 3:
                piso = min(piso, nz)         # una pasada pareja o una bajada derecha: desde aquí se cuenta la siguiente
            d = math.hypot(tramo, nz - z)
            if nz < 0 or z < 0:
                largo_corte += d
            if avance:
                segundos += d / (avance / 60)
        x, y, z = nx, ny, nz
        zmin = min(zmin, nz)
    if not e:
        if not fin:
            mal("el programa no termina con su fin ({fin})", fin="M%d" % ctl["fin"])
        if husillo:
            mal("el programa termina con el husillo girando")
        if z is None or z < Z_SEGURO - TOL:
            mal("el programa termina con la fresa abajo")
        if zmin >= 0:
            mal("el programa no corta nada")
    datos.update({"hondo": round(-zmin, 3), "corte": round(largo_corte, 1), "minutos": round(segundos / 60, 1),
                  "caja": [round(c, 3) for c in caja] if caja[0] != math.inf else []})
    return datos, e
