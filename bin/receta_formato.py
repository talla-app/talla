"""Formato y validación de una receta de Talla. Solo datos: de una receta nunca se ejecuta nada.

Una receta describe QUÉ hacer, nunca CÓMO moverse. No trae código G, ni coordenadas de máquina, ni velocidades: trae contornos en
milímetros y operaciones de un tipo conocido con números dentro de rangos conocidos. Con esos números la interfaz arma la vista
previa y el host arma el código G, para que lo que ves sea lo que se corta. Una receta que llega de la IA o de la comunidad pasa
por aquí antes de tocar el disco.

Este archivo es el MISMO en talla (bin/) y en talla-catalogo (herramientas/): si cambia aquí, cambia allá (las pruebas de los dos
repos lo revisan), y la misma regla vive en ui/receta.js (validarReceta). Casos compartidos en pruebas/casos.json (sección
«recetas»). Es el `validador` de la pieza «catálogo» (bin/catalogo.py, app.json → catalogo): el índice, la descarga, la huella y lo
instalado son de la pieza; aquí solo `validar`, `FORMATO`, `CATEGORIAS`, `ESTILOS` y `CAMPOS`.

{
  "formato": 2,
  "id": "banco-nordico",                      # minúsculas, números y guiones (≤ 60)
  "categoria": "banco",                       # el TIPO de objeto: una de CATEGORIAS. De aquí sale qué peso aguanta
  "estilo": "escandinavo",                    # opcional, una clave de ESTILOS, con sus propiedades de medida
  "nombre": {"es": "…", "en": "…"},           # ≤ 80 caracteres; «es» obligatorio
  "descripcion": {"es": "…"},                 # ≤ 200
  "material": {"tipo": "mdf", "grueso": 15,   # tipo: uno de MATERIALES; grueso y plancha en mm
               "plancha": [1520, 2440]},
  "union": "caja-y-espiga",                   # una de UNIONES: así se pide «con o sin tornillos»
  "parametros": {"ancho": 900, "alto": 450},  # los que la persona mueve; nombre [a-z][a-z0-9_]*, valor en MM
  "piezas": [{
    "id": "lateral", "cantidad": 2,
    "contorno": [["M", 0, 0], ["L", 300, 0], ["Z"]],   # cerrado, en mm, cara arriba
    "huecos": [[["M", 40, 40], ["L", 80, 40], ["Z"]]], # opcional
    "operaciones": [{"tipo": "contorno", "fresa": "recta-6", "profundidad": 15, "pasada": 3,
                     "lado": "fuera", "puentes": 4}]
  }],
  "ensamble": [{"pieza": "lateral", "copia": 0, "pos": [0, 0, 0], "rot": [0, 90, 0],
                "explota": [-220, 0, 0]}],   # explota: a dónde se va en la vista explosionada
  "armado": [{"paso": 1, "texto": {"es": "…"}, "piezas": ["lateral"]}],
  "autor": "…", "etiquetas": ["…"]            # opcionales
}
"""
import re

FORMATO = 2
# Los formatos que todavía se leen. El 1 llamaba «categoria» a la familia («mueble») y no tenía «estilo»; `migrar` lo sube.
FORMATOS_LEIDOS = (1, 2)

# El tipo de objeto, y es más que una etiqueta para buscar: dice cuánto peso tiene que aguantar (ui/motor/resiste.js → CARGAS).
# Un «banco» aguanta a una persona sentada; una «lampara» no aguanta a nadie. Por eso cambió de significado en el formato 2:
# antes decía la familia («mueble»), que no alcanza para calcular nada.
CATEGORIAS = (
    "silla", "banco", "piso", "sofa", "cama",                  # para sentarse o acostarse
    "mesa", "escritorio", "velador", "repisa", "estante",      # para poner cosas encima
    "mueble", "caja", "organizador", "maceta", "soporte",      # para guardar o sostener
    "lampara", "reloj", "espejo", "letrero", "trofeo",         # para colgar o mirar
    "juguete", "utensilio", "decoracion", "pieza",             # lo demás
)
# Cómo se leía «categoria» en el formato 1. Lo que no se puede saber queda en «mueble» o «decoracion»: no se inventa un tipo.
CATEGORIAS_1 = ("mueble", "letrero", "trofeo", "caja", "juguete", "utensilio", "pieza", "decoracion")

CAMPOS = {"formato", "id", "categoria", "estilo", "nombre", "descripcion", "material", "union", "parametros",
          "piezas", "ensamble", "armado", "autor", "etiquetas"}

# Los estilos, con sus PROPIEDADES, no solo su nombre. Un estilo no es una palabra que se pone en la ficha: son decisiones de
# medida que se pueden seguir y revisar. `radio` es el rango del radio de las esquinas en mm, `patas` cómo se para, `canto` cómo
# se termina el borde, `materiales` con qué se hace, y `junta` si el encaje se ve a propósito.
# Esto va al pedido de la IA (contrato()) y a la ficha del proyecto. No se usa para rechazar una receta: el estilo es gusto, no
# seguridad, y una receta linda en otro material sigue siendo cortable.
ESTILOS = {
    "mid-century": {
        "radio": (12.0, 40.0), "patas": "inclinadas y finas", "canto": "redondeado",
        "materiales": ("pino", "terciado", "nativa"), "junta": False,
        "dice": {"es": "Patas inclinadas y finas, esquinas bien redondeadas, madera clara a la vista y ningún adorno pegado.",
                 "en": "Splayed tapered legs, generous rounded corners, pale wood on show and no applied ornament."},
    },
    "japandi": {
        "radio": (2.0, 10.0), "patas": "rectas, al ras", "canto": "chaflán",
        "materiales": ("pino", "terciado", "nativa", "mdf"), "junta": True,
        "dice": {"es": "Líneas rectas y calmadas, esquinas apenas suavizadas, el encaje a la vista como único detalle.",
                 "en": "Calm straight lines, barely softened corners, the joint itself as the only detail."},
    },
    "escandinavo": {
        "radio": (8.0, 25.0), "patas": "rectas y separadas", "canto": "redondeado",
        "materiales": ("pino", "terciado", "mdf"), "junta": False,
        "dice": {"es": "Liviano y claro: patas separadas, nada macizo, mucho aire bajo el mueble.",
                 "en": "Light and pale: legs set apart, nothing heavy, plenty of air under the piece."},
    },
    "industrial": {
        "radio": (0.0, 6.0), "patas": "marco a la vista", "canto": "vivo",
        "materiales": ("terciado", "mdf", "aluminio-compuesto"), "junta": True,
        "dice": {"es": "Se ve cómo está hecho: tornillos a la vista, cantos vivos, nada tapado.",
                 "en": "You can see how it is made: screws on show, sharp edges, nothing hidden."},
    },
    "brutalista": {
        "radio": (0.0, 2.0), "patas": "zócalo macizo", "canto": "vivo",
        "materiales": ("mdf", "terciado"), "junta": True,
        "dice": {"es": "Bloques macizos, esquinas sin redondear, el peso a la vista.",
                 "en": "Solid blocks, corners left sharp, the weight on show."},
    },
    "shaker": {
        "radio": (3.0, 12.0), "patas": "rectas, cuadradas", "canto": "chaflán",
        "materiales": ("pino", "nativa", "mdf"), "junta": False,
        "dice": {"es": "Sencillo y honesto: proporciones tranquilas, nada que no sirva para algo.",
                 "en": "Plain and honest: quiet proportions, nothing that does not do a job."},
    },
    "art-deco": {
        "radio": (6.0, 20.0), "patas": "zócalo escalonado", "canto": "chaflán",
        "materiales": ("mdf", "terciado", "acrilico"), "junta": False,
        "dice": {"es": "Simetría, escalones y abanicos: el adorno es geométrico y va calado en la pieza.",
                 "en": "Symmetry, steps and fans: the ornament is geometric and cut into the part."},
    },
    "rustico": {
        "radio": (10.0, 30.0), "patas": "gruesas", "canto": "redondeado",
        "materiales": ("pino", "nativa"), "junta": True,
        "dice": {"es": "Secciones gruesas, encaje grande a la vista, nada fino ni pulido.",
                 "en": "Thick sections, big visible joinery, nothing fine or polished."},
    },
}

# Lo que una router corta. El PVC espumado NO se corta con láser (suelta gases): es la ventaja de la fresa.
MATERIALES = ("mdf", "terciado", "pino", "nativa", "acrilico", "pvc", "policarbonato", "aluminio-compuesto")

# Con o sin tornillos, con o sin clavos. Cada unión sabe cómo modificar las piezas que toca (ui/uniones.js).
UNIONES = ("caja-y-espiga", "cola-de-milano", "encaje-a-presion", "ranura-y-lengueta",
           "tarugo", "tornillo", "clavo", "cuna", "pegado")

# Cómo se resuelve una esquina viva por dentro. Una fresa es REDONDA: una caja dibujada cuadrada sale con las cuatro esquinas
# redondeadas del radio de la fresa, y entonces una espiga cuadrada no entra. El alivio saca ese material de más:
#   hueso-de-perro: un círculo del diámetro de la fresa en el vértice, mordiendo hacia la diagonal. El clásico.
#   ratonera:       el mismo círculo pero corrido a un lado, cuando el hueso de perro se vería desde afuera.
#   en-t:           se alarga la caja en el sentido de la espiga; no se ve y no debilita el canto.
#   ninguno:        la esquina queda redondeada a propósito, porque ahí no entra ninguna pieza.
# `ui/motor/fresas.js` bloquea una operación con esquinas vivas que no declare su alivio: es el error que no se ve en el dibujo
# y aparece cuando la pieza ya está cortada y no entra.
ALIVIOS = ("hueso-de-perro", "ratonera", "en-t", "ninguno")

# Operaciones de maquinado: el tipo y, por campo, su rango (mín, máx) o la lista de valores que acepta.
# profundidad y pasada en mm; pasada es cuánto baja la fresa en cada vuelta.
OPERACIONES = {
    "contorno":   {"profundidad": (0.1, 60), "pasada": (0.1, 20), "lado": ("fuera", "dentro", "encima"),
                   "puentes": (0, 12), "rampa": (0, 60), "alivio": ALIVIOS},
    "cajera":     {"profundidad": (0.1, 60), "pasada": (0.1, 20), "solape": (0.1, 0.9), "alivio": ALIVIOS},
    "ranura":     {"profundidad": (0.1, 60), "pasada": (0.1, 20), "alivio": ALIVIOS},
    "taladro":    {"profundidad": (0.1, 60)},
    "grabado":    {"profundidad": (0.1, 5), "pasada": (0.1, 5)},
    "avellanado": {"profundidad": (0.1, 20)},
    "v-carve":    {"profundidad": (0.1, 20), "pasada": (0.1, 10)},
}
# Las operaciones que necesitan un recorrido propio, además del contorno de la pieza.
CON_RUTA = ("cajera", "ranura")
CON_PUNTOS = ("taladro", "avellanado")

# Comandos de contorno y cuántos números lleva cada uno. Es el subconjunto de SVG que la fresa sabe seguir.
COMANDOS = {"M": 2, "L": 2, "C": 6, "Q": 4, "A": 7, "Z": 0}

MM = (-5000.0, 5000.0)          # ninguna pieza de una router pasa de 5 metros
MAX_PIEZAS = 200
MAX_OPERACIONES = 40
MAX_PUNTOS = 4000               # por contorno
MAX_HUECOS = 60
MAX_PASOS = 60
MAX_PARAMETROS = 24
MAX_ETIQUETAS = 12
ID = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")
# El id de una fresa es «familia-diámetro», y el diámetro puede traer decimal: 1/8" y 1/4" son 3,175 y 6,35 mm, y son los dos
# vástagos de casi toda fresa de router. La familia tiene que EXISTIR: con un patrón suelto, «laser-100» pasaba el formato y la
# receta llegaba nombrando una fresa que no existe. La lista es la misma de ui/motor/fresas.js → FAMILIAS, y pruebas/test_app.py
# revisa que las dos digan lo mismo.
FAMILIAS_FRESA = ("recta", "espiral-arriba", "espiral-abajo", "compresion", "o-flute", "ball", "v", "grabador",
                  "broca", "avellanador")
FRESA = re.compile("(" + "|".join(FAMILIAS_FRESA) + r")-\d+(\.\d+)?")
NOMBRE = re.compile(r"[a-z][a-z0-9_]*")
RAROS = re.compile(r"[<>{}\\`\x00-\x1f\x7f  ]")


def _textos(o, maximo):
    """{"es": "…", "en": "…"}: «es» obligatorio, claves ISO, sin caracteres raros y con tope de largo."""
    return (isinstance(o, dict) and o and isinstance(o.get("es"), str)
            and all(isinstance(k, str) and re.fullmatch(r"[a-z]{2}(-[A-Z]{2})?", k)
                    and isinstance(v, str) and 0 < len(v) <= maximo and not RAROS.search(v)
                    for k, v in o.items()))


def _numero(x, rango):
    """Un número de verdad dentro del rango. True y False son int en Python: no pasan."""
    if isinstance(x, bool) or not isinstance(x, (int, float)):
        return False
    if x != x or x in (float("inf"), float("-inf")):        # NaN e infinitos
        return False
    return rango[0] <= x <= rango[1]


def _punto(p):
    return isinstance(p, list) and len(p) == 2 and all(_numero(c, MM) for c in p)


def _contorno(c, donde, e):
    """Lista de comandos cerrada: empieza en M, termina en Z, cada comando con sus números."""
    if not isinstance(c, list) or not (2 <= len(c) <= MAX_PUNTOS):
        e.append(f"{donde}: contorno")
        return
    for i, cm in enumerate(c):
        if not isinstance(cm, list) or not cm or not isinstance(cm[0], str) or cm[0] not in COMANDOS:
            e.append(f"{donde}: comando {i}")
            return
        if len(cm) - 1 != COMANDOS[cm[0]] or not all(_numero(n, MM) for n in cm[1:]):
            e.append(f"{donde}: comando {i} ({cm[0]})")
            return
        if (i == 0) != (cm[0] == "M"):
            e.append(f"{donde}: comando {i} ({cm[0]}): el contorno empieza con M y solo ahí")
            return
    if c[-1][0] != "Z":
        e.append(f"{donde}: el contorno no cierra (le falta Z)")


def _operacion(o, donde, e):
    if not isinstance(o, dict):
        e.append(f"{donde}: no es un objeto")
        return
    tipo = o.get("tipo")
    if tipo not in OPERACIONES:
        e.append(f"{donde}: tipo")
        return
    campos = OPERACIONES[tipo]
    extra = {"ruta"} if tipo in CON_RUTA else {"puntos"} if tipo in CON_PUNTOS else set()
    permitidos = {"tipo", "fresa"} | set(campos) | extra
    for k in o:
        if k not in permitidos:
            e.append(f"{donde}: campo que no corresponde a «{tipo}»: {k}")
    if not isinstance(o.get("fresa"), str) or not re.fullmatch(FRESA, o.get("fresa") or "") or len(o["fresa"]) > 60:
        e.append(f"{donde}: fresa")
    for campo, regla in campos.items():
        if campo not in o:
            continue                                    # cada operación trae lo que necesita; el host pone el resto
        v = o[campo]
        if isinstance(regla, tuple) and regla and isinstance(regla[0], str):
            if v not in regla:
                e.append(f"{donde}: {campo}")
        elif not _numero(v, regla):
            e.append(f"{donde}: {campo}")
    if "profundidad" in campos and "profundidad" not in o:
        e.append(f"{donde}: falta profundidad")
    if tipo in CON_RUTA:
        r = o.get("ruta")
        if not isinstance(r, list) or not (2 <= len(r) <= MAX_PUNTOS) or not all(_punto(p) for p in r):
            e.append(f"{donde}: ruta")
    if tipo in CON_PUNTOS:
        p = o.get("puntos")
        if not isinstance(p, list) or not (1 <= len(p) <= MAX_PUNTOS) or not all(_punto(q) for q in p):
            e.append(f"{donde}: puntos")


def _pieza(p, donde, e, vistos):
    if not isinstance(p, dict):
        e.append(f"{donde}: no es un objeto")
        return
    for k in p:
        if k not in {"id", "cantidad", "contorno", "huecos", "operaciones"}:
            e.append(f"{donde}: campo desconocido: {k}")
    pid = p.get("id")
    if not isinstance(pid, str) or not re.fullmatch(ID, pid) or len(pid) > 60:
        e.append(f"{donde}: id")
    elif pid in vistos:
        e.append(f"{donde}: id repetido: {pid}")
    else:
        vistos.add(pid)
    if not _numero(p.get("cantidad"), (1, 200)) or int(p["cantidad"]) != p["cantidad"]:
        e.append(f"{donde}: cantidad")
    _contorno(p.get("contorno"), donde, e)
    h = p.get("huecos")
    if h is not None:
        if not isinstance(h, list) or len(h) > MAX_HUECOS:
            e.append(f"{donde}: huecos")
        else:
            for i, c in enumerate(h):
                _contorno(c, f"{donde} → hueco {i}", e)
    ops = p.get("operaciones")
    if not isinstance(ops, list) or not (1 <= len(ops) <= MAX_OPERACIONES):
        e.append(f"{donde}: operaciones")
    else:
        for i, o in enumerate(ops):
            _operacion(o, f"{donde} → operación {i}", e)


def validar(r):
    """Lista de problemas (vacía si la receta sirve). Nunca lanza: una receta rara es una receta mala."""
    if not isinstance(r, dict):
        return ["no es un objeto"]
    e = [f"campo desconocido: {k}" for k in r if k not in CAMPOS]

    if r.get("formato") not in FORMATOS_LEIDOS or isinstance(r.get("formato"), bool):
        e.append("formato")
    if not isinstance(r.get("id"), str) or not re.fullmatch(ID, r.get("id") or "") or len(r["id"]) > 60:
        e.append("id")
    # Una receta del formato 1 se valida con los valores que tenía ese formato: lo que ya está en disco no se vuelve inválido.
    if r.get("categoria") not in (CATEGORIAS_1 if r.get("formato") == 1 else CATEGORIAS):
        e.append("categoria")
    if r.get("estilo") is not None and r.get("estilo") not in ESTILOS:
        e.append("estilo")
    if not _textos(r.get("nombre"), 80):
        e.append("nombre")
    if not _textos(r.get("descripcion"), 200):
        e.append("descripcion")

    m = r.get("material")
    if not isinstance(m, dict) or set(m) - {"tipo", "grueso", "plancha"}:
        e.append("material")
    else:
        if m.get("tipo") not in MATERIALES:
            e.append("material.tipo")
        if not _numero(m.get("grueso"), (0.5, 100)):
            e.append("material.grueso")
        pl = m.get("plancha")
        if not isinstance(pl, list) or len(pl) != 2 or not all(_numero(x, (10, 5000)) for x in pl):
            e.append("material.plancha")

    if r.get("union") not in UNIONES:
        e.append("union")

    p = r.get("parametros")
    if not isinstance(p, dict) or len(p) > MAX_PARAMETROS:
        e.append("parametros")
    else:
        for k, v in p.items():
            if not isinstance(k, str) or not re.fullmatch(NOMBRE, k) or len(k) > 40 or not _numero(v, MM):
                e.append(f"parametros.{k if isinstance(k, str) else '?'}")

    piezas = r.get("piezas")
    ids = set()
    if not isinstance(piezas, list) or not (1 <= len(piezas) <= MAX_PIEZAS):
        e.append("piezas")
    else:
        for i, x in enumerate(piezas):
            _pieza(x, f"piezas[{i}]", e, ids)

    cuantas = {}
    if isinstance(piezas, list):
        for x in piezas:
            if isinstance(x, dict) and isinstance(x.get("id"), str) and _numero(x.get("cantidad"), (1, 200)):
                cuantas[x["id"]] = int(x["cantidad"])

    ens = r.get("ensamble")
    if not isinstance(ens, list) or not (1 <= len(ens) <= MAX_PIEZAS * 4):
        e.append("ensamble")
    else:
        puestas = set()
        for i, x in enumerate(ens):
            donde = f"ensamble[{i}]"
            if not isinstance(x, dict) or set(x) - {"pieza", "copia", "pos", "rot", "explota"}:
                e.append(f"{donde}: campos")
                continue
            if x.get("pieza") not in cuantas:
                e.append(f"{donde}: pieza desconocida: {x.get('pieza')}")
            elif not _numero(x.get("copia"), (0, 199)) or int(x["copia"]) != x["copia"] \
                    or x["copia"] >= cuantas[x["pieza"]]:
                e.append(f"{donde}: copia")
            else:
                clave = (x["pieza"], int(x["copia"]))
                if clave in puestas:
                    e.append(f"{donde}: esa copia ya estaba puesta")
                puestas.add(clave)
            for campo, rango in (("pos", MM), ("rot", (-360.0, 360.0)), ("explota", MM)):
                v = x.get(campo)
                if campo == "explota" and v is None:
                    continue                             # sin explota, la pieza se queda en su sitio
                if not isinstance(v, list) or len(v) != 3 or not all(_numero(c, rango) for c in v):
                    e.append(f"{donde}: {campo}")
        if not e and cuantas:
            faltan = sum(cuantas.values()) - len(puestas)
            if faltan == 1:
                e.append("ensamble: falta una copia por poner")
            elif faltan:
                e.append(f"ensamble: faltan {faltan} copias por poner")

    arm = r.get("armado")
    if arm is not None:
        if not isinstance(arm, list) or len(arm) > MAX_PASOS:
            e.append("armado")
        else:
            for i, x in enumerate(arm):
                donde = f"armado[{i}]"
                if not isinstance(x, dict) or set(x) - {"paso", "texto", "piezas"}:
                    e.append(f"{donde}: campos")
                    continue
                if not _numero(x.get("paso"), (1, MAX_PASOS)) or int(x["paso"]) != x["paso"]:
                    e.append(f"{donde}: paso")
                if not _textos(x.get("texto"), 300):
                    e.append(f"{donde}: texto")
                pz = x.get("piezas")
                if pz is not None and (not isinstance(pz, list) or len(pz) > MAX_PIEZAS
                                       or not all(y in cuantas for y in pz)):
                    e.append(f"{donde}: piezas")

    a = r.get("autor")
    if a is not None and (not isinstance(a, str) or not (0 < len(a) <= 60) or RAROS.search(a)):
        e.append("autor")
    et = r.get("etiquetas")
    if et is not None and (not isinstance(et, list) or len(et) > MAX_ETIQUETAS
                           or not all(isinstance(x, str) and re.fullmatch(ID, x) and len(x) <= 40 for x in et)):
        e.append("etiquetas")

    return e


def migrar(r):
    """Sube una receta del formato 1 al de ahora. Devuelve una copia; una receta que ya está al día se devuelve igual.

    Del 1 al 2: «categoria» pasó de ser la familia a ser el tipo de objeto. Lo que no se puede saber del JSON viejo no se
    inventa: una «categoria: mueble» queda en «mueble», que es un tipo válido y, a propósito, el que menos peso supone.
    """
    if not isinstance(r, dict) or r.get("formato") == FORMATO:
        return r
    n = dict(r)
    if n.get("formato") == 1:
        n["formato"] = 2
        if n.get("categoria") not in CATEGORIAS:
            n["categoria"] = "decoracion"
    return n


def estilo_de(id):
    """Las propiedades de un estilo, o None. Para la ficha del proyecto y para el pedido a la IA."""
    return ESTILOS.get(id)


def validar_receta(r):
    """El nombre que usa app.json → catalogo.tipos.recetas.funcion."""
    return validar(r)


def contrato():
    """El formato en palabras, para ponerlo en el pedido a la IA.

    Se arma con las MISMAS constantes que valida `validar`: si se agrega un material, una unión o una operación, lo que la IA lee
    cambia solo. Un texto escrito a mano se separaría del validador al primer cambio, y la IA empezaría a proponer cosas que la
    app rechaza sin saber por qué.
    """
    ops = []
    for tipo, campos in OPERACIONES.items():
        partes = []
        for campo, regla in campos.items():
            if isinstance(regla, tuple) and regla and isinstance(regla[0], str):
                partes.append(f"{campo}: uno de {', '.join(regla)}")
            else:
                partes.append(f"{campo}: de {_corto(regla[0])} a {_corto(regla[1])}")
        if tipo in CON_RUTA:
            partes.append("ruta: lista de puntos [x, y] (obligatoria)")
        if tipo in CON_PUNTOS:
            partes.append("puntos: lista de puntos [x, y] (obligatoria)")
        ops.append(f"  - {tipo}: " + "; ".join(partes))
    comandos = ", ".join(f"{k} ({v} números)" for k, v in COMANDOS.items())
    return f"""Una receta es un objeto JSON con estos campos y nada más: {', '.join(sorted(CAMPOS))}.

  formato: {FORMATO} (siempre este número).
  id: minúsculas, números y guiones, hasta 60 caracteres. Ejemplo: "repisa-flotante".
  categoria: el tipo de objeto, una de {', '.join(CATEGORIAS)}. No es solo para buscarlo: de aquí
             sale cuánto peso tiene que aguantar, así que un asiento va como silla, banco o piso.
  estilo: opcional, uno de {', '.join(sorted(ESTILOS))}. Si lo eliges, respeta sus propiedades:
{_estilos_en_palabras()}
  nombre: {{"es": "…", "en": "…"}}, hasta 80 caracteres. «es» es obligatorio.
  descripcion: {{"es": "…", "en": "…"}}, hasta 200 caracteres.
  material: {{"tipo": uno de {', '.join(MATERIALES)}, "grueso": de 0,5 a 100 mm,
              "plancha": [ancho, largo] en mm, de 10 a 5000}}.
  union: una de {', '.join(UNIONES)}.
  parametros: las medidas que la persona puede mover, en milímetros. Nombres en minúsculas sin tildes
              (ancho, alto, fondo, largo…), hasta {MAX_PARAMETROS}.
  piezas: de 1 a {MAX_PIEZAS}. Cada una:
    id (minúsculas y guiones), cantidad (1 a 200, cuántas se cortan iguales),
    contorno: lista de comandos tipo SVG, en milímetros, vista desde arriba. Empieza con M y solo ahí,
              termina con ["Z"]. Comandos: {comandos}.
    huecos: lista de contornos cerrados que se vacían dentro de la pieza (hasta {MAX_HUECOS}). Opcional.
    operaciones: de 1 a {MAX_OPERACIONES}, cada una con "tipo", "fresa" (un id como recta-6, recta-3,
                 broca-4, v-60) y sus campos:
{chr(10).join(ops)}
  ensamble: dónde va cada copia de cada pieza, una entrada por copia (si cantidad es 2, van copia 0 y 1).
            {{"pieza": id, "copia": 0, "pos": [x, y, z] en mm, "rot": [x, y, z] en grados,
              "explota": [x, y, z] en mm: hacia dónde se separa en la vista explosionada}}.
  armado: los pasos, en palabras de persona. {{"paso": 1, "texto": {{"es": "…"}}, "piezas": [ids]}}. Hasta {MAX_PASOS}.
  autor, etiquetas: opcionales.

Reglas que la app revisa y que hacen que una receta se rechace entera:
  · Todo en milímetros reales. Ninguna medida pasa de 5000 mm.
  · Cada contorno cierra con ["Z"] y encierra área: nada de líneas sueltas.
  · Cada hueco cae DENTRO del contorno de su pieza y no se pisa con otro hueco.
  · Ninguna pieza es más grande que la plancha.
  · Cada copia declarada en «cantidad» aparece en «ensamble», ni una de más ni una de menos.
  · Las piezas tienen que encajar de verdad: cada caja o ranura recibe la espiga o lengüeta de otra pieza,
    con la rotación y la posición del ensamble puestas. Una caja que no recibe nada es un error.
  · El grueso de la ranura o la caja es el grueso del material, para que la otra pieza entre.
  · Las esquinas internas de un encaje necesitan alivio (hueso de perro): una fresa redonda no hace una
    esquina en ángulo recto.
  · Una receta es SOLO datos: nunca código, rutas de archivo, órdenes ni código G."""


def _estilos_en_palabras():
    """Los estilos y sus propiedades, para el pedido a la IA. Sale de ESTILOS, así que no se separa de lo que valida."""
    ls = []
    for id, p in sorted(ESTILOS.items()):
        ls.append(f"    - {id}: esquinas de {_corto(p['radio'][0])} a {_corto(p['radio'][1])} mm; patas {p['patas']}; "
                  f"canto {p['canto']}; en {', '.join(p['materiales'])}; "
                  f"el encaje {'se ve a propósito' if p['junta'] else 'no se ve'}. {p['dice']['es']}")
    return chr(10).join(ls)


def _corto(x):
    """Un número como se lee: 0,1 en vez de 0.1; 60 en vez de 60.0."""
    return (f"{x:g}").replace(".", ",")
