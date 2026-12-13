"""El código G: el revisor independiente (bin/codigo_revisa.py) y guardarlo (bin/codigo.py).

    python3 -m unittest discover -s pruebas -p 'test_codigo.py'
Cada prueba corre con una carpeta temporal: nunca toca datos reales. Lo común está en pruebas/apoyo.py.
"""
import json
import re
import os
import unittest

from apoyo import RAIZ, correr, ejemplo

import codigo_revisa  # noqa: E402  (apoyo deja bin/ en sys.path)


PROGRAMA = """(TALLA 2 - caja-sin-tornillos - PANO 1 DE 1 - PROGRAMA 1 DE 1)
(CONTROL MACH3)
(FRESA espiral-arriba-6 D6.000 L22.000)
(MATERIAL mdf G15.000)
(PANO 300.000 x 400.000)
(CERO: X0 Y0 EN LA ESQUINA DE ADELANTE A LA IZQUIERDA DEL PANO. Z0 ARRIBA DEL MATERIAL)
G21 G90 G17 G40 G49 G80 G94
G0 Z15.000
M3 S18000
G4 P5
(base 1: contorno)
G0 X50.000 Y50.000
G0 Z2.000
G1 Z0.000 F600
G1 X70.000 Z-3.000
G1 X150.000 F2000
G1 Y150.000
G1 X50.000
G1 Y50.000
G1 X70.000
G1 X90.000 Z-6.000 F600
G1 X150.000 F2000
G0 Z15.000
M5
M30
""".replace("\n", "\r\n")


#: El mismo programa, escrito a mano para cada control: qué cambia de uno a otro. Sale de la documentación de cada control
#: (AGENTS.md, «Los controles»), no de ui/motor/codigo.js.
_PREPARA = "G21 G90 G17 G40 G49 G80 G94"
_DE_CADA_CONTROL = {
    "mach3": ("MACH3", _PREPARA, "G4 P5", "M30"),
    "grbl": ("GRBL", _PREPARA, "G4 P5", "M2"),
    "mach4": ("MACH4", _PREPARA, "G4 P5.0", "M30"),
    "linuxcnc": ("LINUXCNC", _PREPARA + "\r\nG64 P0.05", "G4 P5", "M2"),
}


def programa_para(control):
    marca, prepara, espera, fin = _DE_CADA_CONTROL[control]
    for viejo in ("(CONTROL MACH3)\r\n", _PREPARA + "\r\n", "\r\nG4 P5\r\n", "\r\nM30\r\n"):
        assert PROGRAMA.count(viejo) == 1, viejo
    return (PROGRAMA.replace("(CONTROL MACH3)\r\n", f"(CONTROL {marca})\r\n").replace(_PREPARA + "\r\n", prepara + "\r\n")
            .replace("\r\nG4 P5\r\n", f"\r\n{espera}\r\n").replace("\r\nM30\r\n", f"\r\n{fin}\r\n"))


class ElRevisorDelCodigo(unittest.TestCase):
    """bin/codigo_revisa.py lee el texto que va a la máquina. Aquí cada regla se prueba con un programa escrito a mano: una
    línea cambiada, una regla. Los programas de verdad los revisa pruebas/corte.mjs."""

    def revisa(self, texto, grueso=15, superficie=(600, 900), **mas):
        datos, problemas = codigo_revisa.revisar(texto, grueso, superficie, **mas)
        return datos, [p["frase"].format(**p["valores"]) for p in problemas]

    def dice(self, control, texto):
        return self.revisa(texto, control=control)[1]

    def test_cada_control_lee_su_programa(self):
        self.assertEqual(programa_para("mach3"), PROGRAMA)
        for control, (marca, *_) in _DE_CADA_CONTROL.items():
            datos, problemas = self.revisa(programa_para(control), control=control)
            self.assertEqual(problemas, [], control)
            self.assertEqual((datos["control"], datos["hondo"], datos["caja"]), (control, 6.0, [50.0, 50.0, 150.0, 150.0]), control)
        self.assertEqual(self.revisa(PROGRAMA)[0]["control"], "mach3")

    def test_un_archivo_sirve_para_un_solo_control(self):
        """El programa de un control no pasa la revisión de otro, y lo primero que se dice es para cuál es."""
        for de, (marca_de, *_) in _DE_CADA_CONTROL.items():
            for para, (marca_para, *_) in _DE_CADA_CONTROL.items():
                if de == para:
                    continue
                dice = self.dice(para, programa_para(de))
                self.assertTrue(dice, f"{de} pasó como {para}")
                self.assertEqual(dice[0], f"el programa es para {marca_de} y la máquina anotada en Ajustes usa {marca_para}")
        # Sin decirle el control, revisa para el de fábrica.
        self.assertEqual(self.revisa(programa_para("grbl"))[1][0], "el programa es para GRBL y la máquina anotada en Ajustes usa MACH3")

    def test_una_orden_de_otro_control_no_pasa(self):
        """Con el rótulo cambiado tampoco: lo frena la orden que ese control no lee como la escribió el otro."""
        frena = {
            ("mach3", "grbl"): "no es una orden que Talla escriba",          # termina con M30 y GRBL lleva M2
            ("grbl", "mach3"): "no es una orden que Talla escriba",
            ("mach3", "mach4"): "la espera no está escrita como la lee MACH4",   # G4 P5 sin el punto
            ("mach4", "mach3"): "la espera no está escrita como la lee MACH3",
            ("grbl", "linuxcnc"): "antes de terminar su preparación",         # le falta G64 P0.05
            ("linuxcnc", "grbl"): "no es una orden que Talla escriba",        # trae G64, que GRBL no lleva
            ("mach3", "linuxcnc"): "antes de terminar su preparación",
            ("linuxcnc", "mach3"): "no es una orden que Talla escriba",
            ("mach4", "linuxcnc"): "antes de terminar su preparación",
            ("linuxcnc", "mach4"): "no es una orden que Talla escriba",
            ("grbl", "mach4"): "la espera no está escrita como la lee MACH4",
            ("mach4", "grbl"): "la espera no está escrita como la lee GRBL",
        }
        for de, (marca_de, *_) in _DE_CADA_CONTROL.items():
            for para, (marca_para, *_) in _DE_CADA_CONTROL.items():
                if de == para:
                    continue
                disfrazado = programa_para(de).replace(f"(CONTROL {marca_de})", f"(CONTROL {marca_para})")
                dice = self.dice(para, disfrazado)
                self.assertTrue(any(frena[(de, para)] in d for d in dice), f"{de} con el rótulo de {para}: dijo {dice}")
                self.assertFalse(any("es para" in d for d in dice), dice)

    def test_la_espera_del_husillo_se_escribe_como_la_lee_cada_control(self):
        """«G4 P5» son 5 segundos en Mach3 (con su ajuste de fábrica), en GRBL y en LinuxCNC. El manual de Mach4 la escribe con
        punto decimal. Cada control tiene una sola forma de escribirla, y sin la espera la fresa entra con el husillo partiendo."""
        for control, mala in (("mach3", "G4 P5.0"), ("mach3", "G04 P5"), ("mach3", "G4 P005"), ("mach3", "G4 P5000"),
                              ("grbl", "G4 P5.0"), ("linuxcnc", "G4 P5.0"),
                              ("mach4", "G4 P5"), ("mach4", "G4 P5.00"), ("mach4", "G4 P5000"), ("mach4", "G4 P5000.0")):
            marca, _, espera, _ = _DE_CADA_CONTROL[control]
            dice = self.dice(control, programa_para(control).replace(f"\r\n{espera}\r\n", f"\r\n{mala}\r\n"))
            self.assertTrue(any(f"la espera no está escrita como la lee {marca}" in d for d in dice), f"{control}, {mala}: dijo {dice}")
        for control, mala in (("mach3", "G4 P0"), ("mach3", "G4 P31"), ("mach3", "G4 P99"), ("mach4", "G4 P0.0"), ("mach4", "G4 P0.9"), ("mach4", "G4 P30.1"), ("grbl", "G4 P60")):
            _, _, espera, _ = _DE_CADA_CONTROL[control]
            dice = self.dice(control, programa_para(control).replace(f"\r\n{espera}\r\n", f"\r\n{mala}\r\n"))
            self.assertTrue(any("espera fuera de lo normal" in d for d in dice), f"{control}, {mala}: dijo {dice}")
        # Lo que ni siquiera es un número bien escrito tampoco pasa, se diga como se diga.
        for control, mala in (("mach3", "G4 P5."), ("grbl", "G4 P.5"), ("mach4", "G4 P5."), ("mach4", "G4 P 5.0"), ("linuxcnc", "G4 S5"), ("mach3", "G4")):
            _, _, espera, _ = _DE_CADA_CONTROL[control]
            self.assertTrue(self.dice(control, programa_para(control).replace(f"\r\n{espera}\r\n", f"\r\n{mala}\r\n")), f"{control}, {mala}")
        for control, buena in (("mach3", "G4 P1"), ("mach3", "G4 P30"), ("mach4", "G4 P1.0"), ("mach4", "G4 P30.0"), ("linuxcnc", "G4 P8")):
            _, _, espera, _ = _DE_CADA_CONTROL[control]
            self.assertEqual(self.dice(control, programa_para(control).replace(f"\r\n{espera}\r\n", f"\r\n{buena}\r\n")), [], f"{control}, {buena}")
        # Sin la espera la fresa entra con el husillo partiendo: tampoco pasa. Y la espera vale después de prender, no antes.
        for control, (_, _, espera, _) in _DE_CADA_CONTROL.items():
            bueno = programa_para(control)
            self.assertEqual(self.dice(control, bueno.replace(f"\r\n{espera}\r\n", "\r\n")),
                             [f"línea {14 if control == 'linuxcnc' else 13}: corta sin esperar a que el husillo tome sus vueltas"], control)
            antes = bueno.replace(f"M3 S18000\r\n{espera}\r\n", f"{espera}\r\nM3 S18000\r\n")
            self.assertNotEqual(antes, bueno)
            self.assertTrue(any("sin esperar a que el husillo" in d for d in self.dice(control, antes)), control)

    def test_la_preparacion_de_cada_control(self):
        for control in _DE_CADA_CONTROL:
            bueno = programa_para(control)
            for viejo, nuevo in ((_PREPARA + "\r\n", ""), (_PREPARA, "G20 G90 G17 G40 G49 G80 G94"), (_PREPARA, "G21 G91 G17 G40 G49 G80 G94"),
                                 (_PREPARA, "G21 G90"), (_PREPARA, "G21 G90 G17 G40 G49 G80 G94 G54"), (_PREPARA, "G21  G90 G17 G40 G49 G80 G94")):
                self.assertEqual(bueno.count(viejo), 1)
                self.assertTrue(self.dice(control, bueno.replace(viejo, nuevo)), f"{control}: {viejo!r} → {nuevo!r}")
            dos = self.dice(control, bueno.replace("(base 1: contorno)", _PREPARA))
            self.assertTrue(any("se prepara dos veces" in d for d in dos), f"{control}: dijo {dos}")
        ngc = programa_para("linuxcnc")
        for mala in ("G64", "G64 P0.5", "G64 P0.050", "G64 P0.05 Q0.05", "G61", "G61.1", "G64 P-0.05"):
            dice = self.dice("linuxcnc", ngc.replace("G64 P0.05", mala))
            self.assertTrue(dice, mala)
        al_reves = self.dice("linuxcnc", ngc.replace(_PREPARA + "\r\nG64 P0.05", "G64 P0.05\r\n" + _PREPARA))
        self.assertTrue(any("antes de terminar su preparación" in d for d in al_reves), al_reves)
        # La línea que rompe la preparación se revisa igual: la cuenta de la fresa sigue y no salen errores de arrastre.
        self.assertEqual(self.dice("linuxcnc", ngc.replace("G64 P0.05\r\n", "")),
                         ["línea 8: el programa hace algo antes de terminar su preparación: milímetros, posiciones absolutas y lo que pide su control"])
        for control in ("mach3", "grbl", "mach4"):
            dice = self.dice(control, programa_para(control).replace(_PREPARA, _PREPARA + "\r\nG64 P0.05"))
            self.assertTrue(any("no es una orden que Talla escriba" in d for d in dice), f"{control}: dijo {dice}")

    def test_el_fin_de_cada_control(self):
        """M30 en Mach3 y en Mach4 (termina y rebobina). M2 en GRBL y en LinuxCNC, donde M30 además cambia de palé."""
        for control, (_, _, _, fin) in _DE_CADA_CONTROL.items():
            bueno = programa_para(control)
            otro = "M2" if fin == "M30" else "M30"
            for malo in (otro, "M02", "M030", fin + " " + fin, "M1", "M0", "M60", "M99"):
                dice = self.dice(control, bueno.replace(f"\r\n{fin}\r\n", f"\r\n{malo}\r\n"))
                self.assertTrue(dice, f"{control}: {malo}")
            sin = self.dice(control, bueno.replace(f"\r\n{fin}\r\n", "\r\n"))
            self.assertEqual(sin, [f"el programa no termina con su fin ({fin})"], control)

    def test_un_comentario_que_un_control_toma_como_orden_no_pasa(self):
        """En LinuxCNC «(MSG,…)» saca un mensaje, «(LOGOPEN,…)» abre un archivo y «(PROBEOPEN …)» otro. Se frena en todos los
        controles: un archivo de Talla no trae ninguno."""
        for mala in ("(MSG, hola)", "(msg,hola)", "( M S G , hola)", "(DEBUG, x)", "(PRINT, x)", "(LOG, x)", "(LOGOPEN,datos.txt)", "(LOGAPPEND,datos.txt)",
                     "(LOGCLOSE)", "(logclose 2: contorno)", "(PROBEOPEN datos.txt)", "(probeopen: contorno)", "(PROBECLOSE)", "(ABORT, fin)",
                     "(WORKPIECE, x)", "(AXIS,stop)"):
            for control in _DE_CADA_CONTROL:
                dice = self.dice(control, programa_para(control).replace("(base 1: contorno)", mala))
                self.assertEqual(dice, [f"línea {12 if control == 'linuxcnc' else 11}: un comentario que la máquina toma como una orden"], f"{control}: {mala}")
        for buena in ("(msg 2: contorno)", "(log: hueco 1)", "(axis: contorno)", "(PIEZA probeopen: contorno)", "(debug 1: contorno)", "(base 1: contorno, msg)"):
            for control in _DE_CADA_CONTROL:
                self.assertEqual(self.dice(control, programa_para(control).replace("(base 1: contorno)", buena)), [], f"{control}: {buena}")

    def test_sin_saber_el_control_no_revisa(self):
        for malo in ("fanuc", "", "MACH3", "Mach3", None, 3, ["mach3"], "__class__"):
            self.assertEqual(self.dice(malo, PROGRAMA), ["no sé para qué control hay que revisar el programa"], malo)
        self.assertEqual(self.cambia("(CONTROL MACH3)", "(CONTROL FANUC)"), ["el programa es para un control que Talla no conoce"])
        for mala in ("(CONTROL mach3)", "(CONTROL)", "(CONTROL MACH3 GRBL)", "(CONTROL: MACH3)", "( CONTROL MACH3)", "(CONTROL MACH3) (GRBL)"):
            self.assertEqual(self.cambia("(CONTROL MACH3)", mala), ["la cabecera del programa no es la de Talla"], mala)
        self.assertEqual(self.cambia("(CONTROL MACH3)\r\n", ""), ["la cabecera del programa no es la de Talla"], "un archivo de la versión 1 no trae el control")

    def cambia(self, viejo, nuevo):
        self.assertEqual(PROGRAMA.count(viejo), 1, viejo)
        return self.revisa(PROGRAMA.replace(viejo, nuevo))[1]

    def frena(self, viejo, nuevo, patron):
        dice = self.cambia(viejo, nuevo)
        self.assertTrue(any(re.search(patron, d) for d in dice), f"{viejo!r} → {nuevo!r}: dijo {dice}")

    def test_un_programa_bueno_pasa_y_cuenta_lo_que_trae(self):
        datos, problemas = self.revisa(PROGRAMA)
        self.assertEqual(problemas, [])
        self.assertEqual((datos["proyecto"], datos["pano"], datos["panos"], datos["fresa"], datos["diametro"]),
                         ("caja-sin-tornillos", 1, 1, "espiral-arriba-6", 6.0))
        self.assertEqual((datos["ancho"], datos["largo"], datos["rpm"], datos["hondo"]), (300.0, 400.0, 18000, 6.0))
        self.assertEqual(datos["caja"], [50.0, 50.0, 150.0, 150.0])
        self.assertGreater(datos["minutos"], 0)
        self.assertAlmostEqual(datos["corte"], 20.2 + 80 + 100 + 100 + 100 + 20 + 20.2 + 60, delta=0.5)

    def test_con_fin_de_linea_de_unix_tambien_se_lee(self):
        self.assertEqual(self.revisa(PROGRAMA.replace("\r\n", "\n"))[1], [])

    def test_lo_que_no_es_una_orden_de_talla_no_pasa(self):
        for mala in ("G28 X0.000", "T2 M6", "G2 X60.000 Y60.000 I5.000 J0.000", "G91", "G20", "M8", "G1 X1e3", "G0 X50.000 X60.000",
                     "G1 X60.000 F600 F700", "G0 X60.000 F600", "%", "N10 G0 X60.000", "G0X60.000", "G53 G0 Z0.000", "G1 A90.000"):
            dice = self.cambia("G0 X50.000 Y50.000", "G0 X50.000 Y50.000\r\n" + mala)
            self.assertTrue(dice, mala)

    def test_el_material_y_la_maquina(self):
        self.assertTrue(any("receta dice" in d for d in self.revisa(PROGRAMA, grueso=18)[1]))
        self.assertTrue(any("alcanza" in d for d in self.revisa(PROGRAMA, superficie=(250, 900))[1]))
        self.assertTrue(self.revisa(PROGRAMA, superficie=None)[1])
        self.frena("D6.000 L22.000", "D8.000 L30.000", "tuerca")
        self.frena("D6.000 L22.000", "D6.000 L30.000", "corta")
        self.frena("(TALLA 2 -", "(TALLA 3 -", "versión")
        self.frena("(TALLA 2 -", "(TALLA 1 -", "versión")
        self.frena("PANO 1 DE 1 -", "PANO 2 DE 1 -", "numera")

    def test_la_fresa_no_entra_en_la_franja_libre(self):
        """La franja de cada orilla es de las prensas. El programa de prueba corta entre 50 y 150 con una fresa de 6: lo
        menos que deja libre son 47 mm."""
        self.assertEqual(self.revisa(PROGRAMA, margen=47)[1], [])
        dice = self.revisa(PROGRAMA, margen=48)[1]
        self.assertTrue(dice and all("franja libre de 48 mm" in d for d in dice), dice)
        # Un viaje con la fresa arriba también cuenta: una prensa es más alta que la altura de viaje.
        viaje = PROGRAMA.replace("G0 X50.000 Y50.000", "G0 X10.000 Y50.000\r\nG0 X50.000 Y50.000")
        self.assertEqual(PROGRAMA.count("G0 X50.000 Y50.000"), 1)
        self.assertEqual(self.revisa(viaje, margen=5)[1], [])
        self.assertTrue(any("franja libre de 20 mm" in d for d in self.revisa(viaje, margen=20)[1]))
        # Sin decir nada vale la franja de siempre, y a una orilla de la fresa no se le perdona.
        self.assertTrue(any("franja libre de 3 mm" in d for d in self.cambia("G0 X50.000 Y50.000", "G0 X5.000 Y50.000\r\nG0 X50.000 Y50.000")))
        for mala in (-1, 101, True, "20", None):
            self.assertTrue(any("cuánto hay que dejar libre" in d for d in self.revisa(PROGRAMA, margen=mala)[1]), mala)

    def test_la_fresa_no_sale_del_pano_ni_baja_de_mas(self):
        self.frena("G1 X150.000 F2000\r\nG1 Y150.000", "G1 X298.000 F2000\r\nG1 Y150.000", "se sale del paño")
        self.frena("G0 X50.000 Y50.000", "G0 X2.000 Y50.000", "se sale del paño")
        self.frena("G1 X90.000 Z-6.000 F600", "G1 X90.000 Z-15.600 F600", "baja a")
        self.assertTrue(self.revisa(PROGRAMA.replace("G15.000", "G30.000").replace("Z-6.000", "Z-23.000"), grueso=30)[1],
                        "más hondo que lo que corta el filo de la fresa")

    def test_un_rapido_nunca_toca_el_material(self):
        self.frena("G1 X150.000 F2000\r\nG1 Y150.000", "G0 X150.000\r\nG1 Y150.000 F2000", "rápido")
        self.frena("G0 Z2.000", "G0 Z-1.000", "rápido")
        self.frena("G0 Z15.000\r\nM5", "G0 Z40.000\r\nM5", "sube")

    def test_las_velocidades(self):
        self.frena("G1 X150.000 F2000\r\nG1 Y150.000", "G1 X150.000 F2600\r\nG1 Y150.000", "tope de la máquina")
        self.frena("G1 Z0.000 F600", "G1 Z0.000 F900", "bajando")
        self.frena("G1 Z0.000 F600", "G1 Z0.000", "sin decir a qué velocidad|avance")
        self.frena("M3 S18000", "M3 S30000", "vueltas")
        self.frena("M3 S18000", "M3 S500", "vueltas")
        self.frena("G4 P5\r\n", "G4 P500\r\n", "espera")

    def test_no_baja_mas_de_una_pasada_de_una_vez(self):
        self.frena("G1 X70.000 Z-3.000", "G1 X70.000 Z-9.000", "de una vez")
        self.frena("G1 X90.000 Z-6.000 F600", "G1 X90.000 Z-10.000 F600", "de una vez")

    def test_el_husillo_y_el_final(self):
        self.frena("M3 S18000\r\n", "", "husillo parado")
        self.frena("M5\r\n", "", "husillo girando")
        self.frena("M30\r\n", "", "no termina con su fin")
        self.frena("G0 Z15.000\r\nM5", "M5", "con la fresa abajo")
        self.assertTrue(self.revisa(PROGRAMA + "G0 X10.000 Y10.000\r\n")[1])

    def test_lo_que_no_es_texto_simple(self):
        self.assertTrue(self.revisa("")[1])
        self.assertTrue(self.revisa(None)[1])
        self.assertTrue(self.revisa(PROGRAMA.replace("(base 1: contorno)", "(base 1: corazón)"))[1])
        self.assertTrue(self.revisa(PROGRAMA.replace("(base 1: contorno)", "(MSG, %s) (otra)"))[1])
        self.assertTrue(self.revisa(PROGRAMA.replace("(base 1: contorno)", "(" + "a" * 200 + ")"))[1])

    def test_un_programa_que_no_corta_nada_no_pasa(self):
        vacio = PROGRAMA.split("(base 1: contorno)")[0] + "G0 Z15.000\r\nM5\r\nM30\r\n"
        self.assertTrue(self.revisa(vacio)[1])


class GuardarElCodigo(unittest.TestCase):
    """bin/codigo.py: nada llega al disco sin pasar por el revisor, y sin la superficie de corte medida no se guarda."""

    def guardar(self, programas, config=None, receta=None):
        def mira(datos):
            carpeta = os.path.join(os.path.dirname(datos), "Talla", "caja-sin-tornillos")
            return sorted(os.listdir(carpeta)) if os.path.isdir(carpeta) else []
        return correr("codigo.py", "guardar", config={"superficie": "600x900"} if config is None else config, despues=mira,
                      entrada={"receta": json.dumps(receta or ejemplo("caja-sin-tornillos")), "programas": json.dumps(programas)})

    def test_guarda_el_programa_y_su_leeme(self):
        r, hay = self.guardar([{"nombre": "caja-sin-tornillos-p1-1-espiral-arriba-6.nc", "texto": PROGRAMA}])
        self.assertTrue(r["ok"], r)
        self.assertEqual(hay, ["LEEME.txt", "caja-sin-tornillos-p1-1-espiral-arriba-6.nc"])
        self.assertEqual(r["archivos"][0]["fresa"], "espiral-arriba-6")
        self.assertTrue(r["carpeta"].endswith(os.path.join("Talla", "caja-sin-tornillos")))

    def test_guarda_para_el_control_anotado_en_ajustes(self):
        """El control sale de la config, no de lo que manda la interfaz: el nombre termina como los de ese control, el
        programa tiene que ser para él, y el LEEME dice cuál es y si nadie lo ha probado en una máquina."""
        for control, (marca, *_) in _DE_CADA_CONTROL.items():
            ext = codigo_revisa.CONTROLES[control]["extension"]
            nombre = "caja-sin-tornillos-p1-1-espiral-arriba-6" + ext
            leemes = {}

            def mira(datos, leemes=leemes):
                carpeta = os.path.join(os.path.dirname(datos), "Talla", "caja-sin-tornillos")
                if os.path.isfile(os.path.join(carpeta, "LEEME.txt")):
                    with open(os.path.join(carpeta, "LEEME.txt"), encoding="ascii", newline="") as f:
                        leemes["texto"] = f.read()
                return sorted(os.listdir(carpeta)) if os.path.isdir(carpeta) else []
            entrada = {"receta": json.dumps(ejemplo("caja-sin-tornillos")), "programas": json.dumps([{"nombre": nombre, "texto": programa_para(control)}])}
            r, hay = correr("codigo.py", "guardar", config={"superficie": "600x900", "control": control}, despues=mira, entrada=entrada)
            self.assertTrue(r["ok"], (control, r))
            self.assertEqual((r["control"], hay), (control, ["LEEME.txt", nombre]))
            leeme = leemes["texto"]
            import codigo
            self.assertIn(f"Control de la maquina: {codigo.NOMBRE_DE[control]}. Estos archivos sirven solo para {codigo.NOMBRE_DE[control]}.", leeme)
            self.assertEqual("SIN PROBAR EN MAQUINA" in leeme, control != "mach3", control)
            self.assertIn(nombre, leeme)
            # El programa de otro control, con el nombre de archivo de este: no se guarda, y dice por qué.
            for otro in _DE_CADA_CONTROL:
                if otro == control:
                    continue
                r, hay = self.guardar([{"nombre": nombre, "texto": programa_para(otro)}], config={"superficie": "600x900", "control": control})
                self.assertEqual((r["ok"], hay), (False, []), (control, otro))
                self.assertEqual(r["problemas"][0]["valores"]["dice"], _DE_CADA_CONTROL[otro][0])
                # Y con su propio nombre de archivo tampoco: el nombre no es de este control, o el programa no lo es.
                suyo = "caja-sin-tornillos-p1-1-espiral-arriba-6" + codigo_revisa.CONTROLES[otro]["extension"]
                r, hay = self.guardar([{"nombre": suyo, "texto": programa_para(otro)}], config={"superficie": "600x900", "control": control})
                self.assertEqual((r["ok"], hay), (False, []), (control, otro))

    def test_un_control_mal_anotado_vale_como_el_de_fabrica(self):
        for raro in ("fanuc", "", "MACH3", 7, None, ["grbl"]):
            r, hay = self.guardar([{"nombre": "caja-sin-tornillos-p1-1-espiral-arriba-6.nc", "texto": PROGRAMA}], config={"superficie": "600x900", "control": raro})
            self.assertTrue(r["ok"], (raro, r))
            self.assertEqual(r["control"], "mach3")

    def test_lo_guardado_para_otro_control_pasa_a_la_papelera(self):
        """Un archivo de Mach3 al lado de los de GRBL es un archivo que alguien corta por error."""
        vio = {}

        def deja(tmp):
            carpeta = os.path.join(tmp, "Talla", "caja-sin-tornillos")
            os.makedirs(carpeta)
            for nombre in ("caja-sin-tornillos-p1-1-espiral-arriba-6.nc", "caja-sin-tornillos-p1-1-espiral-arriba-6.tap", "caja-sin-tornillos-p2-1-vieja.ngc",
                           "Presupuesto.pdf", "notas.txt"):
                with open(os.path.join(carpeta, nombre), "w", encoding="utf-8") as f:
                    f.write("viejo")

        def mira(datos):
            carpeta = os.path.join(os.path.dirname(datos), "Talla", "caja-sin-tornillos")
            papelera = os.path.join(datos, "papelera")
            vio["papelera"] = sorted(n for c in os.listdir(papelera) for n in os.listdir(os.path.join(papelera, c))) if os.path.isdir(papelera) else []
            return sorted(os.listdir(carpeta))
        nombre = "caja-sin-tornillos-p1-1-espiral-arriba-6.ngc"
        entrada = {"receta": json.dumps(ejemplo("caja-sin-tornillos")), "programas": json.dumps([{"nombre": nombre, "texto": programa_para("linuxcnc")}])}
        r, hay = correr("codigo.py", "guardar", config={"superficie": "600x900", "control": "linuxcnc"}, antes=deja, despues=mira, entrada=entrada)
        self.assertTrue(r["ok"], r)
        self.assertEqual(hay, ["LEEME.txt", "Presupuesto.pdf", nombre, "notas.txt"])
        self.assertEqual(vio["papelera"], ["caja-sin-tornillos-p1-1-espiral-arriba-6.nc", "caja-sin-tornillos-p1-1-espiral-arriba-6.tap", "caja-sin-tornillos-p2-1-vieja.ngc"])

    def test_sin_la_superficie_de_corte_no_guarda(self):
        r, hay = self.guardar([{"nombre": "caja-sin-tornillos-p1-1-espiral-arriba-6.nc", "texto": PROGRAMA}], config={})
        self.assertEqual((r["ok"], r.get("falta"), hay), (False, "superficie", []))

    def test_un_programa_malo_no_deja_guardar_ninguno(self):
        malo = PROGRAMA.replace("PROGRAMA 1 DE 1", "PROGRAMA 2 DE 2").replace("Z-6.000", "Z-17.000")
        r, hay = self.guardar([{"nombre": "caja-sin-tornillos-p1-1-espiral-arriba-6.nc", "texto": PROGRAMA.replace("PROGRAMA 1 DE 1", "PROGRAMA 1 DE 2")},
                               {"nombre": "caja-sin-tornillos-p1-2-espiral-arriba-6.nc", "texto": malo}])
        self.assertFalse(r["ok"])
        self.assertEqual(hay, [])
        self.assertEqual(r["problemas"][0]["valores"]["archivo"], "caja-sin-tornillos-p1-2-espiral-arriba-6.nc")
        self.assertIn("{archivo}", r["problemas"][0]["frase"])

    def test_los_nombres_de_archivo_no_salen_de_la_carpeta(self):
        for nombre in ("../fuera.nc", "/tmp/fuera.nc", "caja-sin-tornillos-p1.txt", "otro-p1-1-x.nc", "caja-sin-tornillos-p1-1-x.NC", "caja-sin-tornillos-p1/x.nc",
                       "caja-sin-tornillos-p1-1-x.tap", "caja-sin-tornillos-p1-1-x.ngc", "caja-sin-tornillos-p1-1-x.nc.tap", "caja-sin-tornillos-p1-1-x"):
            r, hay = self.guardar([{"nombre": nombre, "texto": PROGRAMA}])
            self.assertFalse(r["ok"], nombre)
            self.assertEqual(hay, [], nombre)

    def test_el_programa_tiene_que_ser_de_ese_proyecto(self):
        r, hay = self.guardar([{"nombre": "caja-sin-tornillos-p1-1-x.nc", "texto": PROGRAMA.replace("- caja-sin-tornillos -", "- otro-proyecto -")}])
        self.assertEqual((r["ok"], hay), (False, []))

    def test_una_receta_que_no_pasa_el_formato_no_guarda(self):
        mala = ejemplo("caja-sin-tornillos")
        mala["material"]["grueso"] = 900
        r, hay = self.guardar([{"nombre": "caja-sin-tornillos-p1-1-x.nc", "texto": PROGRAMA}], receta=mala)
        self.assertEqual((r["ok"], hay), (False, []))

    def test_la_accion_declarada_manda_todo_por_archivo(self):
        with open(os.path.join(RAIZ, "acciones.json"), encoding="utf-8") as f:
            a = json.load(f)["acciones"]["codigoGuardar"]
        self.assertEqual((a["entrada"], a["args"]), ("archivo", ["guardar"]))


if __name__ == "__main__":
    unittest.main()
