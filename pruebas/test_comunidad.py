"""Compartir: la foto que se publica, el paquete, publicar un proyecto y lo que se baja de la comunidad.

    python3 -m unittest discover -s pruebas -p 'test_comunidad.py'
Cada prueba corre con una carpeta temporal: nunca toca datos reales. Lo común está en pruebas/apoyo.py.
"""
import io
import json
import random
import re
import os
import subprocess
import sys
import unittest
import zipfile

from apoyo import Casa, RAIZ, con_datos_de_camara, con_medidas, correr, ejemplo, el_letrero, la_foto, un_zip

import foto_formato  # noqa: E402  (apoyo deja bin/ en sys.path)
import paquete  # noqa: E402  (apoyo deja bin/ en sys.path)
import proyecto_formato  # noqa: E402  (apoyo deja bin/ en sys.path)
import receta_formato  # noqa: E402  (apoyo deja bin/ en sys.path)


RASTROS = (b"Exif", b"GPS-DE-PRUEBA", b"Telefono", b"casa de Ana", b"ALGO-AL-FINAL")


class LaFotoQueSePublica(unittest.TestCase):
    """bin/foto_formato.py: de la foto que elige la persona sale SOLO la imagen. Dónde se sacó, con qué equipo y cualquier
    otra cosa que traiga el archivo no se publica. El mismo archivo revisa la foto en el repo del catálogo."""

    def test_de_la_foto_queda_solo_la_imagen(self):
        limpia = la_foto()
        sucia = con_datos_de_camara(limpia)
        for rastro in RASTROS:
            self.assertIn(rastro, sucia, "la foto de la prueba trae de verdad lo que no se publica")
        sale, ancho, alto = foto_formato.limpiar(sucia)
        self.assertEqual(sale, limpia, "queda byte por byte la imagen, y nada más")
        self.assertEqual((ancho, alto), (64, 64))
        for rastro in RASTROS:
            self.assertNotIn(rastro, sale)
        self.assertEqual(foto_formato.limpiar(sale)[0], sale, "limpiar una foto limpia no le cambia nada")

    def test_cualquier_bloque_que_no_sea_la_imagen_se_bota(self):
        """APP0 a APP15 (JFIF, EXIF, XMP, ICC, miniaturas) y los comentarios: ninguno pasa, venga con lo que venga."""
        limpia = la_foto()
        for marca in [*range(0xE0, 0xF0), 0xFE]:
            cuerpo = b"SECRETO-%02X " % marca + bytes(range(256))
            sucia = limpia[:2] + bytes((0xFF, marca)) + (len(cuerpo) + 2).to_bytes(2, "big") + cuerpo + limpia[2:]
            self.assertEqual(foto_formato.limpiar(sucia)[0], limpia, hex(marca))

    def test_lo_que_no_es_una_foto_corriente_no_pasa(self):
        limpia = la_foto()
        i = limpia.index(b"\xff\xc0")
        cuadro = limpia[i:i + 2 + int.from_bytes(limpia[i + 2:i + 4], "big")]
        nota = b"\xff\xfe\x00\x03x"
        casos = {
            "no es un JPEG": [b"", b"\x89PNG\r\n\x1a\n" + bytes(200), b"GIF89a" + bytes(200), "una foto", None, 7, limpia[1:]],
            "no trae ninguna imagen": [b"\xff\xd8\xff\xd9"],
            "es demasiado chica": [con_medidas(limpia, 63, 64), con_medidas(limpia, 64, 1)],
            "mide demasiado": [con_medidas(limpia, foto_formato.FOTO["lado"] + 1, 64), con_medidas(limpia, 64, 65535)],
            "trae más de una imagen": [limpia[:i] + cuadro + limpia[i:]],
            "es un tipo de JPEG que no se publica": [limpia[:i + 1] + b"\xc9" + limpia[i + 2:], limpia[:i + 1] + b"\xc3" + limpia[i + 2:]],
            "no es una foto corriente de 8 bits": [limpia[:i + 4] + b"\x0c" + limpia[i + 5:]],
            "trae demasiados bloques": [limpia[:2] + nota * (foto_formato.MAX_BLOQUES + 1) + limpia[2:]],
            "está cortada": [limpia[:len(limpia) // 2], limpia[:-2], limpia[:i + 6]],
            "está dañada": [limpia[:2] + b"\x00\x00" + limpia[2:], limpia[:2] + b"\xff\xd8" + limpia[2:]],
        }
        for motivo, fotos in casos.items():
            for foto in fotos:
                with self.assertRaises(foto_formato.FotoMala, msg=motivo) as e:
                    foto_formato.limpiar(foto)
                self.assertEqual(str(e.exception), motivo)
        self.assertEqual(foto_formato.limpiar(con_medidas(limpia, foto_formato.FOTO["lado"], 64))[1], foto_formato.FOTO["lado"])

    def test_la_foto_tiene_tope_de_peso_antes_y_despues_de_limpiarla(self):
        limpia = la_foto()
        for peso in (len(limpia) - 1, len(limpia) // 2 - 1):
            with self.assertRaises(foto_formato.FotoMala) as e:
                foto_formato.limpiar(limpia, peso=peso)
            self.assertEqual(str(e.exception), "pesa demasiado")
        self.assertEqual(foto_formato.limpiar(limpia, peso=len(limpia))[0], limpia)
        relleno = b"\xff\xe1\xff\xff" + bytes(65533)
        gorda = limpia[:2] + relleno * (2 * foto_formato.FOTO["peso"] // len(relleno) + 1) + limpia[2:]
        with self.assertRaises(foto_formato.FotoMala):
            foto_formato.limpiar(gorda)

    def test_una_foto_rota_nunca_bota_el_programa(self):
        """Mil fotos dañadas al azar (con semilla fija): o sale una foto limpia, o se rechaza con FotoMala. Nunca otro error."""
        azar, limpia = random.Random(11), la_foto()
        sucia = con_datos_de_camara(limpia)
        pasaron = 0
        for _ in range(1000):
            foto = bytearray(azar.choice((limpia, sucia)))
            for _ in range(azar.randint(1, 4)):
                foto[azar.randrange(len(foto))] = azar.choice((0x00, 0xFF, 0xD8, 0xD9, 0xDA, 0xC0, 0xE1, azar.randrange(256)))
            if azar.random() < 0.3:
                foto = foto[:azar.randrange(len(foto))]
            try:
                sale = foto_formato.limpiar(bytes(foto))[0]
            except foto_formato.FotoMala:
                continue
            pasaron += 1
            self.assertEqual(foto_formato.limpiar(sale)[0], sale)
            for rastro in RASTROS:
                self.assertNotIn(rastro, sale)
        self.assertGreater(pasaron, 20, "la prueba tiene que ver también fotos que pasan")

    def test_la_foto_del_catalogo_es_una_miniatura_ya_limpia(self):
        f, limpia = foto_formato, la_foto()
        buena = {"formato": 1, "id": "silla-de-ana", "jpeg": f.a_texto(limpia)}
        self.assertEqual(f.validar(buena), [])
        self.assertEqual(f.validar({"formato": 1, "id": "silla-de-ana"}), [], "la entrada del índice no trae la imagen")
        self.assertEqual(f.de_texto(buena["jpeg"]), limpia)
        self.assertEqual(f.validar({**buena, "jpeg": f.a_texto(con_datos_de_camara(limpia))}), ["la foto trae datos de más"])
        self.assertEqual(f.validar({**buena, "jpeg": f.a_texto(con_medidas(limpia, f.MINIATURA["lado"] + 1, 64))}), ["la foto mide demasiado"])
        for malo in (None, [], "x", {**buena, "nota": "x"}, {**buena, "formato": 2}, {**buena, "formato": True}, {**buena, "id": "Silla"},
                     {**buena, "id": "a--b"}, {**buena, "id": "../a"}, {**buena, "id": "a" * 61}, {**buena, "id": 7}, {"formato": 1},
                     {**buena, "jpeg": 7}, {**buena, "jpeg": ""}, {**buena, "jpeg": "%%%"}, {**buena, "jpeg": buena["jpeg"] + "\n"},
                     {**buena, "jpeg": "data:image/jpeg;base64," + buena["jpeg"]}, {**buena, "jpeg": "A" * (4 * f.MINIATURA["peso"])}):
            self.assertTrue(f.validar(malo), str(malo)[:60])


class UnProyectoDeLaComunidad(unittest.TestCase):
    """bin/proyecto_formato.py: lo que se baja del catálogo es una receta con la cuenta de GitHub de quien la publicó, o su
    resumen (lo que va en el índice). Nada más pasa."""

    def test_es_una_receta_entera_con_la_cuenta_de_quien_la_publico(self):
        p = proyecto_formato
        self.assertEqual(p.validar(el_letrero(autor="ana-perez")), [])
        self.assertEqual(p.validar(el_letrero()), ["autor"], "sin autor no es un proyecto publicado")
        for cuenta in ("a", "Ana-Perez", "ana-perez-2", "a" * 39):
            self.assertEqual(p.validar(el_letrero(autor=cuenta)), [], cuenta)
        for cuenta in ("", "-ana", "ana-", "ana perez", "ana_perez", "@ana", "ana.perez", "a" * 40, "ana\nperez", "<b>ana</b>", 7, None, ["ana"]):
            self.assertIn("autor", p.validar(el_letrero(autor=cuenta)), cuenta)
        self.assertTrue(p.validar({**el_letrero(autor="ana-perez"), "formato": 1}))
        self.assertTrue(p.validar({**el_letrero(autor="ana-perez"), "codigo": "G0 X0"}), "un campo que la receta no conoce no pasa")
        for malo in (None, [], "x", 7, {}):
            self.assertTrue(p.validar(malo))

    def test_el_resumen_del_indice_pasa_sin_las_piezas(self):
        p = proyecto_formato
        resumen = p.resumen(el_letrero(autor="ana-perez"))
        # «materiales» va solo en un proyecto de más de un material (VariosMateriales), y «replica» solo en una réplica
        # (UnaReplica).
        self.assertEqual(list(resumen), [k for k in p.RESUMEN if k not in ("materiales", "replica")])
        self.assertNotIn("piezas", resumen)
        self.assertEqual(p.validar(resumen), [])
        self.assertLess(len(json.dumps(resumen)), len(json.dumps(el_letrero())) // 3, "el índice pesa poco")

    def test_un_resumen_se_revisa_con_las_mismas_reglas_de_la_receta(self):
        p = proyecto_formato
        resumen = p.resumen(el_letrero(autor="ana-perez"))
        cambios = ({"nombre": 7}, {"nombre": {"es": "x" * 500}}, {"categoria": "nave-espacial"}, {"material": {"tipo": "oro", "grueso": 10}},
                   {"union": "soldadura"}, {"id": "Con Mayúsculas"}, {"autor": "ana perez"}, {"formato": 1}, {"estilo": "x" * 80},
                   {"descripcion": {"es": "<script>alert(1)</script>"}}, {"piezas": "todas"}, {"nota": "hola"})
        for cambio in cambios:
            self.assertTrue(p.validar({**resumen, **cambio}), cambio)
        sin_autor = {k: v for k, v in resumen.items() if k != "autor"}
        self.assertEqual(p.validar(sin_autor), ["autor"])


class ElPaquete(unittest.TestCase):
    """bin/paquete.py: el .zip que arma la app y que lee el catálogo. Trae la receta y dos fotos, y nada más."""

    def test_va_y_vuelve_entero(self):
        crudo = paquete.armar(el_letrero(), la_foto(), la_foto())
        with zipfile.ZipFile(io.BytesIO(crudo)) as z:
            self.assertEqual(sorted(z.namelist()), sorted(paquete.NOMBRES))
        vuelve = paquete.leer(crudo)
        self.assertEqual(vuelve, {"receta": el_letrero(), "foto": la_foto(), "miniatura": la_foto()})
        self.assertEqual(receta_formato.validar(vuelve["receta"]), [])
        self.assertLessEqual(len(crudo), paquete.MAX_PAQUETE)

    def test_sale_igual_con_lo_mismo_adentro(self):
        """El paquete no lleva la hora ni nada del computador: dos veces lo mismo da los mismos bytes."""
        self.assertEqual(paquete.armar(el_letrero(), la_foto(), la_foto()), paquete.armar(el_letrero(), la_foto(), la_foto()))
        with zipfile.ZipFile(io.BytesIO(paquete.armar(el_letrero(), la_foto(), la_foto()))) as z:
            for info in z.infolist():
                self.assertEqual(info.date_time, (1980, 1, 1, 0, 0, 0))

    def test_el_autor_no_viaja_en_el_paquete(self):
        """Quién lo publica lo dice el catálogo, con la cuenta que envió el formulario: lo que diga la receta se saca."""
        crudo = paquete.armar(el_letrero(autor="otra-persona"), la_foto(), la_foto())
        self.assertNotIn("autor", paquete.leer(crudo)["receta"])
        a_mano = un_zip([(paquete.RECETA, json.dumps(el_letrero(autor="otra-persona"))), (paquete.FOTO, la_foto()), (paquete.MINIATURA, la_foto())])
        self.assertNotIn("autor", paquete.leer(a_mano)["receta"])

    def test_las_fotos_se_limpian_al_armar_y_al_leer(self):
        sucia = con_datos_de_camara(la_foto())
        crudo = paquete.armar(el_letrero(), sucia, sucia)
        with zipfile.ZipFile(io.BytesIO(crudo)) as z:
            for nombre in (paquete.FOTO, paquete.MINIATURA):
                self.assertEqual(z.read(nombre), la_foto())
        a_mano = un_zip([(paquete.RECETA, json.dumps(el_letrero())), (paquete.FOTO, sucia), (paquete.MINIATURA, sucia)])
        vuelve = paquete.leer(a_mano)
        self.assertEqual((vuelve["foto"], vuelve["miniatura"]), (la_foto(), la_foto()))

    def test_un_paquete_raro_no_se_lee(self):
        receta, foto = json.dumps(el_letrero()), la_foto()
        buenos = [(paquete.RECETA, receta), (paquete.FOTO, foto), (paquete.MINIATURA, foto)]
        self.assertTrue(paquete.leer(un_zip(buenos)))
        raros = {
            "no es un zip": b"esto no es un zip",
            "vacío": un_zip([]),
            "falta la miniatura": un_zip(buenos[:2]),
            "un archivo de más": un_zip(buenos + [("leeme.txt", "hola")]),
            "un programa": un_zip(buenos[:2] + [("instalar.sh", "rm -rf ~")]),
            "en una carpeta": un_zip([("a/" + n, d) for n, d in buenos]),
            "sale de la carpeta": un_zip(buenos[:2] + [("../miniatura.jpg", foto)]),
            "repetido": un_zip(buenos[:2] + [buenos[0]]),
            "la receta no es JSON": un_zip([(paquete.RECETA, "{no"), *buenos[1:]]),
            "la receta es una lista": un_zip([(paquete.RECETA, "[]"), *buenos[1:]]),
            "la receta no pasa el formato": un_zip([(paquete.RECETA, json.dumps({**el_letrero(), "piezas": []})), *buenos[1:]]),
            "la receta trae código": un_zip([(paquete.RECETA, json.dumps({**el_letrero(), "codigo": "G0 Z-50"})), *buenos[1:]]),
            "formato anterior": un_zip([(paquete.RECETA, json.dumps({**el_letrero(), "formato": 1})), *buenos[1:]]),
            "la foto no es una foto": un_zip([buenos[0], (paquete.FOTO, "<svg onload=alert(1)>"), buenos[2]]),
            "la miniatura mide demasiado": un_zip([*buenos[:2], (paquete.MINIATURA, con_medidas(foto, foto_formato.MINIATURA["lado"] + 1, 64))]),
            "una bomba": un_zip([(paquete.RECETA, " " * (40 * 1024 * 1024)), *buenos[1:]]),
            "pesa demasiado": bytes(paquete.MAX_PAQUETE + 1),
            "no son bytes": "un texto",
        }
        for nombre, crudo in raros.items():
            with self.assertRaises(paquete.PaqueteMalo, msg=nombre):
                paquete.leer(crudo)

    def test_no_se_arma_con_algo_que_no_sirve(self):
        for receta, foto in ((el_letrero(piezas=[]), la_foto()), ({**el_letrero(), "formato": 1}, la_foto()), ("x", la_foto()),
                             (el_letrero(), b"no es una foto"), (el_letrero(), con_medidas(la_foto(), 20, 20))):
            with self.assertRaises(paquete.PaqueteMalo):
                paquete.armar(receta, foto, la_foto())
        with self.assertRaises(paquete.PaqueteMalo):
            paquete.armar(el_letrero(), la_foto(), b"no es una foto")


class PublicarUnProyecto(unittest.TestCase):
    """La acción `proyectoPublicar` (bin/publicar.py): deja el paquete en la carpeta del proyecto. No sale a internet y no
    publica nada: el archivo lo envía la persona, desde su navegador."""

    def publicar(self, entrada, mias=None, antes=None):
        def despues(datos):
            casa = os.path.dirname(datos)
            archivos = {}
            for raiz, _dirs, nombres in os.walk(os.path.join(casa, "Talla")):
                for n in nombres:
                    with open(os.path.join(raiz, n), "rb") as f:
                        archivos[os.path.relpath(os.path.join(raiz, n), casa)] = f.read()
            return archivos
        return correr("publicar.py", "publicar", entrada=entrada, mias=mias, antes=antes, despues=despues)

    def pedido(self, **cambios):
        f = foto_formato.a_texto(la_foto())
        return {"id": "letrero-de-ana", "foto": f, "miniatura": f, **cambios}

    def test_deja_el_paquete_en_la_carpeta_del_proyecto(self):
        r, quedo = self.publicar(self.pedido(), mias={"letrero-de-ana.json": el_letrero()})
        self.assertTrue(r["ok"], r)
        nombre = os.path.join("Talla", "letrero-de-ana", "letrero-de-ana" + paquete.SUFIJO)
        self.assertEqual(r, {"ok": True, "id": "letrero-de-ana", "archivo": "letrero-de-ana" + paquete.SUFIJO, "pesa": len(quedo[nombre])})
        self.assertEqual(list(quedo), [nombre], "ni un archivo más, ni uno a medias")
        self.assertEqual(paquete.leer(quedo[nombre]), {"receta": el_letrero(), "foto": la_foto(), "miniatura": la_foto()})

    def test_en_el_paquete_no_va_nada_mas_del_computador(self):
        """Ni la config (precios, lo que hay en el taller), ni la cuenta de nadie, ni la ruta de la casa."""
        config = {"presupuesto": "taller=Muebles Soto", "tengo": "mdf-15-600x900", "ia": "claude"}
        casa = {}

        def antes(tmp):
            casa["ruta"] = tmp
            os.makedirs(os.path.join(tmp, "datos"), exist_ok=True)
            with open(os.path.join(tmp, "datos", "config.json"), "w", encoding="utf-8") as f:
                json.dump(config, f)
        r, quedo = self.publicar(self.pedido(), mias={"letrero-de-ana.json": el_letrero(autor="matias-soto")}, antes=antes)
        self.assertTrue(r["ok"], r)
        (crudo,) = quedo.values()
        with zipfile.ZipFile(io.BytesIO(crudo)) as z:
            todo = b"".join(z.read(n) for n in z.namelist()) + "".join(z.namelist()).encode() + (z.comment or b"")
        for rastro in (b"Muebles Soto", b"mdf-15-600x900", b"matias-soto", b"autor", casa["ruta"].encode(), os.path.basename(casa["ruta"]).encode()):
            self.assertNotIn(rastro, todo)

    def test_la_foto_sale_limpia_aunque_llegue_con_datos_de_camara(self):
        sucia = foto_formato.a_texto(con_datos_de_camara(la_foto()))
        r, quedo = self.publicar(self.pedido(foto=sucia, miniatura=sucia), mias={"letrero-de-ana.json": el_letrero()})
        self.assertTrue(r["ok"], r)
        (crudo,) = quedo.values()
        with zipfile.ZipFile(io.BytesIO(crudo)) as z:
            for nombre in (paquete.FOTO, paquete.MINIATURA):
                self.assertEqual(z.read(nombre), la_foto())

    def test_solo_un_proyecto_de_la_persona_ya_guardado(self):
        r, quedo = self.publicar(self.pedido(id="banco-nordico"))
        self.assertEqual((r["ok"], r["error"]), (False, "Solo puedes publicar un proyecto tuyo, ya guardado."))
        self.assertEqual(quedo, {})
        r, quedo = self.publicar(self.pedido(id="no-existe"))
        self.assertFalse(r["ok"])
        self.assertEqual(quedo, {})

        def bajado(tmp):
            carpeta = os.path.join(tmp, "datos", "comunidad")
            os.makedirs(carpeta, exist_ok=True)
            with open(os.path.join(carpeta, "letrero-de-ana.json"), "w", encoding="utf-8") as f:
                json.dump(el_letrero(autor="ana-perez"), f)
        r, quedo = self.publicar(self.pedido(), antes=bajado)
        self.assertEqual((r["ok"], r["error"]), (False, "Solo puedes publicar un proyecto tuyo, ya guardado."), "lo que bajó de otra persona no es suyo")
        self.assertEqual(quedo, {})

    def test_una_foto_que_no_sirve_se_dice_y_no_deja_nada(self):
        mias = {"letrero-de-ana.json": el_letrero()}
        chica = foto_formato.a_texto(con_medidas(la_foto(), 20, 20))
        for cambio in ({"foto": "%%%"}, {"foto": ""}, {"foto": 7}, {"miniatura": None}, {"foto": foto_formato.a_texto(b"no es una foto")},
                       {"foto": chica}, {"miniatura": foto_formato.a_texto(con_medidas(la_foto(), foto_formato.MINIATURA["lado"] + 1, 64))}):
            r, quedo = self.publicar(self.pedido(**cambio), mias=mias)
            self.assertFalse(r["ok"], cambio)
            self.assertIn(r["error"], ("Esa foto no sirve.", "No pude armar el paquete."), cambio)
            self.assertTrue(r["detalle"], cambio)
            self.assertEqual(quedo, {}, cambio)

    def test_un_nombre_que_sale_de_la_carpeta_no_pasa(self):
        for malo in ("../letrero-de-ana", "..", "letrero-de-ana/../x", "/etc/passwd", "Letrero", "", 7, None, ["letrero-de-ana"]):
            r, quedo = self.publicar(self.pedido(id=malo), mias={"letrero-de-ana.json": el_letrero()})
            self.assertEqual((r["ok"], r["error"]), (False, "Ese nombre de proyecto no es válido."), malo)
            self.assertEqual(quedo, {}, malo)

    def test_publicar_de_nuevo_reemplaza_el_paquete(self):
        def antes(tmp):
            carpeta = os.path.join(tmp, "Talla", "letrero-de-ana")
            os.makedirs(carpeta)
            with open(os.path.join(carpeta, "letrero-de-ana" + paquete.SUFIJO), "wb") as f:
                f.write(b"el paquete de antes")
            with open(os.path.join(carpeta, "LEEME.txt"), "w", encoding="utf-8") as f:
                f.write("lo que ya estaba")
        r, quedo = self.publicar(self.pedido(), mias={"letrero-de-ana.json": el_letrero()}, antes=antes)
        self.assertTrue(r["ok"], r)
        self.assertEqual(sorted(os.path.basename(x) for x in quedo), ["LEEME.txt", "letrero-de-ana" + paquete.SUFIJO])
        self.assertEqual(quedo[os.path.join("Talla", "letrero-de-ana", "LEEME.txt")], b"lo que ya estaba", "lo demás de la carpeta no se toca")
        self.assertTrue(paquete.leer(quedo[os.path.join("Talla", "letrero-de-ana", "letrero-de-ana" + paquete.SUFIJO)]))

    def test_la_accion_recibe_todo_por_archivo_y_ninguna_sale_a_internet(self):
        with open(os.path.join(RAIZ, "acciones.json"), encoding="utf-8") as f:
            acciones = json.load(f)["acciones"]
        a = acciones["proyectoPublicar"]
        self.assertEqual(a["entrada"], "archivo")
        self.assertFalse(any(x.startswith("$") for x in a["args"]))
        self.assertEqual(sorted(a["datos"]), ["foto", "id", "miniatura"])
        self.assertEqual(acciones["comunidadPublicar"]["datos"], {}, "abrir el formulario no lleva nada de la persona")
        for script in ("publicar.py", "paquete.py", "foto_formato.py", "proyecto_formato.py", "comunidad.py"):
            with open(os.path.join(RAIZ, "bin", script), encoding="utf-8") as f:
                codigo = f.read()
            for red in ("urllib", "http.client", "socket", "requests", "subprocess", "webbrowser"):
                self.assertNotIn("import " + red, codigo, f"{script} no sale a internet ni corre nada")


class LoQueSeBajaDeLaComunidad(unittest.TestCase):
    """Del catálogo al disco y del disco a la pantalla. Bajar es de la pieza «catalogo» (el host baja, bin/catalogo.py valida
    y guarda); aquí el archivo «bajado» es uno local, y se revisa todo lo que pasa después. Nada toca internet."""

    @classmethod
    def setUpClass(cls):
        r = subprocess.run([sys.executable, os.path.join(RAIZ, "herramientas", "conocidos.py")], capture_output=True, text=True, timeout=60)
        if r.returncode != 0:
            raise AssertionError(r.stderr)
        cls.conocidos = json.loads(r.stdout)

    def catalogo(self, raiz, proyectos, fotos):
        """Un catálogo como el del repo: cada proyecto en su carpeta, cada foto, y los dos índices armados con lo que el repo
        sabe de Talla (herramientas/conocidos.py)."""
        import catalogo
        for p in proyectos:
            os.makedirs(os.path.join(raiz, "proyectos", p["categoria"]), exist_ok=True)
            with open(os.path.join(raiz, "proyectos", p["categoria"], p["id"] + ".json"), "w", encoding="utf-8") as f:
                json.dump(p, f)
        os.makedirs(os.path.join(raiz, "fotos"), exist_ok=True)
        for ident, jpeg in fotos.items():
            with open(os.path.join(raiz, "fotos", ident + ".json"), "w", encoding="utf-8") as f:
                json.dump({"formato": 1, "id": ident, "jpeg": foto_formato.a_texto(jpeg)}, f)
        problemas = []
        for tid, modulo in (("proyectos", proyecto_formato), ("fotos", foto_formato)):
            t = catalogo.armar_tipo(tid, dict(self.conocidos[tid]))
            indice, malos = catalogo.generar(raiz, t, modulo)
            problemas += malos
            with open(os.path.join(raiz, t["indice"]), "w", encoding="utf-8") as f:
                json.dump(indice, f)
        return problemas

    def bajar(self, casa, raiz, tipo, ident):
        """Lo que hace el host al bajar algo: valida el índice y después instala el archivo con la huella de ese índice."""
        lista = casa.correr("catalogo.py", "indice", {"tipo": tipo, "archivo": os.path.join(raiz, tipo, "index.json")})
        self.assertTrue(lista["ok"], lista)
        e = next(x for x in lista[tipo] if x["id"] == ident)
        return lista, casa.correr("catalogo.py", "instalar", {"tipo": tipo, "archivo": os.path.join(raiz, e["ruta"]), "id": ident, "sha256": e["sha256"]})

    def test_del_catalogo_a_la_lista_de_proyectos(self):
        publicado = el_letrero(autor="ana-perez")
        with Casa() as casa:
            raiz = os.path.join(casa.raiz, "catalogo")
            self.assertEqual(self.catalogo(raiz, [publicado], {"letrero-de-ana": la_foto()}), [])
            lista, r = self.bajar(casa, raiz, "proyectos", "letrero-de-ana")
            (entrada,) = lista["proyectos"]
            self.assertEqual(sorted(entrada), sorted([*(k for k in proyecto_formato.RESUMEN if k not in ("materiales", "replica")),
                                                      "ruta", "sha256", "tamano"]),
                             "la galería se arma con el resumen, sin bajar la receta")
            self.assertEqual(entrada["autor"], "ana-perez")
            self.assertTrue(r["ok"], r)
            self.assertEqual(casa.hay("datos", "comunidad"), ["letrero-de-ana.json"])
            self.assertEqual(casa.hay("datos", "recetas"), [], "lo bajado no se mezcla con lo de la persona")
            # La app lo lista con quién lo publicó, y lo abre entero.
            vistos = {x["id"]: x for x in casa.correr("receta.py", "listar", {})["recetas"]}
            self.assertEqual((vistos["letrero-de-ana"]["origen"], vistos["letrero-de-ana"]["autor"]), ("comunidad", "ana-perez"))
            self.assertEqual((vistos["numero-casa"]["origen"], vistos["numero-casa"]["autor"]), ("ejemplo", ""))
            abierto = casa.correr("receta.py", "leer", {"id": "letrero-de-ana"})
            self.assertEqual((abierto["ok"], abierto["origen"], abierto["receta"]), (True, "comunidad", publicado))
            # Lo que la galería marca como «ya lo tienes» sale de aquí.
            tengo = casa.correr("catalogo.py", "listar", {"tipo": "proyectos"})
            self.assertEqual([x["id"] for x in tengo["proyectos"]], ["letrero-de-ana"])
            # Su foto: se baja igual, y la interfaz la recibe solo si pasa el formato de nuevo.
            _, f = self.bajar(casa, raiz, "fotos", "letrero-de-ana")
            self.assertTrue(f["ok"], f)
            self.assertEqual(f["item"]["jpeg"], foto_formato.a_texto(la_foto()))
            fotos = casa.correr("comunidad.py", "fotos", {"ids": ["letrero-de-ana", "no-existe"]})
            self.assertEqual(fotos, {"ok": True, "fotos": {"letrero-de-ana": foto_formato.a_texto(la_foto())}})

    def test_lo_que_no_calza_con_el_indice_no_se_guarda(self):
        publicado = el_letrero(autor="ana-perez")
        with Casa() as casa:
            raiz = os.path.join(casa.raiz, "catalogo")
            self.assertEqual(self.catalogo(raiz, [publicado], {"letrero-de-ana": la_foto()}), [])
            lista = casa.correr("catalogo.py", "indice", {"tipo": "proyectos", "archivo": os.path.join(raiz, "proyectos", "index.json")})
            (e,) = lista["proyectos"]
            archivo = os.path.join(raiz, e["ruta"])
            # Alguien cambia el archivo después de armado el índice: la huella ya no calza.
            with open(archivo, "w", encoding="utf-8") as f:
                json.dump({**publicado, "descripcion": {"es": "Otra cosa"}}, f)
            r = casa.correr("catalogo.py", "instalar", {"tipo": "proyectos", "archivo": archivo, "id": e["id"], "sha256": e["sha256"]})
            self.assertEqual((r["ok"], r["codigo"]), (False, "danado"))
            # Un id que no está en el índice, o una huella inventada: tampoco.
            for ident, huella in (("otro-proyecto", e["sha256"]), (e["id"], "0" * 64), ("../x", e["sha256"])):
                r = casa.correr("catalogo.py", "instalar", {"tipo": "proyectos", "archivo": archivo, "id": ident, "sha256": huella})
                self.assertFalse(r["ok"], ident)
            self.assertEqual(casa.hay("datos", "comunidad"), [])

    def test_el_indice_deja_pasar_solo_lo_que_pasa_el_formato(self):
        """Una entrada rara del índice (un campo de más, un autor que no es una cuenta, un texto con código) no llega a la
        galería. Las demás sí: una entrada mala no bota la lista."""
        bueno = proyecto_formato.resumen(el_letrero(autor="ana-perez"))
        cola = {"ruta": "proyectos/letrero/letrero-de-ana.json", "sha256": "a" * 64, "tamano": 100}
        malas = [{**bueno, "id": "con-nota", "nota": "hola", **cola, "ruta": "proyectos/letrero/con-nota.json"},
                 {**bueno, "id": "sin-cuenta", "autor": "Ana Pérez <ana@example.com>", **cola, "ruta": "proyectos/letrero/sin-cuenta.json"},
                 {**bueno, "id": "con-codigo", "nombre": {"es": "<img src=x onerror=alert(1)>"}, **cola, "ruta": "proyectos/letrero/con-codigo.json"},
                 {**bueno, "id": "otra-ruta", **cola, "ruta": "https://example.com/otra-ruta.json"},
                 {**bueno, "id": "sin-huella", "ruta": "proyectos/letrero/sin-huella.json", "tamano": 100},
                 "una frase", 7, None]
        with Casa() as casa:
            indice = os.path.join(casa.raiz, "index.json")
            with open(indice, "w", encoding="utf-8") as f:
                json.dump({"formato": 2, "proyectos": [*malas, {**bueno, **cola}]}, f)
            lista = casa.correr("catalogo.py", "indice", {"tipo": "proyectos", "archivo": indice})
            self.assertTrue(lista["ok"], lista)
            self.assertEqual([x["id"] for x in lista["proyectos"]], ["letrero-de-ana"])

    def test_lo_que_no_es_un_proyecto_no_entra_al_catalogo(self):
        """El índice se arma solo con lo que pasa el formato: sin autor, con un campo de más o con una foto con datos de la
        cámara, el catálogo lo dice y no lo publica."""
        with Casa() as casa:
            raiz = os.path.join(casa.raiz, "catalogo")
            problemas = self.catalogo(raiz, [el_letrero(autor="ana-perez"), el_letrero(id="sin-autor"), {**el_letrero(id="con-codigo", autor="ana-perez"), "codigo": "G0"}],
                                      {"letrero-de-ana": la_foto(), "con-rastros": con_datos_de_camara(la_foto())})
            self.assertEqual(len(problemas), 3, problemas)
            for nombre in ("sin-autor", "con-codigo", "con-rastros"):
                self.assertTrue(any(nombre in p for p in problemas), nombre)

    def test_lo_mio_gana_sobre_lo_bajado_y_lo_bajado_sobre_el_ejemplo(self):
        with Casa() as casa:
            casa.dejar("comunidad", "letrero-de-ana.json", el_letrero(autor="ana-perez"))
            casa.dejar("comunidad", "numero-casa.json", {**ejemplo("numero-casa"), "autor": "matias-soto"})
            vistos = {x["id"]: x for x in casa.correr("receta.py", "listar", {})["recetas"]}
            self.assertEqual((vistos["letrero-de-ana"]["origen"], vistos["numero-casa"]["origen"]), ("comunidad", "comunidad"))
            casa.dejar("recetas", "letrero-de-ana.json", el_letrero(descripcion={"es": "La mía, con otro texto."}))
            vistos = {x["id"]: x for x in casa.correr("receta.py", "listar", {})["recetas"]}
            self.assertEqual((vistos["letrero-de-ana"]["origen"], vistos["letrero-de-ana"]["autor"]), ("mia", ""))
            abierto = casa.correr("receta.py", "leer", {"id": "letrero-de-ana"})
            self.assertEqual((abierto["origen"], abierto["receta"]["descripcion"]["es"]), ("mia", "La mía, con otro texto."))

    def test_un_archivo_bajado_que_no_es_un_proyecto_publicado_no_se_abre(self):
        """En la carpeta de lo bajado vale solo un proyecto con la cuenta de quien lo publicó: sin autor, o con un texto en vez
        de una cuenta, no se lista ni se abre (y se cuenta aparte, sin botar la lista)."""
        with Casa() as casa:
            casa.dejar("comunidad", "sin-autor.json", el_letrero(id="sin-autor"))
            casa.dejar("comunidad", "con-frase.json", el_letrero(id="con-frase", autor="Ana, la de la esquina"))
            casa.dejar("comunidad", "roto.json", "{no es json")
            casa.dejar("comunidad", "letrero-de-ana.json", el_letrero(autor="ana-perez"))
            r = casa.correr("receta.py", "listar", {})
            self.assertEqual([x["id"] for x in r["recetas"] if x["origen"] == "comunidad"], ["letrero-de-ana"])
            self.assertEqual(sorted(x["archivo"] for x in r["rotas"]), ["con-frase.json", "roto.json", "sin-autor.json"])
            for ident in ("sin-autor", "con-frase", "roto"):
                self.assertFalse(casa.correr("receta.py", "leer", {"id": ident})["ok"], ident)

    def test_quitar_un_proyecto_bajado_lo_manda_a_la_papelera(self):
        with Casa() as casa:
            casa.dejar("comunidad", "letrero-de-ana.json", el_letrero(autor="ana-perez"))
            r = casa.correr("receta.py", "eliminar", {"id": "letrero-de-ana"})
            self.assertEqual(r, {"ok": True, "id": "letrero-de-ana"})
            self.assertEqual(casa.hay("datos", "comunidad"), [])
            (copia,) = casa.hay("datos", "papelera")
            self.assertRegex(copia, r"^letrero-de-ana-\d+\.json$")
            # Con uno mío y uno bajado del mismo nombre sale primero el mío, que es el que se ve.
            casa.dejar("comunidad", "letrero-de-ana.json", el_letrero(autor="ana-perez"))
            casa.dejar("recetas", "letrero-de-ana.json", el_letrero())
            self.assertTrue(casa.correr("receta.py", "eliminar", {"id": "letrero-de-ana"})["ok"])
            self.assertEqual((casa.hay("datos", "recetas"), casa.hay("datos", "comunidad")), ([], ["letrero-de-ana.json"]))
            self.assertEqual(casa.correr("receta.py", "leer", {"id": "letrero-de-ana"})["origen"], "comunidad")

    def test_las_fotos_guardadas_se_revisan_antes_de_mostrarse(self):
        import comunidad
        buena = {"formato": 1, "id": "letrero-de-ana", "jpeg": foto_formato.a_texto(la_foto())}
        with Casa() as casa:
            casa.dejar("fotos", "letrero-de-ana.json", buena)
            casa.dejar("fotos", "con-rastros.json", {**buena, "id": "con-rastros", "jpeg": foto_formato.a_texto(con_datos_de_camara(la_foto()))})
            casa.dejar("fotos", "otro-nombre.json", buena)
            casa.dejar("fotos", "sin-foto.json", {"formato": 1, "id": "sin-foto"})
            casa.dejar("fotos", "con-codigo.json", {**buena, "id": "con-codigo", "jpeg": "<svg onload=alert(1)>"})
            casa.dejar("fotos", "roto.json", "{no")
            os.symlink(os.path.join(casa.datos, "fotos", "letrero-de-ana.json"), os.path.join(casa.datos, "fotos", "enlace.json"))
            pedidos = ["letrero-de-ana", "con-rastros", "otro-nombre", "sin-foto", "con-codigo", "roto", "enlace", "no-existe", "../config", "Letrero", 7, None]
            r = casa.correr("comunidad.py", "fotos", {"ids": pedidos})
            self.assertEqual(r, {"ok": True, "fotos": {"letrero-de-ana": buena["jpeg"]}})
            # De una vez se entregan a lo más MAX_IDS, y un pedido raro no bota nada.
            muchos = [f"foto-{i}" for i in range(comunidad.MAX_IDS + 5)]
            for ident in muchos:
                casa.dejar("fotos", ident + ".json", {**buena, "id": ident})
            self.assertEqual(sorted(casa.correr("comunidad.py", "fotos", {"ids": muchos})["fotos"]), sorted(muchos[:comunidad.MAX_IDS]))
            for raro in ({}, {"ids": "letrero-de-ana"}, {"ids": None}, {"ids": [[]]}):
                self.assertEqual(casa.correr("comunidad.py", "fotos", raro), {"ok": True, "fotos": {}})

    def test_sin_nada_bajado_la_app_funciona_igual(self):
        with Casa() as casa:
            self.assertEqual(casa.correr("comunidad.py", "fotos", {"ids": ["letrero-de-ana"]}), {"ok": True, "fotos": {}})
            self.assertTrue(all(x["origen"] == "ejemplo" for x in casa.correr("receta.py", "listar", {})["recetas"]))

    def test_lo_que_el_catalogo_sabe_de_los_proyectos_sale_de_la_app(self):
        """herramientas/conocidos.py le dice al repo del catálogo cómo es cada tipo, qué archivos lleva copiados (con su
        huella) y qué nombres ya están tomados por los ejemplos."""
        import hashlib
        d = self.conocidos
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            tipos = json.load(f)["catalogo"]["tipos"]
        self.assertEqual(d["proyectos"], {**tipos["proyectos"], "campos": list(proyecto_formato.RESUMEN)})
        self.assertEqual(d["fotos"], {**tipos["fotos"], "campos": ["formato", "id"]})
        self.assertEqual(d["ejemplos"], sorted(x[:-5] for x in os.listdir(os.path.join(RAIZ, "recetas")) if x.endswith(".json")))
        self.assertEqual(sorted(d["copias"]), ["aprendizaje_formato.py", "catalogo.py", "foto_formato.py", "paquete.py", "proyecto_formato.py", "receta_formato.py"])
        for nombre, huella in d["copias"].items():
            with open(os.path.join(RAIZ, "bin", nombre), "rb") as f:
                crudo = f.read()
            self.assertEqual(huella, hashlib.sha256(crudo).hexdigest(), nombre)
            if nombre != "catalogo.py":
                # Lo que se copia al catálogo no depende de la app: importa solo la biblioteca estándar y otras copias.
                propios = set(re.findall(r"^import (\w+)", crudo.decode("utf-8"), re.M)) - {"base64", "binascii", "io", "json", "math", "re", "zipfile"}
                self.assertLessEqual(propios, {x[:-3] for x in d["copias"]}, nombre)

    def test_el_motor_que_dibuja_los_planos_del_catalogo_sale_de_la_app(self):
        """El catálogo dibuja el plano de cada pieza con copias de ui/motor/. Las tres se bastan solas: no cargan nada
        más de la app, no leen archivos y no salen a internet."""
        import hashlib
        d = self.conocidos
        self.assertEqual(sorted(d["copias_motor"]), ["adornos.js", "geometria.js", "plano.js"])
        for nombre, huella in d["copias_motor"].items():
            with open(os.path.join(RAIZ, "ui", "motor", nombre), "rb") as f:
                crudo = f.read()
            self.assertEqual(huella, hashlib.sha256(crudo).hexdigest(), nombre)
            codigo = "\n".join(x for x in crudo.decode("utf-8").split("\n") if not x.lstrip().startswith(("//", "*", "/*")))
            # De la app usan solo lo que ellas mismas exponen. Las tablas de fresas son opcionales: el plano no las pide.
            self.assertLessEqual(set(re.findall(r"globalThis\.(Talla\w+)", codigo)),
                                 {"TallaGeo", "TallaAdornos", "TallaPlano", "TallaFresas"}, nombre)
            for malo in ("require(", "import ", "fetch(", "XMLHttpRequest", "eval(", "Function(", "process.", "document.",
                         "localStorage"):
                self.assertNotIn(malo, codigo, f"{nombre}: {malo}")


if __name__ == "__main__":
    unittest.main()
