#!/usr/bin/env python3
"""Genera las recetas de ejemplo de Talla en recetas/. Solo biblioteca estándar.

  python3 herramientas/recetas_ejemplo.py            # escribe recetas/*.json
  python3 herramientas/recetas_ejemplo.py --revisar   # no escribe: falla si lo del disco no está al día (lo usa el CI)

Las coordenadas NO se escriben a mano: se calculan, porque un encaje mal medido no se ve en el JSON y sí en la madera. Cada
espiga de una pieza tiene su caja del mismo tamaño y en el mismo lugar en la pieza que la recibe, y pruebas/test_app.py lo
comprueba. Aquí vive el primer trozo de la biblioteca de uniones: `lenguetas` y `cajas_de`.
"""
import json
import os
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "bin"))
import receta_formato  # noqa: E402


def fresa_para(pedidos):
    """La fresa que elige el motor para cada pedido, preguntándole a `ui/motor/fresas.js` por `herramientas/fresa_para.mjs`.

    No se elige aquí a propósito. El saber de fresas (qué forma sirve en qué material, qué aprieta la tuerca de la máquina, qué
    avance aguanta el pórtico) vive en UN lugar, y es el mismo que la app usa para revisar. Si el generador eligiera por su
    cuenta, las recetas de ejemplo dirían una fresa, la app recomendaría otra, y nadie se enteraría hasta que alguien cortara.
    Necesita node, que es lo mismo que necesitan las pruebas; es una herramienta de desarrollo, no la app.
    """
    r = subprocess.run(["node", os.path.join(RAIZ, "herramientas", "fresa_para.mjs"), json.dumps(pedidos)],
                       capture_output=True, text=True, cwd=RAIZ, timeout=60)
    if r.returncode != 0:
        raise SystemExit("no pude preguntarle al motor por la fresa (hace falta node):\n" + (r.stderr or "").strip())
    return json.loads(r.stdout)


def corte(material, grueso, operacion, **mas):
    """Los campos de fresa, profundidad y pasada de una operación, elegidos por el motor."""
    f = fresa_para([dict(material=material, operacion=operacion, profundidad=grueso, grueso=grueso, **mas)])[0]
    if not f:
        raise SystemExit(f"el motor no encontró fresa para {operacion} en {material}")
    return {"fresa": f["fresa"], "profundidad": grueso, "pasada": f["pasada"]}


def rect(ancho, alto, x=0.0, y=0.0):
    """Contorno de un rectángulo, antihorario."""
    return [["M", x, y], ["L", x + ancho, y], ["L", x + ancho, y + alto], ["L", x, y + alto], ["Z"]]


def mover(contorno, dx, dy):
    """El mismo contorno, corrido. Solo para contornos de tramos rectos (M, L, Z), que es lo que arma `rect`."""
    return [[c[0], c[1] + dx, c[2] + dy] if len(c) == 3 else list(c) for c in contorno]


def tramos(largo, cuantos, ancho, desde=0.0):
    """Centros de `cuantos` tramos de `ancho`, repartidos a lo largo de `largo` desde `desde`. Devuelve [(desde, hasta)].

    `desde` sirve para dejar libre una banda del borde: en el banco, las espigas del lateral tienen que esquivar los faldones.
    """
    paso = largo / cuantos
    return [(desde + paso * (i + 0.5) - ancho / 2, desde + paso * (i + 0.5) + ancho / 2) for i in range(cuantos)]


def vaciar(huecos, grueso, material="mdf", alivio="hueso-de-perro", c=None):
    """Una cajera POR HUECO, con el recorrido por el eje largo del hueco y metido el radio de la fresa.

    Esto parece un detalle y no lo es. Un solo recorrido recto que pase por varios huecos corta también el macizo que había
    entre ellos: la pieza sale con una ranura abierta de lado a lado y los huecos quedan unidos en uno. No se ve en el JSON ni
    en el dibujo de la pieza, porque los huecos dicen una cosa y el recorrido corta otra. `ui/motor/armable.js` lo rechaza.

    El recorrido es la guía, no el barrido completo: con `solape`, el código G la ensancha hasta el borde del hueco.

    El `alivio` es la otra mitad del asunto: una fresa es redonda y deja las cuatro esquinas del hueco con su radio, así que una
    espiga cuadrada no entra. Con «hueso-de-perro» el código G saca ese material de más en el vértice.
    """
    # `c` (fresa, profundidad y pasada) viene dado cuando la caja es para una pieza de otro material (ver `lampara_de_mesa`).
    c = c or corte(material, grueso, "cajera", ancho=min(_lado(h) for h in huecos) if huecos else grueso)
    r = (globals().get("_RADIO") or {}).get(c["fresa"]) or _radio_de(c["fresa"])
    ops = []
    for h in huecos:
        xs = [c[1] for c in h if len(c) > 2]
        ys = [c[2] for c in h if len(c) > 2]
        x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        if (x1 - x0) >= (y1 - y0):
            ruta = [[x0 + r, (y0 + y1) / 2], [x1 - r, (y0 + y1) / 2]]
        else:
            ruta = [[(x0 + x1) / 2, y0 + r], [(x0 + x1) / 2, y1 - r]]
        ops.append({**c, "tipo": "cajera", "solape": 0.45, "alivio": alivio, "ruta": ruta})
    return ops


def redondo(cx, cy, d):
    """El contorno de un agujero redondo de diámetro `d`: dos medios arcos."""
    r = d / 2
    return [["M", cx + r, cy], ["A", r, r, 0, 1, 1, cx - r, cy], ["A", r, r, 0, 1, 1, cx + r, cy], ["Z"]]


def vaciar_redondos(agujeros, grueso, material):
    """Una cajera por agujero redondo [(cx, cy, d)]: la guía es un tramo corto por el centro y `solape` la abre hasta el borde.

    Va aparte de `vaciar` por dos razones. Esa función saca la caja del hueco de sus puntos, y en un arco los primeros números
    son el radio, no un punto. Y un agujero redondo no lleva alivio: ahí no entra ninguna esquina.
    """
    ops = []
    for cx, cy, d in agujeros:
        c = corte(material, grueso, "cajera", ancho=d)
        r = _radio_de(c["fresa"])
        ops.append({**c, "tipo": "cajera", "solape": 0.45, "alivio": "ninguno", "ruta": [[cx - (d / 2 - r), cy], [cx + (d / 2 - r), cy]]})
    return ops


def _lado(h):
    """El lado más angosto de un hueco: por ahí tiene que pasar la fresa."""
    xs = [c[1] for c in h if len(c) > 2]
    ys = [c[2] for c in h if len(c) > 2]
    return min(max(xs) - min(xs), max(ys) - min(ys))


def _radio_de(id):
    """El radio de una fresa, de su id. Solo para meter el recorrido dentro del hueco."""
    return float(id.rsplit("-", 1)[1]) / 2


def lenguetas(ancho, alto, cuantas, ancho_lengueta, largo, arriba=False, banda=None):
    """Rectángulo de ancho×alto con lengüetas que salen de un borde, hacia afuera.

    Con arriba=False salen del borde de abajo (y negativo): la pieza se para sobre otra, como los lados de una caja en su base.
    Con arriba=True salen del borde de arriba (y > alto): la pieza queda abajo y sus espigas cruzan la de encima, como los
    laterales de un banco en el asiento.

    Con banda=(desde, largo) las lengüetas se reparten solo en ese tramo del borde, y el resto queda libre.

    Devuelve (contorno, tramos), y los tramos sirven para que `cajas_de` abra las cajas que reciben estas lengüetas.
    """
    ls = tramos(banda[1] if banda else ancho, cuantas, ancho_lengueta, banda[0] if banda else 0.0)
    c = [["M", 0.0, 0.0]]
    if arriba:
        # Borde de abajo recto, sube por la derecha, y los dientes salen al cruzar el borde de arriba, de derecha a izquierda.
        c.append(["L", ancho, 0.0])
        c.append(["L", ancho, alto])
        for desde, hasta in reversed(ls):
            c.append(["L", hasta, alto])
            c.append(["L", hasta, alto + largo])
            c.append(["L", desde, alto + largo])
            c.append(["L", desde, alto])
        c.append(["L", 0.0, alto])
    else:
        # Los dientes bajan al recorrer el borde de abajo, de izquierda a derecha.
        for desde, hasta in ls:
            c.append(["L", desde, 0.0])
            c.append(["L", desde, -largo])
            c.append(["L", hasta, -largo])
            c.append(["L", hasta, 0.0])
        c.append(["L", ancho, 0.0])
        c.append(["L", ancho, alto])
        c.append(["L", 0.0, alto])
    c.append(["Z"])
    return c, ls


def lado_con_dedos(ancho, alto, cuantas, ancho_lengueta, largo, dedos, x_propio, x_ajeno, primero):
    """Un lado de caja: lengüetas abajo, para la base, y dedos en los dos cantos, para trabarse con el lado vecino.

    El alto se reparte en `dedos` tramos iguales. En un tramo propio el lado llega hasta la esquina; en uno ajeno le deja el
    lugar al dedo del vecino. `x_propio` y `x_ajeno` son la x del canto izquierdo en cada caso (el derecho es su espejo), y
    `primero` dice si el tramo de abajo es propio. Dos lados que se juntan en una esquina llevan `primero` opuesto: lo que uno
    deja, el otro lo llena. Eso es lo que revisa pruebas/recetas.mjs, punto por punto.

    Devuelve (contorno, tramos de las lengüetas), como `lenguetas`.
    """
    ls = tramos(ancho, cuantas, ancho_lengueta)
    paso = alto / dedos
    x_de = lambda k: x_propio if (k % 2 == 0) == primero else x_ajeno       # noqa: E731
    c = [["M", x_de(0), 0.0]]
    for desde, hasta in ls:                                 # las lengüetas bajan al recorrer el borde de abajo
        c += [["L", desde, 0.0], ["L", desde, -largo], ["L", hasta, -largo], ["L", hasta, 0.0]]
    c.append(["L", ancho - x_de(0), 0.0])
    for k in range(dedos):                                  # el canto derecho, subiendo
        c.append(["L", ancho - x_de(k), paso * (k + 1)])
        if k + 1 < dedos:
            c.append(["L", ancho - x_de(k + 1), paso * (k + 1)])
    c.append(["L", x_de(dedos - 1), alto])
    for k in range(dedos - 1, 0, -1):                       # el canto izquierdo, bajando
        c.append(["L", x_de(k), paso * k])
        c.append(["L", x_de(k - 1), paso * k])
    c.append(["Z"])
    return c, ls


def cajas_de(ls, largo, eje, fijo0, corrimiento=0.0):
    """Las cajas (huecos) que reciben esas lengüetas, en la pieza que las recibe.

    eje "x": la caja mide `largo` en x (desde fijo0) y el ancho de la lengüeta en y.
    eje "y": al revés.
    """
    hs = []
    for desde, hasta in ls:
        a, b = desde + corrimiento, hasta + corrimiento
        if eje == "y":
            hs.append(rect(largo, b - a, fijo0, a))
        else:
            hs.append(rect(b - a, largo, a, fijo0))
    return hs


def numero_casa():
    """Lo más simple que corta de verdad: dos dígitos de PVC con su agujero para el tornillo."""
    MATERIAL = "pvc"
    alto, ancho, grueso = 150.0, 80.0, 10.0
    # Un «0»: el contorno de afuera y el hueco de adentro, los dos con las esquinas redondeadas con arcos.
    r = 18.0
    fuera = [
        ["M", r, 0.0], ["L", ancho - r, 0.0], ["A", r, r, 0, 0, 1, ancho, r],
        ["L", ancho, alto - r], ["A", r, r, 0, 0, 1, ancho - r, alto],
        ["L", r, alto], ["A", r, r, 0, 0, 1, 0.0, alto - r],
        ["L", 0.0, r], ["A", r, r, 0, 0, 1, r, 0.0], ["Z"],
    ]
    g, ri = 18.0, 8.0
    dentro = [
        ["M", g + ri, g], ["L", ancho - g - ri, g], ["A", ri, ri, 0, 0, 1, ancho - g, g + ri],
        ["L", ancho - g, alto - g - ri], ["A", ri, ri, 0, 0, 1, ancho - g - ri, alto - g],
        ["L", g + ri, alto - g], ["A", ri, ri, 0, 0, 1, g, alto - g - ri],
        ["L", g, g + ri], ["A", ri, ri, 0, 0, 1, g + ri, g], ["Z"],
    ]
    return {
        "formato": 2, "id": "numero-casa", "categoria": "letrero", "estilo": "mid-century",
        "nombre": {"es": "Número de casa", "en": "House number"},
        "descripcion": {"es": "Dos dígitos de 15 cm para la reja, en PVC espumado de 10 mm.",
                        "en": "Two 15 cm digits for the gate, in 10 mm foam PVC."},
        "material": {"tipo": MATERIAL, "grueso": grueso, "plancha": [1220.0, 2440.0]},
        "union": "pegado",
        "parametros": {"alto": alto, "ancho": ancho, "separacion": 20.0},
        "piezas": [{
            "id": "digito", "cantidad": 2,
            "contorno": fuera, "huecos": [dentro],
            "operaciones": [
                {**corte(MATERIAL, grueso, "contorno"), "tipo": "contorno",
                 "lado": "fuera", "puentes": 4, "rampa": 20.0},
            ],
        }],
        "ensamble": [
            {"pieza": "digito", "copia": 0, "pos": [0.0, 0.0, 0.0], "rot": [0, 0, 0], "explota": [-70.0, 0.0, 40.0]},
            {"pieza": "digito", "copia": 1, "pos": [ancho + 20.0, 0.0, 0.0], "rot": [0, 0, 0], "explota": [70.0, 0.0, 40.0]},
        ],
        "armado": [
            {"paso": 1, "texto": {"es": "Lija el canto de los dos dígitos con grano 180.",
                                  "en": "Sand the edges of both digits with 180 grit."}, "piezas": ["digito"]},
            {"paso": 2, "texto": {"es": "Pégalos a la reja con cinta de doble contacto para exterior, separados 20 mm.",
                                  "en": "Stick them to the gate with outdoor double-sided tape, 20 mm apart."}},
        ],
        "etiquetas": ["facil", "primera-pieza"],
    }


def caja_sin_tornillos():
    """Una caja de 200×150×100 sin un solo tornillo: los lados se traban entre sí con dedos y se paran en las ranuras de la base.

    Los cuatro lados forman un marco. En cada esquina el alto se reparte en cinco dedos de 20 mm: tres son del lado largo y
    dos del corto, así que ninguno puede subir, bajar ni abrirse sin el otro. Antes los lados solo se tocaban: cada uno
    entraba en la base y nada los unía entre ellos.

    El orden de armado cambia con eso: los dedos entran de lado, así que primero se arma el marco y después se baja entero
    sobre la base. Un lado suelto ya no entra desde arriba si el vecino está puesto.
    """
    MATERIAL = "mdf"
    largo, fondo, alto, g = 200.0, 150.0, 100.0, 15.0
    corto = fondo - 2 * g                                 # los lados cortos van ENTRE los largos: 120 mm
    # La base sobresale `vuelo` por los cuatro lados. Sin él, cada ranura caía justo en el borde: eso ya no es una ranura sino
    # una muesca abierta, que no sujeta el lado hacia afuera, y como «hueco» pegado al borde no se puede dibujar ni cortar (la
    # base salía con un hoyo triangular en el 3D). Con el vuelo, cada ranura es cerrada y abraza su lengüeta por los cuatro lados.
    vuelo = 12.0

    dedos = 5                                              # 100 mm de alto: cinco dedos de 20
    # El largo es dueño del dedo de abajo y del de arriba; el corto llena los dos que quedan, saliendo `g` por cada canto.
    lado_largo, ls_largo = lado_con_dedos(largo, alto, 3, 40.0, g, dedos, 0.0, g, True)
    lado_corto, ls_corto = lado_con_dedos(corto, alto, 2, 40.0, g, dedos, -g, 0.0, False)

    # La base recibe las cuatro hileras de lengüetas. Medido desde la esquina de la base, los lados largos ocupan
    # y vuelo..vuelo+15 y lo mismo contra el otro borde.
    huecos = []
    huecos += [mover(h, vuelo, vuelo) for h in cajas_de(ls_largo, g, "x", 0.0)]              # lado largo de adelante
    huecos += [mover(h, vuelo, vuelo) for h in cajas_de(ls_largo, g, "x", fondo - g)]        # lado largo de atrás
    huecos += [mover(h, vuelo, vuelo) for h in cajas_de(ls_corto, g, "y", 0.0, g)]           # lado corto de la izquierda
    huecos += [mover(h, vuelo, vuelo) for h in cajas_de(ls_corto, g, "y", largo - g, g)]     # lado corto de la derecha

    # Entre dedo y dedo el contorno hace una esquina hacia adentro, y ahí entra el dedo cuadrado del vecino: lleva alivio.
    op = lambda puentes: [                                  # noqa: E731
        {**corte(MATERIAL, g, "contorno"), "tipo": "contorno",
         "lado": "fuera", "puentes": puentes, "rampa": 20.0, "alivio": "hueso-de-perro"},
    ]
    return {
        "formato": 2, "id": "caja-sin-tornillos", "categoria": "caja", "estilo": "japandi",
        "nombre": {"es": "Caja sin tornillos", "en": "Screwless box"},
        "descripcion": {"es": "Caja de 20×15×10 cm en MDF de 15 mm: los lados se traban con dedos en las esquinas y sus lengüetas entran en la base, que sobresale 12 mm.",
                        "en": "20×15×10 cm box in 15 mm MDF: the sides lock with finger joints at the corners and their tabs slot into the base, which sticks out 12 mm."},
        "material": {"tipo": MATERIAL, "grueso": g, "plancha": [1520.0, 2440.0]},
        "union": "ranura-y-lengueta",
        "parametros": {"largo": largo, "fondo": fondo, "alto": alto},
        "piezas": [
            {"id": "base", "cantidad": 1, "contorno": rect(largo + 2 * vuelo, fondo + 2 * vuelo), "huecos": huecos,
             "operaciones": vaciar(huecos, g, MATERIAL) + [
                 {**corte(MATERIAL, g, "contorno"), "tipo": "contorno",
                  "lado": "fuera", "puentes": 6, "rampa": 20.0},
             ]},
            {"id": "lado-largo", "cantidad": 2, "contorno": lado_largo, "operaciones": op(5)},
            {"id": "lado-corto", "cantidad": 2, "contorno": lado_corto, "operaciones": op(4)},
        ],
        "ensamble": [
            {"pieza": "base", "copia": 0, "pos": [0.0, 0.0, 0.0], "rot": [0, 0, 0], "explota": [0.0, 0.0, -140.0]},
            # rot (90,0,0) para el lado largo: el rectángulo local pasa al plano XZ y la lengüeta baja a la base.
            {"pieza": "lado-largo", "copia": 0, "pos": [vuelo, vuelo + g, g], "rot": [90, 0, 0], "explota": [0.0, -170.0, 0.0]},
            {"pieza": "lado-largo", "copia": 1, "pos": [vuelo, vuelo + fondo, g], "rot": [90, 0, 0], "explota": [0.0, 170.0, 0.0]},
            # rot (90,0,90) para el corto: queda en el plano YZ.
            {"pieza": "lado-corto", "copia": 0, "pos": [vuelo, vuelo + g, g], "rot": [90, 0, 90], "explota": [-200.0, 0.0, 0.0]},
            {"pieza": "lado-corto", "copia": 1, "pos": [vuelo + largo - g, vuelo + g, g], "rot": [90, 0, 90], "explota": [200.0, 0.0, 0.0]},
        ],
        "armado": [
            {"paso": 1, "texto": {"es": "Arma el marco: mete los dedos de los dos lados cortos entre los dedos de los lados largos. Entran de lado.",
                                  "en": "Build the frame: slide the fingers of both short sides between the fingers of the long sides. They go in sideways."},
             "piezas": ["lado-largo", "lado-corto"]},
            {"paso": 2, "texto": {"es": "Pon la base en la mesa con las ranuras hacia arriba y baja el marco entero: las lengüetas entran todas juntas. Si cuesta, lija la lengüeta.",
                                  "en": "Lay the base on the table, slots facing up, and lower the whole frame: all the tabs go in together. Sand a tab if it is tight."},
             "piezas": ["base"]},
            {"paso": 3, "texto": {"es": "Si quieres que quede fija, pon cola en los dedos y en las lengüetas antes de armar.",
                                  "en": "For a permanent box, glue the fingers and the tabs before assembling."}},
        ],
        "etiquetas": ["sin-tornillos", "encaje", "dedos"],
    }


def banco_nordico():
    """Un banco de 860×300×450 que aguanta a una persona sentada. Esa última parte es casi todo el diseño.

    Un asiento de 860 mm en MDF de 15 mm, apoyado solo en sus dos laterales, se hunde 33 mm con 100 kg al medio y llega a
    17,5 MPa cuando el MDF se rompe a los 20: se parte el día que alguien se siente fuerte. No es un problema de encaje, y por
    eso ni el formato ni `armable.js` lo veían; lo mide `ui/motor/resiste.js`.

    La solución no es MDF más gruesa (haría falta de 28 mm, que no se vende en plancha) ni acortar el banco a 56 cm: son dos
    faldones de canto bajo el asiento, encajados en los laterales y cosidos al asiento con espigas que cruzan. Un faldón de
    15 × 100 de canto aporta quince veces más que el asiento acostado. Con eso se hunde 1 mm y trabaja a 3,4 MPa.

    Mide 860 y no 900 por la máquina: la fresa pasa por fuera de la pieza y necesita 10 mm por lado, así que en una 6090
    nominal (600 × 900 de superficie de corte) la pieza más larga que cabe es de 880. Un ejemplo que la app misma no puede
    pasar a código no es ejemplo (`ui/motor/corte.js` lo dijo).
    """
    MATERIAL = "mdf"
    largo, fondo, alto, g = 860.0, 300.0, 450.0, 15.0
    alto_lateral = alto - g                                # el asiento aporta su grueso
    x_izq, x_der = 60.0, largo - 60.0 - g                  # los laterales, 60 mm metidos de cada punta

    # Los faldones: de canto, bajo el asiento, a lo largo de todo el banco. y_a es donde empieza cada uno en el fondo.
    alto_faldon, y_faldon, espiga_faldon = 100.0, (30.0, 255.0), 25.0
    z_faldon = alto_lateral - alto_faldon                  # su cara de abajo: 335 mm del suelo
    largo_faldon = (x_der - (x_izq + g)) + 2 * espiga_faldon   # 750 entre laterales, más la espiga que los cruza
    x_faldon = x_izq + g - espiga_faldon                   # empieza 10 mm antes del lateral: la espiga asoma y se ve

    # Las espigas del lateral tienen que esquivar los faldones: se reparten solo entre el primero y el segundo.
    # Son DOS, no tres: en esa banda de 190 mm, tres espigas de 60 quedan a 3,3 mm una de otra, y una fresa de 6 mm no entra
    # en esa ranura (el lateral sale con un solo bloque de 186 mm que no cabe en tres cajas). Lo encontró ui/motor/corte.js
    # al calcular el recorrido de verdad; dos espigas dejan 35 mm entre ellas.
    banda = (y_faldon[0] + g + 10.0, y_faldon[1] - y_faldon[0] - g - 20.0)
    lateral, ls = lenguetas(fondo, alto_lateral, 2, 60.0, g, arriba=True, banda=banda)

    # El faldón: rectángulo de canto con una espiga a cada punta (para cruzar el lateral) y tres arriba (para cruzar el asiento).
    ls_faldon = tramos(largo_faldon, 3, 60.0)
    alto_espiga = 50.0                                     # la espiga de la punta no llega al borde: deja material arriba
    y0e, y1e = (alto_faldon - alto_espiga) / 2, (alto_faldon + alto_espiga) / 2
    faldon = [["M", espiga_faldon, 0.0], ["L", largo_faldon - espiga_faldon, 0.0],
              ["L", largo_faldon - espiga_faldon, y0e], ["L", largo_faldon, y0e],
              ["L", largo_faldon, y1e], ["L", largo_faldon - espiga_faldon, y1e],
              ["L", largo_faldon - espiga_faldon, alto_faldon]]
    for desde, hasta in reversed(ls_faldon):               # las espigas de arriba, de derecha a izquierda
        faldon += [["L", hasta, alto_faldon], ["L", hasta, alto_faldon + g],
                   ["L", desde, alto_faldon + g], ["L", desde, alto_faldon]]
    faldon += [["L", espiga_faldon, alto_faldon], ["L", espiga_faldon, y1e], ["L", 0.0, y1e],
               ["L", 0.0, y0e], ["L", espiga_faldon, y0e], ["Z"]]

    # El asiento recibe las espigas de los dos laterales y las de los dos faldones.
    huecos = cajas_de(ls, g, "y", x_izq) + cajas_de(ls, g, "y", x_der)
    for y_a in y_faldon:
        huecos += [rect(hasta - desde, g, x_faldon + desde, y_a) for desde, hasta in ls_faldon]

    # El lateral recibe la espiga de cada faldón. En el lateral, su x local es el fondo del banco y su y local es la altura.
    huecos_lateral = [rect(g, alto_espiga, y_a, z_faldon + y0e) for y_a in y_faldon]

    return {
        "formato": 2, "id": "banco-nordico", "categoria": "banco", "estilo": "escandinavo",
        "nombre": {"es": "Banco nórdico", "en": "Nordic bench"},
        "descripcion": {"es": "Banco de 86 cm en MDF de 15 mm: dos faldones lo hacen aguantar y las espigas quedan a la vista.",
                        "en": "86 cm bench in 15 mm MDF: two aprons carry the load and the tenons stay visible."},
        "material": {"tipo": MATERIAL, "grueso": g, "plancha": [1520.0, 2440.0]},
        "union": "caja-y-espiga",
        "parametros": {"largo": largo, "fondo": fondo, "alto": alto},
        "piezas": [
            {"id": "asiento", "cantidad": 1, "contorno": rect(largo, fondo), "huecos": huecos,
             "operaciones": vaciar(huecos, g, MATERIAL) + [
                 {**corte(MATERIAL, g, "contorno"), "tipo": "contorno",
                  "lado": "fuera", "puentes": 8, "rampa": 25.0},
             ]},
            {"id": "lateral", "cantidad": 2, "contorno": lateral, "huecos": huecos_lateral,
             "operaciones": vaciar(huecos_lateral, g, MATERIAL) + [
                 {**corte(MATERIAL, g, "contorno"), "tipo": "contorno",
                  "lado": "fuera", "puentes": 6, "rampa": 25.0},
             ]},
            {"id": "faldon", "cantidad": 2, "contorno": faldon,
             "operaciones": [
                 {**corte(MATERIAL, g, "contorno"), "tipo": "contorno",
                  "lado": "fuera", "puentes": 6, "rampa": 25.0},
             ]},
        ],
        "ensamble": [
            {"pieza": "asiento", "copia": 0, "pos": [0.0, 0.0, alto_lateral], "rot": [0, 0, 0],
             "explota": [0.0, 0.0, 300.0]},
            {"pieza": "lateral", "copia": 0, "pos": [x_izq, 0.0, 0.0], "rot": [90, 0, 90], "explota": [-320.0, 0.0, 0.0]},
            {"pieza": "lateral", "copia": 1, "pos": [x_der, 0.0, 0.0], "rot": [90, 0, 90], "explota": [320.0, 0.0, 0.0]},
            # rot (90,0,0) deja el faldón de canto en el plano XZ, y su grueso crece hacia −y: pos.y es su cara de atrás.
            {"pieza": "faldon", "copia": 0, "pos": [x_faldon, y_faldon[0] + g, z_faldon], "rot": [90, 0, 0],
             "explota": [0.0, -200.0, -120.0]},
            {"pieza": "faldon", "copia": 1, "pos": [x_faldon, y_faldon[1] + g, z_faldon], "rot": [90, 0, 0],
             "explota": [0.0, 200.0, -120.0]},
        ],
        "armado": [
            {"paso": 1, "texto": {"es": "Para los dos laterales con las espigas hacia arriba, separados 750 mm.",
                                  "en": "Stand both sides with the tenons up, 750 mm apart."}, "piezas": ["lateral"]},
            {"paso": 2, "texto": {"es": "Mete los dos faldones en las cajas de los laterales. Son los que aguantan el peso: "
                                        "si no entran, lija la espiga, no agrandes la caja.",
                                  "en": "Slot both aprons into the side mortises. They carry the load: if tight, sand the "
                                        "tenon, do not widen the mortise."}, "piezas": ["faldon"]},
            {"paso": 3, "texto": {"es": "Baja el asiento hasta que las diez espigas asomen por sus cajas.",
                                  "en": "Lower the seat until all ten tenons come through their mortises."},
             "piezas": ["asiento"]},
            {"paso": 4, "texto": {"es": "Mete una cuña en cada espiga, o pon cola si no lo vas a desarmar.",
                                  "en": "Drive a wedge into each tenon, or glue it if you will not take it apart."}},
        ],
        "etiquetas": ["mueble", "caja-y-espiga", "aguanta-una-persona"],
    }


def repisa_con_barra():
    """Una repisa de 600×200 con una barra de fierro para colgar, que sale entera de UNA tabla de pino de 300 × 1200.

    Es el ejemplo de «diseñar con lo que tienes»: una tabla y un fierro que ya estaban en el taller. La barra no la corta la
    CNC (una router de madera no corta fierro), así que va como `extra`: se corta a mano y cruza las dos escuadras por un
    agujero de su medida. `ui/motor/armable.js` revisa que pase por ahí, y `ui/motor/alcanza.js` que todo salga de la tabla.

    El respaldo va contra la pared y es por donde se atornilla. Las escuadras se encajan en él con una espiga hacia atrás, y la
    repisa baja sobre las espigas de arriba de las escuadras. Ninguna caja queda abierta en un borde.

    Como en los otros ejemplos, el frente es y = 0 (desde ahí mira la cámara) y la pared queda atrás, en y = fondo.
    """
    MATERIAL = "pino"
    largo, fondo, g = 600.0, 200.0, 18.0
    alto_e, fondo_e = 160.0, 180.0                         # la escuadra: lo que baja y lo que sale de la pared
    alto_r = 70.0                                          # el respaldo, de canto contra la pared
    z_r = alto_e - alto_r                                  # su cara de abajo: queda pegado bajo la repisa
    x_izq, x_der = 40.0, largo - 40.0 - g                  # las escuadras, 40 mm metidas de cada punta
    alto_espiga = 36.0
    y0e, y1e = (alto_r - alto_espiga) / 2, (alto_r + alto_espiga) / 2

    # La barra: redonda, de 12 mm, cruza las dos escuadras y asoma 10 mm por cada lado.
    d_barra, holgura = 12.0, 0.3
    largo_barra = (x_der + g + 10.0) - (x_izq - 10.0)
    bx, bz = 150.0, 115.0                                  # el centro del agujero, en la escuadra (fondo, altura)
    d_agujero = d_barra + holgura

    y_cara = fondo - g                                     # la cara del respaldo que mira al frente: de ahí salen las escuadras
    # La escuadra, en su plano: x es lo que sale de la pared (desde la cara del respaldo) y y es la altura.
    ls = tramos(140.0, 2, 40.0, 30.0)                      # dos espigas hacia arriba, que cruzan la repisa
    escuadra = [["M", 0.0, 0.0], ["L", 60.0, 0.0], ["L", fondo_e, 100.0], ["L", fondo_e, alto_e]]
    for desde, hasta in reversed(ls):
        escuadra += [["L", hasta, alto_e], ["L", hasta, alto_e + g], ["L", desde, alto_e + g], ["L", desde, alto_e]]
    escuadra += [["L", 0.0, alto_e], ["L", 0.0, z_r + y1e], ["L", -g, z_r + y1e],     # la espiga de atrás, hacia el respaldo
                 ["L", -g, z_r + y0e], ["L", 0.0, z_r + y0e], ["Z"]]

    # En el mueble la escuadra sale hacia el frente (−y), así que sus espigas de arriba caen en y_cara − x.
    ls_repisa = [(y_cara - hasta, y_cara - desde) for desde, hasta in ls]
    huecos_repisa = cajas_de(ls_repisa, g, "y", x_izq) + cajas_de(ls_repisa, g, "y", x_der)
    huecos_respaldo = [rect(g, alto_espiga, x, y0e) for x in (x_izq, x_der)]

    contorno = lambda puentes: {**corte(MATERIAL, g, "contorno"), "tipo": "contorno",      # noqa: E731
                                "lado": "fuera", "puentes": puentes, "rampa": 20.0}
    return {
        "formato": 2, "id": "repisa-con-barra", "categoria": "repisa", "estilo": "japandi",
        "nombre": {"es": "Repisa con barra", "en": "Shelf with a rail"},
        "descripcion": {"es": "Repisa de 60 cm en pino de 18 mm con una barra de fierro para colgar. Sale de una tabla de "
                              "30 × 120 cm y un fierro de 12 mm.",
                        "en": "60 cm shelf in 18 mm pine with a steel rail to hang things from. It comes out of one "
                              "30 × 120 cm board and a 12 mm steel bar."},
        "material": {"tipo": MATERIAL, "grueso": g, "plancha": [300.0, 1200.0]},
        "union": "caja-y-espiga",
        "parametros": {"largo": largo, "fondo": fondo, "alto": alto_e + g},
        "piezas": [
            {"id": "repisa", "cantidad": 1, "contorno": rect(largo, fondo), "huecos": huecos_repisa,
             "operaciones": vaciar(huecos_repisa, g, MATERIAL) + [contorno(6)]},
            {"id": "respaldo", "cantidad": 1, "contorno": rect(largo, alto_r), "huecos": huecos_respaldo,
             "operaciones": vaciar(huecos_respaldo, g, MATERIAL) + [contorno(5)]},
            # El agujero de la barra es redondo: no lleva alivio, porque ahí no entra ninguna esquina.
            {"id": "escuadra", "cantidad": 2, "contorno": escuadra, "huecos": [redondo(bx, bz, d_agujero)],
             "operaciones": vaciar_redondos([(bx, bz, d_agujero)], g, MATERIAL) + [contorno(4)]},
        ],
        "extras": [
            {"id": "barra", "forma": "barra-redonda", "material": "acero", "medidas": [d_barra], "largo": largo_barra,
             "cantidad": 1, "corte": "mano"},
        ],
        "ensamble": [
            {"pieza": "repisa", "copia": 0, "pos": [0.0, 0.0, alto_e], "rot": [0, 0, 0], "explota": [0.0, 0.0, 170.0]},
            # rot (90,0,0): de canto en el plano XZ, y su grueso crece hacia −y. Con pos.y = fondo queda pegado a la pared.
            {"pieza": "respaldo", "copia": 0, "pos": [0.0, fondo, z_r], "rot": [90, 0, 0], "explota": [0.0, 0.0, 0.0]},
            # rot (90,0,−90): en el plano YZ, con su x local hacia el frente (−y) y su grueso hacia −x: pos.x es su cara de
            # la derecha. Su x local parte en la cara del respaldo, y la espiga de atrás lo cruza.
            {"pieza": "escuadra", "copia": 0, "pos": [x_izq + g, y_cara, 0.0], "rot": [90, 0, -90],
             "explota": [-90.0, -150.0, 0.0]},
            {"pieza": "escuadra", "copia": 1, "pos": [x_der + g, y_cara, 0.0], "rot": [90, 0, -90],
             "explota": [90.0, -150.0, 0.0]},
            # rot (0,90,0): la barra acostada a lo largo de x. Sale con las escuadras y queda entre las dos, frente a sus agujeros.
            {"pieza": "barra", "copia": 0, "pos": [x_izq - 10.0, y_cara - bx, bz], "rot": [0, 90, 0],
             "explota": [0.0, -150.0, 0.0]},
        ],
        "armado": [
            {"paso": 1, "texto": {"es": "Corta la barra a 540 mm con sierra de arco y lima las puntas.",
                                  "en": "Cut the bar to 540 mm with a hacksaw and file the ends."}},
            {"paso": 2, "texto": {"es": "Atornilla el respaldo a la pared, a nivel, con dos tornillos con tarugo. Las cajas "
                                        "quedan mirando hacia ti.",
                                  "en": "Screw the back rail to the wall, level, with two screws and wall plugs. The "
                                        "mortises face you."}, "piezas": ["respaldo"]},
            {"paso": 3, "texto": {"es": "Pasa la barra por el agujero de las dos escuadras y mete la espiga de atrás de cada "
                                        "una en su caja del respaldo.",
                                  "en": "Slide the bar through the hole of both brackets and push the back tenon of each "
                                        "one into its mortise in the rail."}, "piezas": ["escuadra", "barra"]},
            {"paso": 4, "texto": {"es": "Baja la repisa hasta que las cuatro espigas asomen por sus cajas.",
                                  "en": "Lower the shelf until all four tenons come through their mortises."},
             "piezas": ["repisa"]},
            {"paso": 5, "texto": {"es": "Pon cola en las espigas si no la vas a desarmar.",
                                  "en": "Glue the tenons if you will not take it apart."}},
        ],
        "etiquetas": ["con-lo-que-tienes", "caja-y-espiga", "barra-de-fierro"],
    }


def lampara_de_mesa():
    """Una lámpara de mesa de dos materiales: la base de terciado de 15 y el cuerpo, dos pantallas de acrílico de 5 en cruz.

    Es el ejemplo de un proyecto con varios materiales (`materiales` en la receta, `material` en cada pieza). Las dos
    pantallas se cruzan con una media ranura cada una, del grueso del acrílico; cada una baja a la base con dos espigas,
    que miden de largo el grueso del terciado. Las cajas de la base miden de ancho el grueso del acrílico, 5 mm, y las
    corta la fresa que da el motor para una caja de 5 mm que atraviesa 15 mm de terciado (F.entra): la de 1/8". La fresa
    de cada material es la del proyecto (F.paraProyecto), con los dos gruesos que entran en sus encajes.

    Coordenadas: la base acostada en z = 0. La pantalla «a» queda en el plano XZ (rot 90,0,0) y su grueso crece hacia −y;
    la «b» en el plano YZ (rot 90,0,90) y su grueso crece hacia +x. Las dos se cruzan en el centro de la base.
    """
    BASE, CUERPO, union = "terciado", "acrilico", "encaje-a-presion"
    gb, ga = 15.0, 5.0
    lado = 240.0                                           # la base, cuadrada
    ancho, alto = 200.0, 300.0                             # cada pantalla
    x0 = (lado - ancho) / 2                                # donde parte cada pantalla en la base
    c0 = lado / 2                                          # el centro: ahí se cruzan
    espiga = 40.0
    medio = ancho / 2                                      # la ranura de cada pantalla, en su medio
    r0, r1 = medio - ga / 2, medio + ga / 2                # la ranura mide el grueso del acrílico
    hoyo = (60.0, 60.0, 10.0)                              # el hoyo del cable: en un cuarto de la base, lejos de las cajas

    pedidos = fresa_para([
        dict(material=BASE, grueso=gb, union=union, gruesos=[ga, gb]),
        dict(material=CUERPO, grueso=ga, union=union, gruesos=[ga, gb]),
        dict(material=BASE, grueso=gb, entra={"tipo": CUERPO, "grueso": ga}),
    ])
    if not all(pedidos):
        raise SystemExit("el motor no encontró fresa para la lámpara de mesa")
    f_base, f_cuerpo, f_caja = ({"fresa": p["fresa"], "pasada": p["pasada"]} for p in pedidos)

    # Las espigas de abajo, hacia −y del dibujo de cada pantalla. La «a» tiene el canto de abajo entero; el de la «b» lo
    # parte su ranura, que abre desde abajo: una espiga a cada lado.
    esp_a = [(medio / 2 - espiga / 2, medio / 2 + espiga / 2), (medio * 1.5 - espiga / 2, medio * 1.5 + espiga / 2)]
    esp_b = [(r0 / 2 - espiga / 2, r0 / 2 + espiga / 2), ((r1 + ancho) / 2 - espiga / 2, (r1 + ancho) / 2 + espiga / 2)]

    def abajo(esps, desde, hasta):
        """El canto de abajo de x = desde a x = hasta, con las espigas que caen en él."""
        cs = []
        for e0, e1 in esps:
            if desde <= e0 and e1 <= hasta:
                cs += [["L", e0, 0.0], ["L", e0, -gb], ["L", e1, -gb], ["L", e1, 0.0]]
        return cs + [["L", hasta, 0.0]]

    # La «a»: su ranura abre desde arriba, hasta la mitad del alto.
    pantalla_a = ([["M", 0.0, 0.0]] + abajo(esp_a, 0.0, ancho) +
                  [["L", ancho, alto], ["L", r1, alto], ["L", r1, alto / 2], ["L", r0, alto / 2], ["L", r0, alto],
                   ["L", 0.0, alto], ["Z"]])
    # La «b»: su ranura abre desde abajo, hasta la mitad del alto.
    pantalla_b = ([["M", 0.0, 0.0]] + abajo(esp_b, 0.0, r0) +
                  [["L", r0, alto / 2], ["L", r1, alto / 2], ["L", r1, 0.0]] + abajo(esp_b, r1, ancho)[:] +
                  [["L", ancho, alto], ["L", 0.0, alto], ["Z"]])

    # Las cajas de la base, donde caen las espigas. La «a» corre a lo largo de x, con su grueso de c0 − ga/2 a c0 + ga/2
    # en y; la «b» a lo largo de y, con su grueso de c0 − ga/2 a c0 + ga/2 en x.
    cajas = ([rect(e1 - e0, ga, x0 + e0, c0 - ga / 2) for e0, e1 in esp_a] +
             [rect(ga, e1 - e0, c0 - ga / 2, x0 + e0) for e0, e1 in esp_b])
    caja = {**f_caja, "profundidad": gb}

    def contorno(f, g, puentes, alivio=False):
        return {**f, "tipo": "contorno", "lado": "fuera", "profundidad": g, "puentes": puentes,
                **({"alivio": "hueso-de-perro"} if alivio else {})}

    return {
        "formato": 2, "id": "lampara-de-mesa", "categoria": "lampara",
        "nombre": {"es": "Lámpara de mesa", "en": "Table lamp"},
        "descripcion": {"es": "Lámpara de dos materiales: la base de terciado de 15 mm y el cuerpo, dos pantallas de "
                              "acrílico de 5 mm que se cruzan. Se arma a presión, sin cola ni tornillos.",
                        "en": "Two-material lamp: the base in 15 mm plywood and the body, two crossed 5 mm acrylic "
                              "panels. It goes together by press fit, with no glue or screws."},
        "material": {"tipo": BASE, "grueso": gb, "plancha": [600.0, 900.0]},
        "materiales": {"acrilico-5": {"tipo": CUERPO, "grueso": ga, "plancha": [600.0, 900.0]}},
        "union": union,
        "parametros": {"largo": lado, "fondo": lado, "alto": gb + alto},
        "piezas": [
            # El hoyo del cable no es una caja (no mide un grueso del proyecto): es una abertura y la corta el contorno.
            {"id": "base", "cantidad": 1, "contorno": rect(lado, lado), "huecos": cajas + [redondo(*hoyo)],
             "operaciones": vaciar(cajas, gb, BASE, c=caja) + [contorno(f_base, gb, 4)]},
            {"id": "pantalla-a", "cantidad": 1, "material": "acrilico-5", "contorno": pantalla_a, "huecos": [],
             "operaciones": [contorno(f_cuerpo, ga, 4, alivio=True)]},
            {"id": "pantalla-b", "cantidad": 1, "material": "acrilico-5", "contorno": pantalla_b, "huecos": [],
             "operaciones": [contorno(f_cuerpo, ga, 4, alivio=True)]},
        ],
        "ensamble": [
            {"pieza": "base", "copia": 0, "pos": [0.0, 0.0, 0.0], "rot": [0, 0, 0], "explota": [0.0, 0.0, 0.0]},
            {"pieza": "pantalla-a", "copia": 0, "pos": [x0, c0 + ga / 2, gb], "rot": [90, 0, 0], "explota": [0.0, 0.0, 120.0]},
            {"pieza": "pantalla-b", "copia": 0, "pos": [c0 - ga / 2, x0, gb], "rot": [90, 0, 90], "explota": [0.0, 0.0, 300.0]},
        ],
        "armado": [
            {"paso": 1, "texto": {"es": "Saca el papel que protege el acrílico por las dos caras.",
                                  "en": "Peel the protective film off both faces of the acrylic."}},
            {"paso": 2, "texto": {"es": "Baja la pantalla b sobre la pantalla a, ranura con ranura, hasta que las dos queden a "
                                        "ras abajo.",
                                  "en": "Lower panel b onto panel a, slot into slot, until both are flush at the bottom."},
             "piezas": ["pantalla-a", "pantalla-b"]},
            {"paso": 3, "texto": {"es": "Pon la cruz sobre la base, con las cuatro espigas en sus cajas, y asiéntala con un "
                                        "mazo de goma.",
                                  "en": "Set the cross on the base, with the four tenons in their mortises, and seat it with "
                                        "a rubber mallet."}, "piezas": ["base"]},
            {"paso": 4, "texto": {"es": "Pasa el cable del portalámparas por el hoyo de la base y usa una ampolleta LED: una "
                                        "que calienta deforma el acrílico.",
                                  "en": "Run the lamp holder cable through the hole in the base and use an LED bulb: a hot "
                                        "bulb warps the acrylic."}},
        ],
        "etiquetas": ["varios-materiales", "encaje-a-presion", "acrilico"],
    }


RECETAS = (numero_casa, caja_sin_tornillos, banco_nordico, repisa_con_barra, lampara_de_mesa)


def main():
    revisar = "--revisar" in sys.argv
    carpeta = os.path.join(RAIZ, "recetas")
    os.makedirs(carpeta, exist_ok=True)
    problemas, hechas = [], 0
    for f in RECETAS:
        r = f()
        malo = receta_formato.validar(r)
        if malo:
            problemas.append(f"{r.get('id')}: {', '.join(malo)}")
            print(f"✗ {r.get('id')}: {', '.join(malo)}")
            continue
        texto = json.dumps(r, ensure_ascii=False, indent=1) + "\n"
        ruta = os.path.join(carpeta, r["id"] + ".json")
        if revisar:
            actual = open(ruta, encoding="utf-8").read() if os.path.exists(ruta) else ""
            if actual != texto:
                problemas.append(f"recetas/{r['id']}.json no está al día: corre python3 herramientas/recetas_ejemplo.py")
                print("✗ " + problemas[-1])
                continue
        else:
            with open(ruta, "w", encoding="utf-8", newline="\n") as h:
                h.write(texto)
        hechas += 1
        print(f"✓ recetas/{r['id']}.json ({len(r['piezas'])} piezas, {sum(p['cantidad'] for p in r['piezas'])} por cortar)")
    problemas += demo(revisar)
    print(f"\n{hechas} recetas" + (f", {len(problemas)} problemas" if problemas else ""))
    return 1 if problemas else 0


def demo(revisar):
    """La vista previa del navegador (ui/demo.json) muestra las mismas recetas que la app: se escriben desde aquí para que no se
    separen. Lo demás del archivo (versión, IAs, config) es de la app y se conserva tal cual."""
    import receta  # noqa: PLC0415 — solo lo necesita esta función
    ruta = os.path.join(RAIZ, "ui", "demo.json")
    d = json.load(open(ruta, encoding="utf-8"))
    recetas = [f() for f in RECETAS]
    d["recetas"] = sorted((receta._resumen(r, "ejemplo") for r in recetas), key=lambda x: x["id"])
    d["completas"] = {r["id"]: r for r in recetas}
    texto = json.dumps(d, ensure_ascii=False, indent=1) + "\n"
    if revisar:
        if open(ruta, encoding="utf-8").read() != texto:
            print("✗ ui/demo.json no está al día: corre python3 herramientas/recetas_ejemplo.py")
            return ["ui/demo.json no está al día"]
    else:
        with open(ruta, "w", encoding="utf-8", newline="\n") as h:
            h.write(texto)
    print("✓ ui/demo.json")
    return []


if __name__ == "__main__":
    sys.exit(main())
