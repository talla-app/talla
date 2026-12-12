"""El PDF del proyecto (bin/hojas.py): lo que se lleva al taller, sin precios.

La interfaz arma los planos y los dibujos con el motor de la pantalla (ui/motor/hojas.js) y bin/hojas.py no le cree: vuelve a
medir cada plano contra la receta y, si algo no cuadra, no escribe nada. Aquí se revisa por invariante, en cada pieza de
cada receta de ejemplo:
  - cada pieza tiene su hoja, con su nombre, su cantidad, su escala y todas sus cotas, que son las del plano de la pantalla
    (y, en una pieza de rectas, las que salen de la receta sin pasar por el motor);
  - el contorno se dibuja a la escala que dice la viñeta, y la raya de 50 mm mide 50 mm;
  - nada se sale de la hoja: ni un trazo, ni un texto;
  - lo que no cuadra con la receta no se guarda, y el PDF anterior pasa a la papelera.
pruebas/interfaz.mjs le pasa a bin/hojas.py lo que manda la interfaz de verdad, con sus textos.
"""
import json
import math
import os
import re
import subprocess
import unittest

from test_app import RAIZ, _leer_pdf, correr, ejemplo

import hoja_pdf  # noqa: E402  (test_app deja bin/ en sys.path)
import hojas  # noqa: E402
import receta_formato  # noqa: E402

MM = 72 / 25.4
EJEMPLOS = tuple(sorted(f[:-5] for f in os.listdir(os.path.join(RAIZ, "recetas")) if f.endswith(".json")))
HOY = {"TALLA_HOY": "2026-03-10"}


def _con_adornos():
    """El banco con una flor calada y una estrella grabada en el asiento: los ejemplos no traen adornos."""
    r = ejemplo("banco-nordico")
    r["id"] = "banco-con-adornos"
    p = next(p for p in r["piezas"] if p["id"] == "asiento")
    p["adornos"] = [{"motivo": "flor", "modo": "calado", "x": 450, "y": 150, "tamano": 60, "giro": 0, "n": 6},
                    {"motivo": "estrella", "modo": "grabado", "x": 250, "y": 150, "tamano": 40, "giro": 15, "n": 5, "profundidad": 1}]
    return r


# Lo que manda la interfaz (ui/app.js → hojasDatos), con textos ficticios y sin traducir. Los planos, los pasos y los
# dibujos salen del motor de verdad.
_GUION = """
const path = require("path");
for (const f of ["geometria", "cuerpos", "adornos", "plano", "dibujo", "hojas"]) require(path.join(process.argv[1], "ui/motor", f + ".js"));
const recetas = JSON.parse(require("fs").readFileSync(0, "utf8"));
const H = TallaHojas, P = TallaPlano, D = TallaDibujo, Cu = TallaCuerpos;
const sale = {};
for (const r of recetas) {
  const cs = Cu.de(r);
  sale[r.id] = {
    nombre: r.nombre.es, descripcion: r.descripcion ? r.descripcion.es : "", taller: "Taller Soto",
    hechos: [["Qué es", r.categoria], ["Material", r.material.tipo + " de " + r.material.grueso + " mm"], ["Unión", r.union]],
    borrador: [], figuras: H.abrirSirve(cs) ? [D.figura(cs, {}), D.figura(cs, { abre: 1 })] : [D.figura(cs, {})],
    compra: [[1, "plancha de " + r.material.tipo]], fresas: [{ nombre: "Fresa de 6 mm", senas: "2 filos", forma: "", porque: "Corta parejo.", numeros: "18000 rpm" }],
    piezas: r.piezas.map((p) => { const m = P.medidas(r, p); return { nombre: p.id, cantidad: p.cantidad, ancho: m.ancho, alto: m.alto, grueso: TallaGeo.materialDe(r, p).grueso, material: TallaGeo.materialDe(r, p).tipo }; }),
    tiempo: [["Cortando", "19 min"]], alcortar: ["Revisa el cero de Z."], notas: [["Las medidas", "Mídelas en la pieza antes de cortar la segunda."]],
    planos: r.piezas.map((p) => ({ ...H.plano(r, p), textos: { pieza: "Pieza " + p.id, material: TallaGeo.materialDe(r, p).tipo + " de " + TallaGeo.materialDe(r, p).grueso + " mm", huecos: "" } })),
    pasos: H.pasos(r).map((p, i) => ({ paso: p.paso, texto: r.armado[i].texto.es, figura: p.figura })),
  };
}
process.stdout.write(JSON.stringify(sale));
"""

_CACHE = {}


def _datos(*recetas):
    """Los datos de cada receta, como los arma la interfaz (con node). Se calculan una vez por receta."""
    faltan = [r for r in recetas if r["id"] not in _CACHE]
    if faltan:
        r = subprocess.run(["node", "-e", _GUION, RAIZ], input=json.dumps(faltan), capture_output=True, text=True, timeout=120)
        if r.returncode != 0:
            raise AssertionError(r.stderr)
        _CACHE.update(json.loads(r.stdout))
    return [json.loads(json.dumps(_CACHE[r["id"]])) for r in recetas]


def _guardar(receta, datos, config=None, antes=None, ident=None):
    """Corre bin/hojas.py como lo corre la app. Devuelve (respuesta, lo que quedó en el disco)."""
    ident = ident or receta["id"]

    def mira(carpeta_datos):
        casa = os.path.dirname(carpeta_datos)
        talla, papelera = os.path.join(casa, "Talla"), os.path.join(carpeta_datos, "papelera")
        proyecto = os.path.join(talla, ident)
        pdf = {}
        for nombre in hojas.ARCHIVO.values():
            if os.path.isfile(os.path.join(proyecto, nombre)):
                with open(os.path.join(proyecto, nombre), "rb") as f:
                    pdf[nombre] = f.read()
        return {"proyectos": sorted(os.listdir(talla)) if os.path.isdir(talla) else [], "pdf": pdf,
                "hay": sorted(os.listdir(proyecto)) if os.path.isdir(proyecto) else [],
                "papelera": {c: sorted(os.listdir(os.path.join(papelera, c))) for c in sorted(os.listdir(papelera))}
                if os.path.isdir(papelera) else {}}
    entrada = {"id": ident, "receta": receta if isinstance(receta, str) else json.dumps(receta),
               "datos": datos if isinstance(datos, str) else json.dumps(datos)}
    return correr("hojas.py", "guardar", entrada=entrada, config=config or {}, despues=mira, antes=antes, entorno_mas=HOY)


def _dice(v, ingles=False):
    """Una medida como la escribe la hoja: entera si es redonda, con un decimal si no (la regla de P.medida)."""
    t = str(int(round(v))) if abs(v - round(v)) < 0.05 else "%.1f" % (math.floor(v * 10 + 0.5) / 10)
    return t if ingles else t.replace(".", ",")


_NUM = r"-?\d+(?:\.\d+)?"


def _marcas(contenido):
    """Todo lo que una hoja dibuja y escribe, leído del PDF: los puntos de cada trazo y de cada rectángulo, y cada texto con
    su punto de partida, su dirección, su cuerpo y su ancho. En puntos del PDF (y hacia arriba)."""
    puntos, textos, trazos = [], [], []
    for linea in contenido.decode("latin-1").split("\n"):
        t = re.fullmatch(r"BT /F(\d) (%s) Tf (?:%s ){3}rg (?:(%s) (%s) Td|(%s) (%s) (%s) (%s) (%s) (%s) Tm) \((.*)\) Tj ET" % ((_NUM,) * 10), linea)
        if t:
            negra, cuerpo = t.group(1) == "2", float(t.group(2))
            if t.group(3) is not None:
                x, y, c, s = float(t.group(3)), float(t.group(4)), 1.0, 0.0
            else:
                c, s, x, y = float(t.group(5)), float(t.group(6)), float(t.group(9)), float(t.group(10))
            letras = re.sub(r"\\(.)", r"\1", t.group(11).encode("latin-1").decode("cp1252"))
            w = hoja_pdf.ancho(letras, cuerpo, negra)
            textos.append({"texto": letras, "desde": (x, y), "hasta": (x + w * c, y + w * s), "cuerpo": cuerpo})
            continue
        for m in re.finditer(r"(%s) (%s) (%s) (%s) re" % ((_NUM,) * 4), linea):
            x, y, w, h = map(float, m.groups())
            puntos += [(x, y), (x + w, y + h)]
        # Cada camino: «x y m x y l … S». El grosor va antes, con «w».
        grosor = re.search(r"(%s) w" % _NUM, linea)
        camino = [(float(a), float(b)) for a, b, _ in re.findall(r"(%s) (%s) ([ml])\b" % (_NUM, _NUM), linea)]
        puntos += camino
        if camino and linea.endswith(("S", "S [] 0 d")):
            trazos.append({"grosor": float(grosor.group(1)) if grosor else None, "puntos": camino})
    return puntos, textos, trazos


class ElPDFDelProyecto(unittest.TestCase):
    """Cada receta de ejemplo sale entera, a escala, y sin nada fuera de la hoja."""

    @classmethod
    def setUpClass(cls):
        cls.recetas = [ejemplo(i) for i in EJEMPLOS] + [_con_adornos()]
        for r in cls.recetas:
            assert not receta_formato.validar(r), (r["id"], receta_formato.validar(r))
        cls.datos = dict(zip((r["id"] for r in cls.recetas), _datos(*cls.recetas)))
        cls.salen = {r["id"]: _guardar(r, cls.datos[r["id"]]) for r in cls.recetas}

    def hojas_de(self, ident):
        r, vio = self.salen[ident]
        self.assertEqual((r["ok"], r["archivo"]), (True, "Proyecto.pdf"), r)
        return r, _leer_pdf(vio["pdf"]["Proyecto.pdf"])

    def test_cada_pieza_tiene_su_hoja_con_sus_cotas(self):
        for receta in self.recetas:
            r, leidas = self.hojas_de(receta["id"])
            self.assertEqual(r["paginas"], len(leidas))
            planos = self.datos[receta["id"]]["planos"]
            # Las hojas de planos son las que traen la raya: una por pieza, en el orden de la receta.
            de_planos = [i for i, (t, _) in enumerate(leidas) if "Mide 50 mm impresa al 100 %" in t]
            self.assertEqual(len(de_planos), len(receta["piezas"]), receta["id"])
            self.assertEqual(de_planos, list(range(de_planos[0], de_planos[0] + len(de_planos))), "los planos van seguidos")
            for i, pieza, x in zip(de_planos, receta["piezas"], planos):
                textos, contenido = leidas[i]
                que = f"{receta['id']}/{pieza['id']}"
                self.assertIn("Pieza " + pieza["id"], textos, que)
                self.assertIn("1 pieza" if pieza["cantidad"] == 1 else f"{pieza['cantidad']} piezas", textos, que)
                self.assertIn("Tamaño real" if x["escala"] == 1 else "Escala 1:" + _dice(1 / x["escala"]), textos, que)
                # Cada cota se escribe, y ninguna de más.
                cotas = [_dice(v) for v in [x["ancho"], *x["cotasX"], x["alto"], *x["cotasY"]]]
                numeros = [t for t in textos if re.fullmatch(r"\d+(,\d)?", t)]
                self.assertEqual(sorted(numeros), sorted(cotas), que)
                # El contorno se dibuja a la escala que dice la viñeta.
                _, _, trazos = _marcas(contenido)
                borde = [t for t in trazos if t["grosor"] is not None and abs(t["grosor"] - 0.5 * MM) < 0.01]
                self.assertEqual(len(borde), 1, que)
                xs, ys = [p[0] for p in borde[0]["puntos"]], [p[1] for p in borde[0]["puntos"]]
                self.assertAlmostEqual((max(xs) - min(xs)) / MM, x["ancho"] * x["escala"], delta=0.02, msg=que)
                self.assertAlmostEqual((max(ys) - min(ys)) / MM, x["alto"] * x["escala"], delta=0.02, msg=que)
                # La raya del pie mide 50 mm.
                raya = [t for t in trazos if len(t["puntos"]) == 2 and abs(t["puntos"][0][1] - t["puntos"][1][1]) < 0.001
                        and abs(abs(t["puntos"][1][0] - t["puntos"][0][0]) - 50 * MM) < 0.02]
                self.assertEqual(len(raya), 1, que)

    def test_las_cotas_de_una_pieza_de_rectas_salen_de_la_receta(self):
        """Sin pasar por el motor: en una pieza de solo rectas, el ancho, el alto y las cotas se sacan de los números de la
        receta, y son las que dice la hoja."""
        vistas = 0
        for receta in self.recetas:
            for pieza, x in zip(receta["piezas"], self.datos[receta["id"]]["planos"]):
                formas = [pieza["contorno"], *(pieza.get("huecos") or [])]
                if any(c[0] not in ("M", "L", "Z") for f in formas for c in f):
                    continue
                vistas += 1
                caja = lambda f: (min(c[1] for c in f if c[0] != "Z"), min(c[2] for c in f if c[0] != "Z"),  # noqa: E731
                                  max(c[1] for c in f if c[0] != "Z"), max(c[2] for c in f if c[0] != "Z"))
                x0, y0, x1, y1 = caja(pieza["contorno"])
                huecos = [caja(h) for h in pieza.get("huecos") or []]

                def distintas(vs):
                    fuera = []
                    for v in sorted(vs):
                        if not fuera or abs(fuera[-1] - v) > 0.2:
                            fuera.append(v)
                    return fuera[:8]
                que = f"{receta['id']}/{pieza['id']}"
                self.assertAlmostEqual(x["ancho"], x1 - x0, delta=0.01, msg=que)
                self.assertAlmostEqual(x["alto"], y1 - y0, delta=0.01, msg=que)
                for llega, espera in ((x["cotasX"], distintas(h[0] - x0 for h in huecos)), (x["cotasY"], distintas(h[1] - y0 for h in huecos))):
                    self.assertEqual(len(llega), len(espera), que)
                    for a, b in zip(llega, espera):
                        self.assertAlmostEqual(a, b, delta=0.01, msg=que)
        self.assertGreaterEqual(vistas, 8, "se revisaron piezas de verdad")

    def test_nada_se_sale_de_la_hoja(self):
        for receta in self.recetas:
            _, leidas = self.hojas_de(receta["id"])
            for n, (textos, contenido) in enumerate(leidas, 1):
                self._dentro(textos, contenido, f"{receta['id']}, hoja {n}")

    def _dentro(self, textos_hoja, contenido, que):
        """Un plano no pasa del margen de 10 mm de plano.js. Una hoja de texto no pasa de su margen a los lados, y arriba y
        abajo deja lo que no imprime una impresora de casa (5 mm): ahí van la cabeza y el número de la hoja."""
        ancho, alto = hoja_pdf.A4[1], hoja_pdf.A4[0]
        if "Mide 50 mm impresa al 100 %" in textos_hoja:
            lado = arriba = hojas.HOJA["margen"] * MM - 0.01
        else:
            lado, arriba = hojas._Hojas.M - 0.01, 5 * MM
        puntos, textos, _ = _marcas(contenido)
        self.assertTrue(puntos and textos, que)
        for x, y in puntos:
            self.assertTrue(lado <= x <= ancho - lado and arriba <= y <= alto - arriba, f"{que}: un trazo en ({x:.1f}, {y:.1f})")
        for t in textos:
            for x, y in (t["desde"], t["hasta"]):
                self.assertTrue(lado <= x <= ancho - lado and arriba <= y <= alto - arriba, f"{que}: «{t['texto']}» se sale de la hoja")

    def test_lo_que_llega_largo_se_corta_y_no_se_sale(self):
        """Textos largos, muchas cosas que comprar y un borrador con muchos pendientes: todo corre a la hoja siguiente o se
        corta en su renglón, y nada queda fuera del papel."""
        receta = ejemplo("banco-nordico")
        d = _datos(receta)[0]
        largo = "Ana Pérez dejó una nota muy larga sobre el banco que no cabe en un renglón " * 6
        d.update(nombre=largo, descripcion=largo, taller=largo[:80], hechos=[[largo, largo]] * 10,
                 borrador=[largo] * 20, compra=[[99_999, largo]] * 40,
                 fresas=[{"nombre": largo, "senas": largo, "forma": largo, "porque": largo, "numeros": largo}] * 12,
                 tiempo=[[largo, largo]] * 6, alcortar=[largo] * 20, notas=[[largo, largo]] * 10,
                 piezas=[{"nombre": largo, "cantidad": 999, "ancho": 99999.9, "alto": 99999.9, "grueso": 15, "material": largo}] * 60)
        for x in d["planos"]:
            x["textos"] = {"pieza": largo, "material": largo, "huecos": largo}
        for p in d["pasos"]:
            p["texto"] = largo
        r, vio = _guardar(receta, d)
        self.assertTrue(r["ok"], r)
        leidas = _leer_pdf(vio["pdf"]["Proyecto.pdf"])
        self.assertEqual(r["paginas"], len(leidas))
        for n, (textos, contenido) in enumerate(leidas, 1):
            self._dentro(textos, contenido, f"hoja {n}")
        self.assertIn("y 16 más.", leidas[0][0], "el borrador dice cuántas cosas más le faltan")

    def test_un_borrador_dice_primero_lo_que_le_falta(self):
        receta = ejemplo("banco-nordico")
        d = _datos(receta)[0]
        d["borrador"] = ["La caja del lateral no recibe ninguna espiga."]
        r, vio = _guardar(receta, d)
        uno = _leer_pdf(vio["pdf"]["Proyecto.pdf"])[0][0]
        self.assertTrue(r["ok"])
        self.assertLess(uno.index("Borrador: todavía no se puede cortar"), uno.index("QUÉ ES"))
        self.assertIn("La caja del lateral no recibe ninguna espiga.", uno)
        sin = _leer_pdf(self.salen["banco-nordico"][1]["pdf"]["Proyecto.pdf"])[0][0]
        self.assertNotIn("Borrador: todavía no se puede cortar", sin)

    def test_trae_lo_que_hace_falta_y_ningun_precio(self):
        _, leidas = self.hojas_de("banco-nordico")
        todo = [t for textos, _ in leidas for t in textos]
        for esta in ("PROYECTO", "Banco nórdico", "Taller Soto", "10 de marzo de 2026", "Lo que necesitas", "Qué comprar",
                     "Las piezas", "Las fresas, y para qué", "Fresa de 6 mm", "Cuánto demora", "Al cortar", "Revisa el cero de Z.",
                     "Lo que Talla no ha medido", "Cómo se arma", "Paso 1", "Hecho con Talla", "En este PDF:  "):
            self.assertIn(esta, todo)
        self.assertFalse([t for t in todo if "$" in t or "Total" in t or "Presupuesto" in t], "el PDF del proyecto no lleva montos")
        self.assertEqual(leidas[-1][0][-1], f"{len(leidas)} / {len(leidas)}")

    def test_el_indice_dice_en_que_hoja_va_cada_parte(self):
        _, leidas = self.hojas_de("banco-nordico")
        indice = next(t for t in leidas[0][0] if t.startswith("Lo que necesitas: hoja"))
        planos = [i + 1 for i, (t, _) in enumerate(leidas) if "Mide 50 mm impresa al 100 %" in t]
        armado = [i + 1 for i, (t, _) in enumerate(leidas) if "Cómo se arma" in t]
        self.assertEqual(indice, f"Lo que necesitas: hoja 2  ·  Los planos: hojas {planos[0]} a {planos[-1]}  ·  Cómo se arma: hoja {armado[0]}")

    def test_cada_paso_lleva_su_dibujo_marcado(self):
        _, leidas = self.hojas_de("banco-nordico")
        hoja, contenido = next((t, c) for t, c in leidas if "Cómo se arma" in t)
        receta = ejemplo("banco-nordico")
        for a in receta["armado"]:
            self.assertIn(f"Paso {a['paso']}", hoja)
        # Lo marcado va en verde: el relleno es un verde claro y el borde un verde más oscuro.
        verdes = re.findall(rb"(\d\.\d+) (\d\.\d+) (\d\.\d+) rg", contenido)
        self.assertTrue(any(float(g) > float(r) + 0.05 and float(g) > float(b) for r, g, b in verdes), "hay caras marcadas")


class LoQueNoCuadraNoSeGuarda(unittest.TestCase):
    """bin/hojas.py no le cree a la interfaz: una cota, un hueco o un dibujo que no es el de la receta no llega al taller."""

    @classmethod
    def setUpClass(cls):
        cls.receta = ejemplo("banco-nordico")
        cls.bueno = _datos(cls.receta)[0]

    def con(self, cambia):
        d = json.loads(json.dumps(self.bueno))
        cambia(d)
        return d

    def no_guarda(self, datos, error, receta=None, ident=None):
        r, vio = _guardar(receta or self.receta, datos, ident=ident)
        self.assertEqual((r["ok"], r.get("error"), vio["proyectos"]), (False, error, []))

    def test_un_plano_que_no_es_el_de_la_receta(self):
        def plano(i, **c):
            return lambda d: d["planos"][i].update(c)
        def mueve(i, k, dx):
            def f(d):
                d["planos"][i][k] = [v + dx if j % 2 == 0 else v for j, v in enumerate(d["planos"][i][k])]
            return f
        def mueve_hueco(i, dx):
            def f(d):
                d["planos"][i]["huecos"][0] = [v + dx if j % 2 == 0 else v for j, v in enumerate(d["planos"][i]["huecos"][0])]
            return f
        lat = next(i for i, p in enumerate(self.receta["piezas"]) if p["id"] == "lateral")
        asi = next(i for i, p in enumerate(self.receta["piezas"]) if p["id"] == "asiento")
        x = self.bueno["planos"][lat]
        casos = [
            plano(lat, ancho=x["ancho"] + 0.1), plano(lat, alto=x["alto"] - 1), plano(lat, cotasX=[v + 1 for v in x["cotasX"]]),
            plano(lat, cotasY=x["cotasY"][:-1]), plano(lat, escala=x["escala"] / 2), plano(lat, escala=1),
            plano(lat, grueso=18), plano(lat, cantidad=x["cantidad"] + 1), plano(lat, id="asiento"),
            plano(lat, formas=[]), plano(lat, huecos=x["huecos"][:-1]), plano(lat, contorno=self.bueno["planos"][asi]["contorno"]),
            mueve(lat, "contorno", 1), mueve_hueco(lat, 1), plano(lat, rutas=[]), plano(lat, centros=[1, 2]),
            plano(lat, calados=[[-50, -50, -40, -50, -40, -40]]), plano(lat, contorno=[0, 0, 1, 1]), plano(lat, ancho="300"),
            plano(lat, cotasX=["30", "255"]), plano(lat, escala=None),
        ]
        for cambia in casos:
            self.no_guarda(self.con(cambia), "El plano de «lateral» no cuadra con la receta. No se guardó nada.")

    def test_faltan_o_sobran_planos(self):
        n = len(self.receta["piezas"])
        self.no_guarda(self.con(lambda d: d["planos"].pop()), f"Faltan planos: la receta trae {n} piezas y llegaron {n - 1}. No se guardó nada.")
        self.no_guarda(self.con(lambda d: d["planos"].append(d["planos"][0])), f"Faltan planos: la receta trae {n} piezas y llegaron {n + 1}. No se guardó nada.")
        primero = self.receta["piezas"][0]["id"]
        self.no_guarda(self.con(lambda d: d["planos"].reverse()), f"El plano de «{primero}» no cuadra con la receta. No se guardó nada.")

    def test_la_receta_y_los_pasos(self):
        otra = dict(self.receta, id="otro-banco")
        self.no_guarda(self.bueno, "La receta de este proyecto no se entiende. No se guardó nada.", receta=otra, ident="banco-nordico")
        rota = dict(self.receta, piezas="muchas")
        self.no_guarda(self.bueno, "La receta de este proyecto no se entiende. No se guardó nada.", receta=rota)
        self.no_guarda(self.con(lambda d: d["pasos"].pop()), "Los pasos del armado no son los de la receta. No se guardó nada.")
        self.no_guarda(self.con(lambda d: d["pasos"][0].update(paso=2)), "Los pasos del armado no son los de la receta. No se guardó nada.")
        self.no_guarda(self.con(lambda d: d["pasos"][0].update(figura={"caja": [0, 0, 1]})), "El dibujo del proyecto no se entiende. No se guardó nada.")
        self.no_guarda(self.con(lambda d: d["figuras"].__setitem__(0, "un banco")), "El dibujo del proyecto no se entiende. No se guardó nada.")

    def test_lo_que_no_se_entiende(self):
        for datos in ("esto no es JSON", "[1, 2]", json.dumps(dict(self.bueno, nombre="")), json.dumps(dict(self.bueno, nombre=7)),
                      json.dumps(dict(self.bueno, relleno="x" * hojas.MAXIMO))):
            self.no_guarda(datos, "No me llegó el proyecto.")
        self.no_guarda(self.bueno, "No me llegó el proyecto.", ident="../banco")
        self.no_guarda(self.bueno, "No me llegó el proyecto.", receta="{" + " " * hojas.RECETA_MAX + "}", ident="banco-nordico")

    def test_demasiados_numeros(self):
        figura = self.bueno["figuras"][0]
        # Cada dibujo pasa solo, y los dos juntos pasan del tope.
        gorda = {"caja": figura["caja"], "caras": [{"t": 0, "r": [[0, 0, 1, 0, 1, 1] * 5000], "l": []}] * (hojas.MAX_NUMEROS // 60_000 + 1)}
        self.no_guarda(self.con(lambda d: d.update(figuras=[gorda, gorda])), "El proyecto es demasiado grande para el PDF.")


class ElAnteriorYElIdioma(unittest.TestCase):

    def test_el_anterior_pasa_a_la_papelera(self):
        receta = ejemplo("numero-casa")
        d = _datos(receta)[0]

        def deja(tmp):
            carpeta = os.path.join(tmp, "Talla", "numero-casa")
            os.makedirs(carpeta)
            for nombre, crudo in (("Proyecto.pdf", b"%PDF viejo"), ("Presupuesto.pdf", b"%PDF del cliente"), ("numero-casa-p1-1.nc", b"G21")):
                with open(os.path.join(carpeta, nombre), "wb") as f:
                    f.write(crudo)
        r, vio = _guardar(receta, d, antes=deja)
        self.assertTrue(r["ok"], r)
        self.assertEqual(vio["hay"], ["Presupuesto.pdf", "Proyecto.pdf", "numero-casa-p1-1.nc"], "el presupuesto y el código no se tocan")
        self.assertEqual(list(vio["papelera"].values()), [["Proyecto.pdf"]])
        self.assertTrue(next(iter(vio["papelera"])).startswith("proyecto-numero-casa-"))
        self.assertTrue(vio["pdf"]["Proyecto.pdf"].startswith(b"%PDF-1.4"))

    def test_en_ingles_es_otro_nombre_y_otras_palabras(self):
        receta = ejemplo("repisa-con-barra")
        d = _datos(receta)[0]

        def deja(tmp):
            os.makedirs(os.path.join(tmp, "Talla", "repisa-con-barra"))
            with open(os.path.join(tmp, "Talla", "repisa-con-barra", "Proyecto.pdf"), "wb") as f:
                f.write(b"%PDF viejo")
        r, vio = _guardar(receta, d, config={"idioma_ui": "en"}, antes=deja)
        self.assertEqual((r["ok"], r["archivo"], vio["hay"]), (True, "Project.pdf", ["Project.pdf"]), "el de español no queda al lado")
        todo = [t for textos, _ in _leer_pdf(vio["pdf"]["Project.pdf"]) for t in textos]
        for esta in ("PROJECT", "March 10, 2026", "What you need", "How to assemble it", "Step 1", "Made with Talla",
                     "Measures 50 mm printed at 100%"):
            self.assertIn(esta, todo)
        self.assertFalse([t for t in todo if t in ("Lo que necesitas", "Cómo se arma", "Hecho con Talla")])


class LoMismoEnLosTresLados(unittest.TestCase):
    """Lo que el PDF del proyecto repite de otro lado, a propósito: si se separan, el botón no encuentra el PDF, la acción
    corta lo que el script acepta, o el plano del PDF no es el de la pantalla."""

    def test_el_nombre_del_archivo_es_el_que_abre_la_app(self):
        with open(os.path.join(RAIZ, "escritorio", "src", "taller.rs"), encoding="utf-8") as f:
            rust = f.read()
        nombres = re.findall(r'"([^"]+)"', re.search(r"pub const PROYECTOS: \[&str; 2\] = \[([^\]]*)\];", rust).group(1))
        self.assertEqual(sorted(nombres), sorted(hojas.ARCHIVO.values()))
        self.assertIn('Some("proyecto") => "proyecto"', rust)

    def test_la_accion_declara_los_topes_del_script(self):
        for archivo in ("app.json", "acciones.json"):
            with open(os.path.join(RAIZ, archivo), encoding="utf-8") as f:
                a = json.load(f)["acciones"]
            h = a["hojasGuardar"]
            self.assertEqual((h["script"], h["args"], h["entrada"], h["responde"]), ("hojas.py", ["guardar"], "archivo", "hojasGuardadas"))
            self.assertEqual((h["datos"]["datos"]["max"], h["datos"]["receta"]["max"]), (hojas.MAXIMO, hojas.RECETA_MAX))
            self.assertEqual(h["datos"]["receta"]["max"], a["recetaGuardar"]["datos"]["receta"]["max"])
            self.assertIn("proyecto", a["carpetaAbrir"]["datos"]["que"]["valores"])

    def test_la_interfaz_manda_menos_que_el_tope(self):
        """ui/app.js deja sin dibujo los pasos (y después el proyecto abierto) antes de pasar estos topes: si los pasa, la app
        rechaza el PDF entero."""
        with open(os.path.join(RAIZ, "ui", "app.js"), encoding="utf-8") as f:
            js = f.read()
        letras, numeros = map(int, re.search(r"const HOJAS_MAX = (\d+), HOJAS_NUMEROS = (\d+);", js).groups())
        self.assertLess(letras, hojas.MAXIMO)
        self.assertLess(numeros, hojas.MAX_NUMEROS)

    def test_la_pantalla_carga_el_motor_del_pdf_despues_de_lo_que_usa(self):
        with open(os.path.join(RAIZ, "ui", "index.html"), encoding="utf-8") as f:
            scripts = re.findall(r'<script src="([^"]+)"></script>', f.read())
        self.assertIn("motor/hojas.js", scripts)
        for antes in ("motor/geometria.js", "motor/cuerpos.js", "motor/plano.js", "motor/dibujo.js"):
            self.assertLess(scripts.index(antes), scripts.index("motor/hojas.js"), antes)
        self.assertLess(scripts.index("motor/hojas.js"), scripts.index("app.js"))

    def test_el_plano_del_pdf_es_el_de_la_pantalla(self):
        with open(os.path.join(RAIZ, "ui", "motor", "plano.js"), encoding="utf-8") as f:
            js = f.read()
        hoja = re.search(r"P\.HOJA = \{ ancho: (\d+), alto: (\d+), margen: (\d+) \};", js).groups()
        self.assertEqual(tuple(float(v) for v in hoja), (hojas.HOJA["ancho"], hojas.HOJA["alto"], hojas.HOJA["margen"]))
        for nombre in ("COTA", "ENTRE", "TEXTO", "PIE"):
            self.assertEqual(float(re.search(r"const %s = ([\d.]+);" % nombre, js).group(1)), getattr(hojas, nombre), nombre)
        divisores = re.search(r"for \(const d of \[([^\]]+)\]\)", js).group(1)
        self.assertEqual([float(v) for v in divisores.split(",")], [float(v) for v in hojas.DIVISORES])


if __name__ == "__main__":
    unittest.main()
