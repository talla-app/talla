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


def tramos(largo, cuantos, ancho, desde=0.0):
    """Centros de `cuantos` tramos de `ancho`, repartidos a lo largo de `largo` desde `desde`. Devuelve [(desde, hasta)].

    `desde` sirve para dejar libre una banda del borde: en el banco, las espigas del lateral tienen que esquivar los faldones.
    """
    paso = largo / cuantos
    return [(desde + paso * (i + 0.5) - ancho / 2, desde + paso * (i + 0.5) + ancho / 2) for i in range(cuantos)]


def vaciar(huecos, grueso, material="mdf", alivio="hueso-de-perro"):
    """Una cajera POR HUECO, con el recorrido por el eje largo del hueco y metido el radio de la fresa.

    Esto parece un detalle y no lo es. Un solo recorrido recto que pase por varios huecos corta también el macizo que había
    entre ellos: la pieza sale con una ranura abierta de lado a lado y los huecos quedan unidos en uno. No se ve en el JSON ni
    en el dibujo de la pieza, porque los huecos dicen una cosa y el recorrido corta otra. `ui/motor/armable.js` lo rechaza.

    El recorrido es la guía, no el barrido completo: con `solape`, el código G la ensancha hasta el borde del hueco.

    El `alivio` es la otra mitad del asunto: una fresa es redonda y deja las cuatro esquinas del hueco con su radio, así que una
    espiga cuadrada no entra. Con «hueso-de-perro» el código G saca ese material de más en el vértice.
    """
    c = corte(material, grueso, "cajera", ancho=min(_lado(h) for h in huecos) if huecos else grueso)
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
    """Una caja de 200×150×100 con lengüetas: los lados se paran en las ranuras de la base, sin un solo tornillo."""
    MATERIAL = "mdf"
    largo, fondo, alto, g = 200.0, 150.0, 100.0, 15.0
    corto = fondo - 2 * g                                 # los lados cortos van ENTRE los largos: 120 mm

    lado_largo, ls_largo = lenguetas(largo, alto, 3, 40.0, g)
    lado_corto, ls_corto = lenguetas(corto, alto, 2, 40.0, g)

    # La base recibe las cuatro hileras de lengüetas. Los lados largos ocupan y 0..15 y y 135..150.
    huecos = []
    huecos += cajas_de(ls_largo, g, "x", 0.0)              # lado largo de adelante
    huecos += cajas_de(ls_largo, g, "x", fondo - g)        # lado largo de atrás
    huecos += cajas_de(ls_corto, g, "y", 0.0, g)           # lado corto de la izquierda (corrido g en y)
    huecos += cajas_de(ls_corto, g, "y", largo - g, g)     # lado corto de la derecha

    op = lambda puentes: [                                  # noqa: E731
        {**corte(MATERIAL, g, "contorno"), "tipo": "contorno",
         "lado": "fuera", "puentes": puentes, "rampa": 20.0},
    ]
    return {
        "formato": 2, "id": "caja-sin-tornillos", "categoria": "caja", "estilo": "japandi",
        "nombre": {"es": "Caja sin tornillos", "en": "Screwless box"},
        "descripcion": {"es": "Caja de 20×15×10 cm en MDF de 15 mm: las lengüetas entran en las ranuras de la base.",
                        "en": "20×15×10 cm box in 15 mm MDF: the tabs slot into the base."},
        "material": {"tipo": MATERIAL, "grueso": g, "plancha": [1520.0, 2440.0]},
        "union": "ranura-y-lengueta",
        "parametros": {"largo": largo, "fondo": fondo, "alto": alto},
        "piezas": [
            {"id": "base", "cantidad": 1, "contorno": rect(largo, fondo), "huecos": huecos,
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
            {"pieza": "lado-largo", "copia": 0, "pos": [0.0, g, g], "rot": [90, 0, 0], "explota": [0.0, -170.0, 0.0]},
            {"pieza": "lado-largo", "copia": 1, "pos": [0.0, fondo, g], "rot": [90, 0, 0], "explota": [0.0, 170.0, 0.0]},
            # rot (90,0,90) para el corto: queda en el plano YZ.
            {"pieza": "lado-corto", "copia": 0, "pos": [0.0, g, g], "rot": [90, 0, 90], "explota": [-200.0, 0.0, 0.0]},
            {"pieza": "lado-corto", "copia": 1, "pos": [largo - g, g, g], "rot": [90, 0, 90], "explota": [200.0, 0.0, 0.0]},
        ],
        "armado": [
            {"paso": 1, "texto": {"es": "Pon la base en la mesa, con las ranuras hacia arriba.",
                                  "en": "Lay the base on the table, slots facing up."}, "piezas": ["base"]},
            {"paso": 2, "texto": {"es": "Mete los dos lados largos en sus ranuras. Entran a presión: si cuesta, lija la lengüeta.",
                                  "en": "Push both long sides into their slots. They are a press fit: sand the tab if tight."},
             "piezas": ["lado-largo"]},
            {"paso": 3, "texto": {"es": "Mete los dos lados cortos entre los largos.",
                                  "en": "Push the two short sides in between the long ones."}, "piezas": ["lado-corto"]},
            {"paso": 4, "texto": {"es": "Si quieres que quede fija, pon cola en las lengüetas antes del paso 2.",
                                  "en": "For a permanent box, glue the tabs before step 2."}},
        ],
        "etiquetas": ["sin-tornillos", "encaje"],
    }


def banco_nordico():
    """Un banco de 900×300×450 que aguanta a una persona sentada. Esa última parte es casi todo el diseño.

    Un asiento de 900 mm en MDF de 15 mm, apoyado solo en sus dos laterales, se hunde 35 mm con 100 kg al medio y llega a
    16,7 MPa cuando el MDF se rompe a los 20: se parte el día que alguien se siente fuerte. No es un problema de encaje, y por
    eso ni el formato ni `armable.js` lo veían; lo mide `ui/motor/resiste.js`.

    La solución no es MDF más gruesa (haría falta de 28 mm, que no se vende en plancha) ni acortar el banco a 56 cm: son dos
    faldones de canto bajo el asiento, encajados en los laterales y cosidos al asiento con espigas que cruzan. Un faldón de
    15 × 100 de canto aporta quince veces más que el asiento acostado. Con eso se hunde 1,1 mm y trabaja a 3,6 MPa.
    """
    MATERIAL = "mdf"
    largo, fondo, alto, g = 900.0, 300.0, 450.0, 15.0
    alto_lateral = alto - g                                # el asiento aporta su grueso
    x_izq, x_der = 60.0, largo - 60.0 - g                  # los laterales, 60 mm metidos de cada punta

    # Los faldones: de canto, bajo el asiento, a lo largo de todo el banco. y_a es donde empieza cada uno en el fondo.
    alto_faldon, y_faldon, espiga_faldon = 100.0, (30.0, 255.0), 25.0
    z_faldon = alto_lateral - alto_faldon                  # su cara de abajo: 335 mm del suelo
    largo_faldon = (x_der - (x_izq + g)) + 2 * espiga_faldon   # 750 entre laterales, más la espiga que los cruza
    x_faldon = x_izq + g - espiga_faldon                   # empieza 10 mm antes del lateral: la espiga asoma y se ve

    # Las espigas del lateral tienen que esquivar los faldones: se reparten solo entre el primero y el segundo.
    banda = (y_faldon[0] + g + 10.0, y_faldon[1] - y_faldon[0] - g - 20.0)
    lateral, ls = lenguetas(fondo, alto_lateral, 3, 60.0, g, arriba=True, banda=banda)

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
        "descripcion": {"es": "Banco de 90 cm en MDF de 15 mm: dos faldones lo hacen aguantar y las espigas quedan a la vista.",
                        "en": "90 cm bench in 15 mm MDF: two aprons carry the load and the tenons stay visible."},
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
            {"paso": 3, "texto": {"es": "Baja el asiento hasta que las doce espigas asomen por sus cajas.",
                                  "en": "Lower the seat until all twelve tenons come through their mortises."},
             "piezas": ["asiento"]},
            {"paso": 4, "texto": {"es": "Mete una cuña en cada espiga, o pon cola si no lo vas a desarmar.",
                                  "en": "Drive a wedge into each tenon, or glue it if you will not take it apart."}},
        ],
        "etiquetas": ["mueble", "caja-y-espiga", "aguanta-una-persona"],
    }


RECETAS = (numero_casa, caja_sin_tornillos, banco_nordico)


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
