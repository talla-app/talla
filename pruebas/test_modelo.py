"""El modelo para imprimir en 3D: su revisor (bin/modelo_revisa.py) y guardarlo (bin/modelo.py).

    python3 -m unittest discover -s pruebas -p 'test_modelo.py'
Cada prueba corre con una carpeta temporal: nunca toca datos reales. Lo común está en pruebas/apoyo.py.
"""
import io
import json
import re
import os
import struct
import subprocess
import unittest
import zipfile

from apoyo import Casa, RAIZ, correr, un_zip

import modelo_revisa  # noqa: E402  (apoyo deja bin/ en sys.path)


def _cubo(nombre="cubo-1", lado=10.0, en=(0.0, 0.0, 0.0)):
    """Un cubo cerrado, con las caras hacia afuera, como lo manda la interfaz: {nombre, v, c}."""
    x, y, z = en
    v = []
    for dz in (0, lado):
        for dy in (0, lado):
            for dx in (0, lado):
                v += [x + dx, y + dy, z + dz]
    c = [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]
    return {"nombre": nombre, "v": v, "c": c}


def _modelo(*camas, que="armado", escala=5):
    return {"que": que, "escala": escala, "camas": [{"cuerpos": list(c)} for c in (camas or ([_cubo()],))]}


def _stl_aparte(crudo):
    """Un STL binario leído sin nada de la app: (encabezado, [triángulos de tres puntos])."""
    (n,) = struct.unpack_from("<I", crudo, 80)
    assert len(crudo) == 84 + 50 * n, "el largo no calza"
    ts = []
    for i in range(n):
        f = struct.unpack_from("<12f", crudo, 84 + 50 * i)
        ts.append((f[3:6], f[6:9], f[9:12]))
    return crudo[:80], ts


def _cierra(triangulos):
    """¿Los triángulos forman sólidos cerrados al unir los puntos iguales, como hace un programa de impresión?"""
    lados = {}
    for t in triangulos:
        for j in range(3):
            lado = (t[j], t[(j + 1) % 3])
            lados[lado] = lados.get(lado, 0) + 1
    return all(veces == 1 and lados.get((b, a)) == 1 for (a, b), veces in lados.items())


def _modelos_de_ejemplo():
    """Los modelos que arma el motor de verdad para las recetas de ejemplo, como los manda la interfaz: [(id, que, texto)]."""
    guion = """
      const fs = require("fs"), path = require("path");
      for (const f of ["geometria", "cuerpos", "adornos", "modelo"]) require(path.join(process.argv[1], "ui/motor", f + ".js"));
      const M = globalThis.TallaModelo, salen = [];
      for (const a of fs.readdirSync(path.join(process.argv[1], "recetas")).filter((x) => x.endsWith(".json")).sort()) {
        const r = JSON.parse(fs.readFileSync(path.join(process.argv[1], "recetas", a), "utf8"));
        for (const que of M.MODOS) salen.push([r.id, que, M.texto(M.modelo(r, que, M.escalas(r, que, M.CAMA).conviene, M.CAMA))]);
      }
      process.stdout.write(JSON.stringify(salen));
    """
    r = subprocess.run(["node", "-e", guion, RAIZ], capture_output=True, text=True, timeout=120)
    if r.returncode != 0:
        raise AssertionError(r.stderr)
    return json.loads(r.stdout)


class ElRevisorDelModelo3D(unittest.TestCase):
    """bin/modelo_revisa.py: revisa la malla que armó la interfaz sin conocer al que la armó, y lee de vuelta lo escrito."""

    def frases(self, x):
        limpio, problemas = modelo_revisa.cuerpo(x)
        return limpio, [p["frase"] for p in problemas]

    def test_un_cubo_pasa_y_sale_copiado(self):
        cubo = _cubo()
        limpio, frases = self.frases(cubo)
        self.assertEqual(frases, [])
        self.assertEqual((limpio["nombre"], len(limpio["v"]), len(limpio["c"])), ("cubo-1", 24, 36))
        self.assertIsNot(limpio["v"], cubo["v"])
        self.assertAlmostEqual(modelo_revisa.volumen(limpio["v"], limpio["c"]), 1000.0)
        self.assertEqual(modelo_revisa.sueltos(limpio["c"]), 0)

    def test_una_malla_abierta_o_al_reves_no_pasa(self):
        abierta = _cubo()
        abierta["c"] = abierta["c"][3:]
        self.assertEqual(self.frases(abierta), (None, ["«{pieza}» no forma un sólido cerrado"]))
        torcida = _cubo()
        torcida["c"][0], torcida["c"][1] = torcida["c"][1], torcida["c"][0]
        self.assertEqual(self.frases(torcida), (None, ["«{pieza}» no forma un sólido cerrado"]))
        dada_vuelta = _cubo()
        c = dada_vuelta["c"]
        dada_vuelta["c"] = [n for i in range(0, len(c), 3) for n in (c[i + 1], c[i], c[i + 2])]
        self.assertEqual(self.frases(dada_vuelta), (None, ["«{pieza}» tiene las caras al revés"]))
        # Dos cubos que comparten un lado en una sola malla: cuatro caras llegan a ese lado, y eso no es un sólido.
        dos = _cubo()
        otro = _cubo(en=(10.0, 10.0, 0.0))
        donde = {tuple(dos["v"][i:i + 3]): i // 3 for i in range(0, 24, 3)}
        for i in otro["c"]:
            p = tuple(otro["v"][i * 3:i * 3 + 3])
            if p not in donde:
                donde[p] = len(dos["v"]) // 3
                dos["v"] += list(p)
            dos["c"].append(donde[p])
        self.assertEqual(self.frases(dos), (None, ["«{pieza}» no forma un sólido cerrado"]))

    def test_lo_que_no_es_una_malla_se_bota_con_su_porque(self):
        def con(**cambios):
            x = _cubo()
            x.update(cambios)
            return x
        casos = [
            ("un cuerpo no trae lo que tiene que traer", [None, [], "cubo", {"nombre": "a", "v": [], "c": [], "color": "rojo"}, {"nombre": "a", "v": []}]),
            ("un cuerpo trae un nombre que no se entiende", [con(nombre=n) for n in ("", "Cubo", "../cubo", "cubo 1", "ñandú", "-cubo", "a" * 101, 7, None, "cubo\n")]),
            ("«{pieza}» no trae una malla", [con(v="x"), con(c={}), con(v=_cubo()["v"][:-1]), con(c=_cubo()["c"][:-1]), con(v=[0.0] * 9), con(c=[0, 1, 2])]),
            ("«{pieza}» trae demasiados triángulos", [con(v=[1.0] * 3 * 200)]),
            ("«{pieza}» trae una medida que no sirve", [con(v=[n] + _cubo()["v"][1:]) for n in (float("nan"), float("inf"), -float("inf"), -1.0, 3000.5, "3", None, True, [1])]),
            ("«{pieza}» nombra un punto que no existe", [con(c=[n] + _cubo()["c"][1:]) for n in (8, -1, 1.0, "1", None, True)]),
            ("«{pieza}» trae un triángulo sin área", [con(c=[0, 0, 1] + _cubo()["c"][3:])]),
        ]
        for frase, malos in casos:
            for x in malos:
                self.assertEqual(self.frases(x), (None, [frase]), repr(x)[:120])
        # Una medida apenas bajo cero es redondeo, y pasa. Una en el tope, también.
        self.assertEqual(self.frases(con(v=[-0.0005] + _cubo()["v"][1:]))[1], [])
        self.assertEqual(self.frases(_cubo(lado=3000.0))[1], [])

    def test_lee_de_vuelta_lo_que_se_escribio(self):
        import modelo
        cuerpos = [modelo_revisa.cuerpo(_cubo("a-1"))[0], modelo_revisa.cuerpo(_cubo("b-1", 4.0, (20.0, 0.0, 0.0)))[0]]
        esperado = modelo_revisa.de_cuerpos(cuerpos)
        en_stl, en_3mf = modelo.stl(cuerpos), modelo.tresmf(cuerpos, "prueba")
        self.assertTrue(modelo_revisa.igual(esperado, modelo_revisa.leer_stl(en_stl)))
        de_3mf = modelo_revisa.leer_3mf(en_3mf)
        self.assertEqual([n for n, _ in de_3mf], ["a-1", "b-1"])
        self.assertTrue(modelo_revisa.igual(esperado, [t for _, ts in de_3mf for t in ts]))
        # Con el conjunto (el proyecto armado) se leen los mismos cuerpos.
        self.assertEqual([n for n, _ in modelo_revisa.leer_3mf(modelo.tresmf(cuerpos, "prueba", conjunto=True))], ["a-1", "b-1"])
        # Un archivo distinto del modelo no se da por bueno: le falta un triángulo, mide otra cosa o encierra otro volumen.
        self.assertFalse(modelo_revisa.igual(esperado, modelo_revisa.leer_stl(modelo.stl(cuerpos[:1]))))
        otro = lambda en, lado=4.0: modelo_revisa.de_cuerpos([cuerpos[0], modelo_revisa.cuerpo(_cubo("b-1", lado, en))[0]])  # noqa: E731
        self.assertTrue(modelo_revisa.igual(esperado, otro((20.0, 0.0, 0.0005))), "media milésima es redondeo")
        self.assertFalse(modelo_revisa.igual(esperado, otro((21.0, 0.0, 0.0))), "otra caja")
        self.assertFalse(modelo_revisa.igual(esperado, otro((20.0, 0.0, 0.0), 3.0)), "otro volumen")
        # Una pieza corrida por dentro de la caja: mismos triángulos, misma caja y mismo volumen. Se nota punto por punto.
        self.assertFalse(modelo_revisa.igual(esperado, otro((20.0, 0.0, 0.01))))
        self.assertFalse(modelo_revisa.igual(esperado, otro((20.0, 3.0, 2.0))))
        for malo in (b"", b"solid cubo" + bytes(200), en_stl[:-1], en_stl + b"x", en_stl[:80] + struct.pack("<I", 99) + en_stl[84:], "texto", None):
            with self.assertRaises(ValueError, msg=repr(malo)[:40]):
                modelo_revisa.leer_stl(malo)
        roto = bytearray(en_stl)
        roto[84 + 12:84 + 16] = struct.pack("<f", float("nan"))
        with self.assertRaises(ValueError):
            modelo_revisa.leer_stl(bytes(roto))

    def test_un_3mf_que_no_es_lo_que_dice_no_se_lee(self):
        import modelo
        cuerpos = [modelo_revisa.cuerpo(_cubo("a-1"))[0]]
        bueno = modelo.tresmf(cuerpos, "prueba")
        with zipfile.ZipFile(io.BytesIO(bueno)) as z:
            partes = {n: z.read(n) for n in z.namelist()}
        self.assertEqual(sorted(partes), ["3D/3dmodel.model", "[Content_Types].xml", "_rels/.rels"])
        xml = partes["3D/3dmodel.model"].decode("utf-8")
        self.assertIn('unit="millimeter"', xml)
        self.assertEqual((xml.count("<vertex "), xml.count("<triangle ")), (8, 12))

        def armar(**cambios):
            return un_zip(list({**partes, **cambios}.items()))
        self.assertEqual(len(modelo_revisa.leer_3mf(armar())), 1)
        malos = [b"no soy un zip", armar(**{"otro.txt": b"x"}), un_zip([(k, v) for k, v in partes.items() if k != "_rels/.rels"]),
                 armar(**{"3D/3dmodel.model": xml.replace('unit="millimeter"', 'unit="inch"').encode()}),
                 armar(**{"3D/3dmodel.model": xml.replace("</model>", "").encode()}),
                 armar(**{"3D/3dmodel.model": xml.replace('<item objectid="1"/>', "").encode()}),
                 armar(**{"3D/3dmodel.model": xml.replace('<item objectid="1"/>', '<item objectid="9"/>').encode()}),
                 armar(**{"[Content_Types].xml": b"<Types/>"}), armar(**{"_rels/.rels": b"<Relationships/>"})]
        for malo in malos:
            with self.assertRaises(ValueError, msg=repr(malo)[:60]):
                modelo_revisa.leer_3mf(malo)

    def test_dos_piezas_que_se_tocan_quedan_cosidas_en_un_stl_y_separadas_no(self):
        """El hallazgo que cambió cómo se escribe el STL armado: un lector de afuera une los puntos iguales de piezas
        distintas. Dos cubos pegados por una cara dejan de ser dos sólidos; corridos unas milésimas, vuelven a serlo."""
        import modelo
        cuerpos = [modelo_revisa.cuerpo(_cubo("a-1"))[0], modelo_revisa.cuerpo(_cubo("b-1", 10.0, (10.0, 0.0, 0.0)))[0]]
        juntos = modelo_revisa.leer_stl(modelo.stl(cuerpos))
        self.assertGreater(modelo_revisa.cosidos(juntos), 0)
        self.assertFalse(_cierra(juntos))
        for salto in modelo.SALTOS:
            corridos = modelo.separar(cuerpos, salto)
            aparte = modelo_revisa.leer_stl(modelo.stl(corridos))
            self.assertEqual(modelo_revisa.cosidos(aparte), 0)
            self.assertTrue(_cierra(aparte))
            for antes, ahora in zip(cuerpos, corridos):
                self.assertEqual((ahora["nombre"], ahora["c"]), (antes["nombre"], antes["c"]))
                self.assertLessEqual(max(abs(a - b) for a, b in zip(antes["v"], ahora["v"])), 0.05, "se corre mucho menos de lo que imprime una boquilla")
        # Con cada manera de separar, dos cuerpos distintos nunca se corren lo mismo.
        muchos = [{"nombre": f"p-{k}", "v": [0.0, 0.0, 0.0], "c": []} for k in range(modelo_revisa.MAX_CUERPOS)]
        for salto in modelo.SALTOS:
            self.assertEqual(len({tuple(x["v"]) for x in modelo.separar(muchos, salto)}), len(muchos))


class GuardarElModelo3D(unittest.TestCase):
    """bin/modelo.py: el modelo llega armado desde la interfaz y aquí no se le cree. Si un cuerpo no cierra, no se guarda nada."""

    def guardar(self, modelo, ident="banco-de-ana", config=None, antes=None):
        def mira(carpeta_datos):
            casa = os.path.dirname(carpeta_datos)
            talla, papelera = os.path.join(casa, "Talla"), os.path.join(carpeta_datos, "papelera")
            proyecto = os.path.join(talla, ident if isinstance(ident, str) and re.fullmatch("[a-z0-9-]+", ident) else "nada")
            return {"proyectos": sorted(os.listdir(talla)) if os.path.isdir(talla) else [],
                    "hay": {a: open(os.path.join(proyecto, a), "rb").read() for a in sorted(os.listdir(proyecto))} if os.path.isdir(proyecto) else {},
                    "papelera": {c: sorted(os.listdir(os.path.join(papelera, c))) for c in sorted(os.listdir(papelera))} if os.path.isdir(papelera) else {}}
        entrada = {"id": ident, "modelo": modelo if isinstance(modelo, str) else json.dumps(modelo)}
        return correr("modelo.py", "guardar", entrada=entrada, config=config or {}, despues=mira, antes=antes)

    def test_guarda_el_stl_el_3mf_y_la_guia(self):
        r, vio = self.guardar(_modelo())
        self.assertEqual((r["ok"], r["que"], r["escala"], r["leeme"]), (True, "armado", 5, "LEEME-3D.txt"), r)
        self.assertTrue(r["carpeta"].endswith(os.path.join("Talla", "banco-de-ana")))
        self.assertEqual(r["archivos"], [{"nombre": "banco-de-ana-armado-1a5", "cama": 1, "cuerpos": 1, "triangulos": 12, "mide": [10.0, 10.0, 10.0]}])
        self.assertEqual(sorted(vio["hay"]), ["LEEME-3D.txt", "banco-de-ana-armado-1a5.3mf", "banco-de-ana-armado-1a5.stl"])
        self.assertEqual(vio["papelera"], {})
        # El STL, leído sin nada de la app: doce triángulos, un cubo de 10 mm, cerrado. Y no se confunde con un STL de texto.
        cabeza, ts = _stl_aparte(vio["hay"]["banco-de-ana-armado-1a5.stl"])
        self.assertFalse(cabeza.lower().startswith(b"solid"))
        self.assertEqual(len(ts), 12)
        self.assertTrue(_cierra(ts))
        puntos = [p for t in ts for p in t]
        self.assertEqual(([min(p[e] for p in puntos) for e in range(3)], [max(p[e] for p in puntos) for e in range(3)]), ([0.0] * 3, [10.0] * 3))
        # El 3MF: en milímetros, con el cuerpo por su nombre.
        with zipfile.ZipFile(io.BytesIO(vio["hay"]["banco-de-ana-armado-1a5.3mf"])) as z:
            xml = z.read("3D/3dmodel.model").decode("utf-8")
        self.assertIn('unit="millimeter"', xml)
        self.assertIn('name="cubo-1"', xml)
        guia = vio["hay"]["LEEME-3D.txt"].decode("utf-8")
        for esta in ("banco-de-ana - modelo para imprimir en 3D", "banco-de-ana-armado-1a5.stl / .3mf", "el proyecto armado, a escala 1:5",
                     "Mide 10 x 10 x 10 mm", "Las medidas están en milímetros", "Nadie ha impreso todavía un modelo de Talla"):
            self.assertIn(esta, guia)

    def test_en_ingles_la_guia_va_en_ingles(self):
        r, vio = self.guardar(_modelo(que="piezas", escala=1), config={"idioma_ui": "en"})
        self.assertEqual((r["ok"], r["leeme"]), (True, "README-3D.txt"))
        guia = vio["hay"]["README-3D.txt"].decode("utf-8")
        for esta in ("banco-de-ana - model for 3D printing", "banco-de-ana-piezas-1a1.stl / .3mf", "the loose parts, lying flat on the bed, at full size",
                     "Sizes are in millimetres", "Nobody has printed a Talla model yet"):
            self.assertIn(esta, guia)
        self.assertNotIn("LEEME-3D.txt", vio["hay"])

    def test_varias_camas_un_archivo_por_cama(self):
        r, vio = self.guardar(_modelo([_cubo("a-1")], [_cubo("b-1"), _cubo("c-1", 5.0, (20.0, 0.0, 0.0))], que="piezas", escala=2))
        self.assertTrue(r["ok"], r)
        self.assertEqual([(a["nombre"], a["cama"], a["cuerpos"]) for a in r["archivos"]],
                         [("banco-de-ana-piezas-1a2-cama1", 1, 1), ("banco-de-ana-piezas-1a2-cama2", 2, 2)])
        self.assertEqual(sorted(vio["hay"]), ["LEEME-3D.txt", "banco-de-ana-piezas-1a2-cama1.3mf", "banco-de-ana-piezas-1a2-cama1.stl",
                                              "banco-de-ana-piezas-1a2-cama2.3mf", "banco-de-ana-piezas-1a2-cama2.stl"])
        self.assertIn("cama 2 de 2", vio["hay"]["LEEME-3D.txt"].decode("utf-8"))

    def test_armado_con_piezas_que_se_tocan_el_stl_igual_cierra(self):
        r, vio = self.guardar(_modelo([_cubo("a-1"), _cubo("b-1", 10.0, (10.0, 0.0, 0.0)), _cubo("c-1", 10.0, (0.0, 10.0, 0.0))]))
        self.assertTrue(r["ok"], r)
        _, ts = _stl_aparte(vio["hay"]["banco-de-ana-armado-1a5.stl"])
        self.assertEqual(len(ts), 36)
        self.assertTrue(_cierra(ts), "leído por un programa que une los puntos iguales, cada pieza sigue siendo un sólido")
        # En el 3MF el proyecto armado es una sola cosa con sus tres partes.
        with zipfile.ZipFile(io.BytesIO(vio["hay"]["banco-de-ana-armado-1a5.3mf"])) as z:
            xml = z.read("3D/3dmodel.model").decode("utf-8")
        self.assertEqual((xml.count("<component "), xml.count("<item ")), (3, 1))
        self.assertEqual(r["archivos"][0]["mide"], [20.0, 20.0, 10.0])

    def test_los_modelos_de_los_ejemplos_se_guardan_y_cierran(self):
        """Lo que arma el motor de verdad para cada receta de ejemplo, armado y en piezas, pasa por el guardado entero."""
        vistos = 0
        for ident, que, texto in _modelos_de_ejemplo():
            r, vio = self.guardar(texto, ident=ident)
            self.assertTrue(r["ok"], (ident, que, r))
            for a in r["archivos"]:
                _, ts = _stl_aparte(vio["hay"][a["nombre"] + ".stl"])
                self.assertEqual(len(ts), a["triangulos"], a["nombre"])
                self.assertTrue(_cierra(ts), a["nombre"])
                self.assertTrue(all(0 < m <= 250 for m in a["mide"]), a)
                vistos += 1
        self.assertGreaterEqual(vistos, 8)

    def test_un_cuerpo_que_no_cierra_no_deja_nada_en_el_disco(self):
        abierto = _cubo("abierto-1")
        abierto["c"] = abierto["c"][3:]
        al_reves = _cubo("alreves-1")
        al_reves["c"] = [n for i in range(0, 36, 3) for n in (al_reves["c"][i + 1], al_reves["c"][i], al_reves["c"][i + 2])]
        r, vio = self.guardar(_modelo([_cubo("bueno-1"), abierto, al_reves, _cubo("bueno-1")]))
        self.assertEqual((r["ok"], r["error"]), (False, "El modelo no pasó la revisión. No se guardó nada."))
        self.assertEqual([(p["frase"], p["valores"]) for p in r["problemas"]],
                         [("«{pieza}» no forma un sólido cerrado", {"pieza": "abierto-1"}), ("«{pieza}» tiene las caras al revés", {"pieza": "alreves-1"}),
                          ("«{pieza}» viene dos veces", {"pieza": "bueno-1"})])
        self.assertEqual((vio["proyectos"], vio["papelera"]), ([], {}))
        # Una medida que no es un número: Python lee «NaN» de un JSON, y por eso se revisa aparte.
        r, vio = self.guardar(json.dumps(_modelo()).replace("10.0", "NaN", 1))
        self.assertEqual((r["ok"], r["problemas"][0]["frase"], vio["proyectos"]), (False, "«{pieza}» trae una medida que no sirve", []))
        # Muchos problemas: llegan veinte, no todos.
        r, _ = self.guardar(_modelo([dict(abierto, nombre=f"p-{k}") for k in range(30)]))
        self.assertEqual(len(r["problemas"]), 20)

    def test_lo_que_no_es_un_modelo_no_se_guarda(self):
        bueno = _modelo()
        malos = ["", "no soy json", "[]", "{}", json.dumps(dict(bueno, de_mas=1)), json.dumps({k: v for k, v in bueno.items() if k != "escala"}),
                 json.dumps(dict(bueno, que="de-lado")), json.dumps(dict(bueno, escala=7)), json.dumps(dict(bueno, escala="5")),
                 json.dumps(dict(bueno, escala=True)), json.dumps(dict(bueno, escala=5.0)), json.dumps(dict(bueno, camas=[])),
                 json.dumps(dict(bueno, camas="x")), json.dumps(dict(bueno, camas=[{"cuerpos": []}])), json.dumps(dict(bueno, camas=[[_cubo()]])),
                 json.dumps(dict(bueno, camas=[{"cuerpos": [_cubo()], "color": "rojo"}])),
                 json.dumps(_modelo([_cubo("a-1")], [_cubo("b-1")])),                                    # armado es un solo archivo
                 json.dumps(_modelo(*[[_cubo(f"p-{k}")] for k in range(21)], que="piezas")),             # más camas de las que se aceptan
                 json.dumps(bueno) + " " * 4_000_000]
        for malo in malos:
            r, vio = self.guardar(malo)
            self.assertEqual((r["ok"], r["error"], vio["proyectos"]), (False, "No me llegó el modelo.", []), malo[:80])
        for ident in ("", "../../etc", "Banco", "banco de ana", "a" * 81, 7, None):
            r, vio = self.guardar(bueno, ident=ident)
            self.assertEqual((r["ok"], r["error"], vio["proyectos"]), (False, "No me llegó el modelo.", []), repr(ident))

    def test_un_modelo_con_demasiados_triangulos_no_se_guarda(self):
        import modelo
        tope = modelo_revisa.MAX_TRIANGULOS
        try:
            modelo_revisa.MAX_TRIANGULOS = 20
            self.assertEqual(modelo._leer({"modelo": json.dumps(_modelo([_cubo("a-1")]))})[1], None)
            m, error, problemas = modelo._leer({"modelo": json.dumps(_modelo([_cubo("a-1"), _cubo("b-1", 5.0, (20.0, 0.0, 0.0))]))})
            self.assertEqual((m, error, problemas), (None, "El modelo de este proyecto es demasiado grande para guardarlo.", []))
        finally:
            modelo_revisa.MAX_TRIANGULOS = tope

    def test_lo_de_antes_pasa_a_la_papelera_y_lo_de_la_otra_manera_se_queda(self):
        with Casa() as casa:
            def guardar(modelo):
                return casa.correr("modelo.py", "guardar", {"id": "banco-de-ana", "modelo": json.dumps(modelo)})
            proyecto = ("Talla", "banco-de-ana")
            self.assertTrue(guardar(_modelo(escala=5))["ok"])
            self.assertTrue(guardar(_modelo(que="piezas", escala=2))["ok"])
            self.assertEqual(casa.hay(*proyecto), ["LEEME-3D.txt", "banco-de-ana-armado-1a5.3mf", "banco-de-ana-armado-1a5.stl",
                                                   "banco-de-ana-piezas-1a2.3mf", "banco-de-ana-piezas-1a2.stl"])
            with open(os.path.join(casa.raiz, *proyecto, "LEEME-3D.txt"), encoding="utf-8") as f:
                guia = f.read()
            # Lo de la otra manera sigue en la carpeta y la guía lo nombra una vez, con sus dos formatos.
            self.assertEqual(guia.count("banco-de-ana-armado-1a5"), 1)
            self.assertIn("banco-de-ana-armado-1a5.stl / .3mf", guia)
            self.assertIn("Es de una exportación anterior.", guia)
            # Otra escala de la misma manera reemplaza a la anterior: lo viejo va a la papelera de la app, no se borra.
            with open(os.path.join(casa.raiz, *proyecto, "LEEME.txt"), "w", encoding="utf-8") as f:
                f.write("el orden de los programas de corte")
            self.assertTrue(guardar(_modelo(escala=10))["ok"])
            self.assertEqual(casa.hay(*proyecto), ["LEEME-3D.txt", "LEEME.txt", "banco-de-ana-armado-1a10.3mf", "banco-de-ana-armado-1a10.stl",
                                                   "banco-de-ana-piezas-1a2.3mf", "banco-de-ana-piezas-1a2.stl"])
            papeleras = casa.hay("datos", "papelera")
            self.assertEqual(len(papeleras), 1)
            self.assertTrue(re.fullmatch(r"modelo-banco-de-ana-\d+", papeleras[0]), papeleras)
            self.assertEqual(casa.hay("datos", "papelera", papeleras[0]), ["banco-de-ana-armado-1a5.3mf", "banco-de-ana-armado-1a5.stl"])
            # Un modelo que no pasa no toca lo que había.
            abierto = _cubo()
            abierto["c"] = abierto["c"][3:]
            self.assertFalse(guardar(_modelo([abierto], escala=3))["ok"])
            self.assertEqual(len(casa.hay(*proyecto)), 6)
            self.assertEqual(len(casa.hay("datos", "papelera")), 1)
            # Con la app en inglés la guía cambia de nombre, y la del otro idioma no se queda diciendo otra cosa.
            casa.dejar("", "config.json", {"idioma_ui": "en"})
            r = guardar(_modelo(escala=10))
            self.assertEqual((r["ok"], r["leeme"]), (True, "README-3D.txt"))
            self.assertEqual(casa.hay(*proyecto), ["LEEME.txt", "README-3D.txt", "banco-de-ana-armado-1a10.3mf", "banco-de-ana-armado-1a10.stl",
                                                   "banco-de-ana-piezas-1a2.3mf", "banco-de-ana-piezas-1a2.stl"])
            botado = sorted(a for p in casa.hay("datos", "papelera") for a in casa.hay("datos", "papelera", p))
            self.assertEqual(botado, ["LEEME-3D.txt", "banco-de-ana-armado-1a10.3mf", "banco-de-ana-armado-1a10.stl", "banco-de-ana-armado-1a5.3mf",
                                      "banco-de-ana-armado-1a5.stl"])


if __name__ == "__main__":
    unittest.main()
