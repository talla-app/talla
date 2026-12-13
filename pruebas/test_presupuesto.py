"""El presupuesto: la hoja en PDF (bin/hoja_pdf.py) y guardarlo (bin/presupuesto.py).

    python3 -m unittest discover -s pruebas -p 'test_presupuesto.py'
Cada prueba corre con una carpeta temporal: nunca toca datos reales. Lo común está en pruebas/apoyo.py.
"""
import json
import random
import re
import os
import subprocess
import unittest

from apoyo import RAIZ, _leer_pdf, correr

import hoja_pdf  # noqa: E402  (apoyo deja bin/ en sys.path)


class LaHojaEnPDF(unittest.TestCase):
    """bin/hoja_pdf.py: el PDF se escribe a mano, así que se revisa que esté bien armado y que diga lo que se le pidió."""

    def test_el_archivo_esta_bien_armado(self):
        h = hoja_pdf.Hoja("Presupuesto: Banco nórdico", "Taller Soto")
        for n in range(3):
            h.pagina()
            h.texto(50, 60, f"Hoja {n + 1}", 12, n == 1)
            h.linea(50, 70, 500, 70)
            h.caja(50, 80, 100, 40, relleno=0.9, borde=0.2)
            h.figura([[0, 0, 100, 0, 100, 100], [20, 20, 40, 20, 40, 40]], 0.8)
            h.trazos([[0, 0, 100, 0], [5, 5]], False)
        crudo = h.bytes("20260310120000")
        hojas = _leer_pdf(crudo)
        self.assertEqual([t for t, _ in hojas], [["Hoja 1"], ["Hoja 2"], ["Hoja 3"]])
        self.assertIn(b"/F1 12 Tf", hojas[0][1])
        self.assertIn(b"/F2 12 Tf", hojas[1][1], "la negra va con su letra")
        self.assertIn(b"f*", hojas[0][1], "los huecos de una figura se ven con la regla par-impar")
        self.assertIn(b"/CreationDate (D:20260310120000Z)", crudo)
        self.assertIn(b"/Producer (Talla)", crudo)
        self.assertIn(b"/MediaBox [0 0 595.28 841.89]", crudo)
        self.assertIn(b"/Title <FEFF" + "Presupuesto: Banco nórdico".encode("utf-16-be").hex().upper().encode(), crudo)

    def test_un_documento_sin_nada_igual_es_un_pdf(self):
        self.assertEqual(_leer_pdf(hoja_pdf.Hoja().bytes())[0][0], [])
        self.assertNotIn(b"/CreationDate", hoja_pdf.Hoja().bytes("ayer"))

    def test_lo_que_se_escribe_se_lee_igual(self):
        raros = ["Ana (Pérez)", "a\\b", "((", "))", "\\", ")\\(", "50 % de abono — ¿vale?", "«Ñandú» × 3 · 15 mm", "€ 20", "x" * 300]
        h = hoja_pdf.Hoja()
        for i, t in enumerate(raros):
            h.texto(50, 60 + i * 14, t)
        self.assertEqual(_leer_pdf(h.bytes())[0][0], raros)

    def test_los_controles_y_lo_que_la_letra_no_tiene(self):
        h = hoja_pdf.Hoja()
        h.texto(50, 60, "uno\ndos\ttres\x00\x1b[31m‮")
        h.texto(50, 80, "talla 木 → listo")
        self.assertEqual(_leer_pdf(h.bytes())[0][0], ["uno dos tres  [31m ", "talla ? ? listo"])

    def test_un_numero_que_no_es_un_numero_no_rompe_la_hoja(self):
        h = hoja_pdf.Hoja()
        h.linea(float("nan"), 10, float("inf"), 20, color=float("nan"))
        h.texto(float("-inf"), 30, "sigue", color=(2, -1, float("nan")))
        contenido = _leer_pdf(h.bytes())[0][1]
        self.assertNotRegex(contenido, rb"nan|inf")
        self.assertIn(b"1 0 0 rg", contenido, "un color se queda entre 0 y 1")

    def test_los_anchos_son_los_de_helvetica(self):
        # De las tablas de la fuente (su AFM): «Hello» mide 2278 milésimas en normal y «Total» 2389 en negra.
        self.assertAlmostEqual(hoja_pdf.ancho("Hello", 10), 22.78)
        self.assertAlmostEqual(hoja_pdf.ancho("Total", 10, True), 23.89)
        self.assertEqual(hoja_pdf.ancho("áéíóúñ", 10), hoja_pdf.ancho("aeioun", 10), "una letra con tilde mide lo que su letra")
        self.assertEqual(len(hoja_pdf._NORMAL), 95)
        self.assertEqual(len(hoja_pdf._NEGRA), 95)

    def test_a_la_derecha_y_al_centro_se_alinea_con_el_ancho_de_la_letra(self):
        h = hoja_pdf.Hoja()
        h.texto(500, 100, "Total", 10, True, alinea="derecha")
        h.texto(300, 120, "Hello", 10, alinea="centro")
        donde = [float(x) for x in re.findall(rb"rg ([\d.]+) [\d.]+ Td", _leer_pdf(h.bytes())[0][1])]
        self.assertEqual(donde, [round(500 - 23.89, 2), round(300 - 11.39, 2)])

    def test_los_renglones_nunca_pasan_del_tope(self):
        azar = random.Random(20261207)
        palabras = ["de", "MDF", "terciado", "ensamblado", "Ñuñoa", "15", "mm", "×", "caja-y-espiga", "x" * 70, "W" * 31, "presupuesto,", "(aprox.)"]
        for _ in range(300):
            texto = " ".join(azar.choice(palabras) for _ in range(azar.randint(1, 40)))
            cuerpo, tope, negra = azar.choice([8, 10.5, 24]), azar.choice([60, 140, 495]), azar.random() < 0.3
            salen = hoja_pdf.renglones(texto, cuerpo, tope, negra)
            self.assertTrue(all(hoja_pdf.ancho(r, cuerpo, negra) <= tope + 1e-6 for r in salen), (texto, cuerpo, tope, salen))
            self.assertEqual("".join(salen).replace(" ", ""), texto.replace(" ", ""), "no se pierde ni una letra")
            self.assertTrue(all(r == r.strip() and r for r in salen))
            cortos = hoja_pdf.renglones(texto, cuerpo, tope, negra, maximo=2)
            self.assertLessEqual(len(cortos), 2)
            self.assertTrue(all(hoja_pdf.ancho(r, cuerpo, negra) <= tope + 1e-6 for r in cortos), (texto, cortos))
            if len(salen) > 2:
                self.assertTrue(cortos[-1].endswith("…"), "lo que no cabe se dice con puntos suspensivos")
        self.assertEqual(hoja_pdf.renglones("", 10, 100), [])
        self.assertEqual(hoja_pdf.renglones("   ", 10, 100), [])


#: Un dibujo chico y bien formado, como los que arma TallaDibujo.figura.
FIGURA = {"caja": [0, 0, 100, 80], "caras": [{"t": 2, "r": [[0, 0, 100, 0, 100, 80, 0, 80], [20, 20, 40, 20, 40, 40]],
                                               "l": [[0, 0, 100, 0, 100, 80, 0, 80]], "c": 1},
                                              {"t": 0, "r": [[10, 10, 50, 10, 30, 60]], "l": [[10, 10, 50, 10]]}]}


def _cuenta(**cambios):
    """Un presupuesto como lo manda la interfaz (ui/app/precio.js → cobroDatos), con nombres ficticios."""
    x = {"nombre": "Banco nórdico", "cliente": "Ana Pérez", "taller": "Taller Soto", "nota": "Incluye lijado. No incluye despacho.",
         "moneda": "$", "validez": 15, "detalle": True,
         "hechos": [["Material", "MDF de 15 mm"], ["Medidas", "900 × 300 × 450 mm"], ["Piezas", "5 piezas"], ["Unión", "Caja y espiga"]],
         "lineas": [{"texto": "Material: 1 plancha de MDF de 15 mm", "monto": 24990}, {"texto": "Máquina: 45 min", "monto": 11250}],
         "total": 36240,
         "piezas": [{"nombre": "Lateral", "cantidad": 2, "ancho": 300, "alto": 450, "grueso": 15},
                    {"nombre": "Asiento", "cantidad": 1, "ancho": 900, "alto": 300.5, "grueso": 15}],
         "lleva": ["Cola fría para madera"], "figuras": [FIGURA, FIGURA]}
    x.update(cambios)
    return x


class GuardarElPresupuesto(unittest.TestCase):
    """bin/presupuesto.py: la cuenta llega hecha desde la interfaz, y aquí no se le cree. Si no cuadra, no hay PDF."""

    HOY = {"TALLA_HOY": "2026-03-10"}

    def guardar(self, datos, ident="banco-nordico", config=None, antes=None):
        def mira(carpeta_datos):
            casa = os.path.dirname(carpeta_datos)
            talla, papelera = os.path.join(casa, "Talla"), os.path.join(carpeta_datos, "papelera")
            proyecto = os.path.join(talla, "banco-nordico")
            pdf = None
            for nombre in ("Presupuesto.pdf", "Quote.pdf"):
                if os.path.isfile(os.path.join(proyecto, nombre)):
                    with open(os.path.join(proyecto, nombre), "rb") as f:
                        pdf = f.read()
            return {"proyectos": sorted(os.listdir(talla)) if os.path.isdir(talla) else [],
                    "hay": sorted(os.listdir(proyecto)) if os.path.isdir(proyecto) else [], "pdf": pdf,
                    "papelera": {c: {a: open(os.path.join(papelera, c, a), "rb").read() for a in sorted(os.listdir(os.path.join(papelera, c)))}
                                 for c in sorted(os.listdir(papelera))} if os.path.isdir(papelera) else {}}
        entrada = {"id": ident, "datos": datos if isinstance(datos, str) else json.dumps(datos)}
        return correr("presupuesto.py", "guardar", entrada=entrada, config=config or {}, despues=mira, antes=antes, entorno_mas=self.HOY)

    def test_guarda_el_pdf_con_el_cliente_y_el_total(self):
        r, vio = self.guardar(_cuenta())
        self.assertEqual((r["ok"], r["archivo"], r["paginas"]), (True, "Presupuesto.pdf", 2), r)
        self.assertTrue(r["carpeta"].endswith(os.path.join("Talla", "banco-nordico")))
        self.assertEqual((vio["hay"], vio["papelera"]), (["Presupuesto.pdf"], {}))
        (uno, _), (dos, _) = _leer_pdf(vio["pdf"])
        for esta in ("Taller Soto", "10 de marzo de 2026", "PRESUPUESTO", "Banco nórdico", "Para Ana Pérez", "MATERIAL", "MDF de 15 mm",
                     "Material: 1 plancha de MDF de 15 mm", "$24.990", "Máquina: 45 min", "$11.250", "Total", "$36.240",
                     "Incluye lijado. No incluye despacho.", "Este presupuesto vale por 15 días, hasta el 25 de marzo de 2026.",
                     "Hecho con Talla", "1 / 2"):
            self.assertIn(esta, uno)
        for esta in ("Cómo está hecho", "Las piezas", "Lateral", "2", "300 × 450 × 15 mm", "Asiento", "900 × 300,5 × 15 mm", "También lleva",
                     "Cola fría para madera", "Las medidas van en milímetros. Los dibujos no están a escala.", "2 / 2"):
            self.assertIn(esta, dos)
        self.assertEqual(uno.count("$36.240"), 1)

    def test_sin_el_detalle_el_cliente_ve_solo_el_total(self):
        r, vio = self.guardar(_cuenta(detalle=False))
        uno = _leer_pdf(vio["pdf"])[0][0]
        self.assertTrue(r["ok"])
        self.assertIn("$36.240", uno)
        for no in ("Material: 1 plancha de MDF de 15 mm", "$24.990", "Máquina: 45 min", "$11.250"):
            self.assertNotIn(no, uno)

    def test_si_los_montos_no_suman_el_total_no_se_guarda(self):
        for total in (36239, 36241, 1, 24990):
            r, vio = self.guardar(_cuenta(total=total))
            self.assertEqual((r["ok"], r["error"], vio["proyectos"]), (False, "Los montos no suman el total. No se guardó nada.", []), total)

    def test_lo_que_no_se_entiende_no_se_guarda(self):
        linea = lambda **c: [{"texto": "Máquina: 45 min", "monto": 11250, **c}]   # noqa: E731
        casos = [
            (_cuenta(lineas=[], total=0), "Anota al menos un valor para sacar la cuenta."),
            (_cuenta(lineas="muchas"), "Anota al menos un valor para sacar la cuenta."),
            (_cuenta(lineas=linea(monto=0), total=0), "Una línea del presupuesto no se entiende. No se guardó nada."),
            (_cuenta(lineas=linea(monto=-5), total=-5), "Una línea del presupuesto no se entiende. No se guardó nada."),
            (_cuenta(lineas=linea(monto=10.5), total=10.5), "Una línea del presupuesto no se entiende. No se guardó nada."),
            (_cuenta(lineas=linea(monto="11250"), total=11250), "Una línea del presupuesto no se entiende. No se guardó nada."),
            (_cuenta(lineas=linea(monto=True), total=1), "Una línea del presupuesto no se entiende. No se guardó nada."),
            (_cuenta(lineas=linea(monto=float("nan")), total=1), "Una línea del presupuesto no se entiende. No se guardó nada."),
            (_cuenta(lineas=linea(monto=2_000_000_000), total=2_000_000_000), "Una línea del presupuesto no se entiende. No se guardó nada."),
            (_cuenta(lineas=linea(texto=" \n "), total=11250), "Una línea del presupuesto no se entiende. No se guardó nada."),
            (_cuenta(lineas=["Máquina"], total=11250), "Una línea del presupuesto no se entiende. No se guardó nada."),
            (_cuenta(lineas=linea() * 9, total=11250 * 9), "Una línea del presupuesto no se entiende. No se guardó nada."),
            (_cuenta(total="36240"), "Los montos no suman el total. No se guardó nada."),
            (_cuenta(total=True), "Los montos no suman el total. No se guardó nada."),
            (_cuenta(nombre=""), "No me llegó el presupuesto."),
            (_cuenta(nombre=7), "No me llegó el presupuesto."),
            ("esto no es JSON", "No me llegó el presupuesto."),
            ("[1, 2]", "No me llegó el presupuesto."),
            (json.dumps(_cuenta(relleno="x" * 4_000_000)), "No me llegó el presupuesto."),
        ]
        for datos, error in casos:
            r, vio = self.guardar(datos)
            self.assertEqual((r["ok"], r["error"], vio["proyectos"]), (False, error, []), str(datos)[:160])

    def test_un_dibujo_que_no_se_entiende_no_se_guarda(self):
        cara = FIGURA["caras"][0]
        malos = [
            "un banco", {"caja": [0, 0, 100, 80]}, {**FIGURA, "caras": []}, {**FIGURA, "caja": [0, 0, 0, 80]}, {**FIGURA, "caja": [0, 0, 100]},
            {**FIGURA, "caja": [0, 0, "100", 80]}, {**FIGURA, "caja": [0, 0, float("inf"), 80]}, {**FIGURA, "caja": [0, 0, True, 80]},
            {**FIGURA, "caras": [{**cara, "t": 7}]}, {**FIGURA, "caras": [{**cara, "t": True}]}, {**FIGURA, "caras": [{**cara, "r": [[0, 0, 1, 1]]}]},
            {**FIGURA, "caras": [{**cara, "r": [[0, 0, 1, 1, 2, 2, 3]]}]}, {**FIGURA, "caras": [{**cara, "l": [[0, 0, "1", 1]]}]},
            {**FIGURA, "caras": [{**cara, "l": [[0, 0, float("nan"), 1]]}]}, {**FIGURA, "caras": [{**cara, "l": "M0 0L1 1"}]},
            {**FIGURA, "caras": [{**cara, "r": [[0, 0, 1e9, 1, 2, 2]]}]}, {**FIGURA, "caras": ["cara"]},
        ]
        for malo in malos:
            r, vio = self.guardar(_cuenta(figuras=[FIGURA, malo]))
            self.assertEqual((r["ok"], r["error"], vio["proyectos"]), (False, "El dibujo del proyecto no se entiende. No se guardó nada.", []), str(malo)[:120])

    def test_sin_dibujo_y_sin_piezas_igual_hay_presupuesto(self):
        r, vio = self.guardar(_cuenta(figuras=[], piezas=[], lleva=[], hechos=[], nota="", cliente="", taller=""))
        self.assertEqual((r["ok"], r["paginas"]), (True, 1), r)
        uno = _leer_pdf(vio["pdf"])[0][0]
        self.assertEqual([t for t in uno if t.startswith("Para")], [])
        self.assertIn("$36.240", uno)
        self.assertIn("1 / 1", uno)

    def test_lo_que_sobra_o_viene_raro_se_bota_sin_botar_el_presupuesto(self):
        r, vio = self.guardar(_cuenta(
            hechos=[["Material", "MDF"], "suelto", ["", "sin rótulo"], ["Sin valor", ""], ["Uno", "dos", "tres"]] + [[f"Dato {i}", "x"] for i in range(20)],
            piezas=[{"nombre": "Buena", "cantidad": 1, "ancho": 10, "alto": 20, "grueso": 3}, {"nombre": "Sin medida", "cantidad": 1, "ancho": 10},
                    {"nombre": "Negativa", "cantidad": 1, "ancho": -10, "alto": 20, "grueso": 3}, {"nombre": "Cero", "cantidad": 0, "ancho": 10, "alto": 20, "grueso": 3},
                    "pieza", {"nombre": "", "cantidad": 1, "ancho": 10, "alto": 20, "grueso": 3}],
            lleva=["Tornillos", 5, "", None], validez="quince", moneda="", detalle="sí"))
        self.assertTrue(r["ok"], r)
        (uno, _), (dos, _) = _leer_pdf(vio["pdf"])
        self.assertEqual([t for t in uno if t.startswith("DATO")], ["DATO 0", "DATO 1", "DATO 2"], "se miran los ocho primeros y se botan los malos")
        self.assertIn("Buena", dos)
        for no in ("Sin medida", "Negativa", "Cero", "pieza"):
            self.assertNotIn(no, dos)
        self.assertEqual([t for t in dos if t == "5"], [])
        self.assertEqual([t for t in uno if "vale por" in t], [], "sin días de validez no se promete nada")
        self.assertIn("$36.240", uno, "sin signo, pesos")
        self.assertNotIn("$24.990", uno, "el detalle solo sale con un sí de verdad")

    def test_los_textos_de_la_persona_llegan_limpios_y_cortos(self):
        r, vio = self.guardar(_cuenta(cliente="\x00Ana\n(Pérez)\\ ‮" + "x" * 500, taller="Taller\tSoto\r\n" + "y" * 500, nota="z " * 1000,
                                      nombre="Banco\x1b[31m " + "w" * 500, moneda="PESOS$"))
        self.assertTrue(r["ok"], r)
        uno = _leer_pdf(vio["pdf"])[0][0]
        para = [t for t in uno if t.startswith("Para ")][0]
        self.assertEqual(para, "Para " + ("Ana (Pérez)\\ " + "x" * 500)[:80])
        self.assertIn(("Taller Soto " + "y" * 500)[:80], uno)
        self.assertIn("PESO36.240", uno, "el signo de la moneda, cuatro letras a lo más")
        self.assertLessEqual(sum(len(t) for t in uno if set(t) <= set("z …")), 300 + 5)
        self.assertFalse(any(ord(c) < 32 or c == "‮" for t in uno for c in t))
        self.assertLessEqual(sum(1 for t in uno if "w" * 10 in t), 2, "un nombre larguísimo ocupa dos renglones y no más")

    def test_un_id_que_sale_de_la_carpeta_no_pasa(self):
        for ident in ("../banco-nordico", "Banco", "", "banco/nordico", "-banco", "b" * 81, 7, None, "banco nordico"):
            r, vio = self.guardar(_cuenta(), ident=ident)
            self.assertEqual((r["ok"], vio["proyectos"]), (False, []), repr(ident))

    def test_el_presupuesto_anterior_va_a_la_papelera_y_el_codigo_no_se_toca(self):
        def antes(casa):
            proyecto = os.path.join(casa, "Talla", "banco-nordico")
            os.makedirs(proyecto)
            for nombre, dice in (("Presupuesto.pdf", b"el de ayer"), ("Quote.pdf", b"yesterday's"), ("LEEME.txt", b"el orden"),
                                 ("banco-nordico-p1-1-espiral-arriba-6.nc", b"G0 Z15")):
                with open(os.path.join(proyecto, nombre), "wb") as f:
                    f.write(dice)
        r, vio = self.guardar(_cuenta(), antes=antes)
        self.assertTrue(r["ok"], r)
        self.assertEqual(vio["hay"], ["LEEME.txt", "Presupuesto.pdf", "banco-nordico-p1-1-espiral-arriba-6.nc"])
        self.assertTrue(vio["pdf"].startswith(b"%PDF-1.4"))
        (carpeta, guardado), = vio["papelera"].items()
        self.assertRegex(carpeta, r"^presupuesto-banco-nordico-\d{13}$")
        self.assertEqual(guardado, {"Presupuesto.pdf": b"el de ayer", "Quote.pdf": b"yesterday's"})

    def test_en_ingles_se_llama_quote_y_dice_lo_mismo(self):
        r, vio = self.guardar(_cuenta(lineas=[{"texto": "Machine: 45 min", "monto": 1234567}], total=1234567), config={"idioma_ui": "en"})
        self.assertEqual((r["ok"], r["archivo"], vio["hay"]), (True, "Quote.pdf", ["Quote.pdf"]))
        (uno, _), (dos, _) = _leer_pdf(vio["pdf"])
        for esta in ("QUOTE", "For Ana Pérez", "March 10, 2026", "$1,234,567", "This quote is valid for 15 days, until March 25, 2026.", "Made with Talla"):
            self.assertIn(esta, uno)
        for esta in ("How it is built", "The parts", "900 × 300.5 × 15 mm", "It also includes", "Sizes are in millimeters. Drawings are not to scale."):
            self.assertIn(esta, dos)

    def test_la_validez_se_cuenta_desde_hoy(self):
        for dias, dice in ((0, None), (1, "Este presupuesto vale por 1 día, hasta el 11 de marzo de 2026."),
                           (365, "Este presupuesto vale por 365 días, hasta el 10 de marzo de 2027."), (366, None), (-1, None), (1.5, None)):
            r, vio = self.guardar(_cuenta(validez=dias))
            self.assertEqual([t for t in _leer_pdf(vio["pdf"])[0][0] if "vale por" in t], [dice] if dice else [], dias)

    def test_muchas_piezas_siguen_en_otra_hoja_y_ninguna_se_pierde(self):
        piezas = [{"nombre": f"Pieza {i:03d}", "cantidad": 1 + i % 3, "ancho": 100 + i, "alto": 50, "grueso": 15} for i in range(230)]
        r, vio = self.guardar(_cuenta(piezas=piezas, lleva=[f"Herraje número {i}" for i in range(60)]))
        hojas = _leer_pdf(vio["pdf"])
        self.assertEqual((r["ok"], r["paginas"]), (True, len(hojas)))
        self.assertGreater(len(hojas), 4)
        todo = [t for textos, _ in hojas for t in textos]
        self.assertEqual([t for t in todo if t.startswith("Pieza ")], [f"Pieza {i:03d}" for i in range(200)], "doscientas, en su orden y una vez cada una")
        self.assertEqual([t for t in todo if t.startswith("Herraje")], [f"Herraje número {i}" for i in range(40)])
        for n, (textos, contenido) in enumerate(hojas):
            self.assertIn(f"{n + 1} / {len(hojas)}", textos)
            # Nada se escribe debajo del pie ni fuera de la hoja: la base de cada texto queda dentro de la A4.
            alturas = [float(y) for y in re.findall(rb"rg [\d.-]+ ([\d.-]+) Td", contenido)]
            self.assertTrue(all(30 <= y <= 800 for y in alturas), (n, min(alturas), max(alturas)))

    def test_el_dibujo_de_verdad_de_cada_ejemplo_pasa_y_queda_dentro_de_la_hoja(self):
        """Lo que arma ui/motor/dibujo.js (TallaDibujo.figura) es lo que este lado acepta: el contrato del dibujo."""
        guion = """
          const fs = require("fs"), path = require("path");
          for (const f of ["geometria", "cuerpos", "dibujo"]) require(path.join(process.argv[1], "ui/motor", f + ".js"));
          const sale = {};
          for (const a of fs.readdirSync(path.join(process.argv[1], "recetas")).filter((x) => x.endsWith(".json")).sort()) {
            const r = JSON.parse(fs.readFileSync(path.join(process.argv[1], "recetas", a), "utf8"));
            const c = globalThis.TallaCuerpos.de(r);
            sale[r.id] = [globalThis.TallaDibujo.figura(c, {}), globalThis.TallaDibujo.figura(c, { abre: 1 })];
          }
          process.stdout.write(JSON.stringify(sale));
        """
        n = subprocess.run(["node", "-e", guion, RAIZ], capture_output=True, text=True, timeout=60)
        self.assertEqual(n.returncode, 0, n.stderr)
        figuras = json.loads(n.stdout)
        self.assertGreaterEqual(len(figuras), 4)
        import presupuesto
        for ident, (armado, abierto) in figuras.items():
            for f in (armado, abierto):
                leida = presupuesto._figura(f)
                self.assertIsNotNone(leida, ident)
                self.assertEqual(len(leida[1]), len(f["caras"]))
        r, vio = self.guardar(_cuenta(figuras=figuras["banco-nordico"]))
        self.assertTrue(r["ok"], r)
        for _, contenido in _leer_pdf(vio["pdf"]):
            puntos = re.findall(rb"([\d.-]+) ([\d.-]+) [ml]\b", contenido)
            self.assertGreater(len(puntos), 50)
            self.assertTrue(all(49 <= float(x) <= 546 and 40 <= float(y) <= 800 for x, y in puntos), "el dibujo no sale de los márgenes")

    def test_la_accion_declarada_manda_todo_por_archivo(self):
        with open(os.path.join(RAIZ, "acciones.json"), encoding="utf-8") as f:
            a = json.load(f)["acciones"]["presupuestoGuardar"]
        self.assertEqual((a["entrada"], a["args"], a["script"]), ("archivo", ["guardar"], "presupuesto.py"))


if __name__ == "__main__":
    unittest.main()
