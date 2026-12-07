"""Pruebas de lo propio de Talla en Python. Cada una corre con una carpeta temporal: nunca toca datos reales.

Las recetas de ejemplo (recetas/) sí se leen: vienen con la app y no son de nadie. Lo que guarda la persona va a la carpeta de
datos, que aquí siempre es temporal.
"""
import json
import re
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "bin"))
import receta_formato  # noqa: E402


def ia_falsa(carpeta):
    """Deja la IA falsa (pruebas/ia_falsa.py) como `claude` en `carpeta`. Nunca se llama a una IA de verdad."""
    os.makedirs(carpeta, exist_ok=True)
    destino = os.path.join(carpeta, "claude")
    shutil.copy(os.path.join(RAIZ, "pruebas", "ia_falsa.py"), destino)
    os.chmod(destino, 0o755)
    return carpeta


def correr(script, *args, entrada=None, mias=None, ia=None):
    """Corre bin/<script> como lo corre el host: lo de la persona en un archivo de entrada y el último argumento es la salida.

    `mias`: {"id.json": receta} que se deja en la carpeta de datos antes de correr, como si la persona la hubiera guardado.
    `ia`: variables de IA_FALSA_* para la IA falsa. Con esto, devuelve (salida, llamadas): lo que respondió el script y la lista
    de lo que recibió la IA falsa en cada vuelta."""
    with tempfile.TemporaryDirectory() as tmp:
        datos = os.path.join(tmp, "datos")
        for nombre, receta in (mias or {}).items():
            os.makedirs(os.path.join(datos, "recetas"), exist_ok=True)
            with open(os.path.join(datos, "recetas", nombre), "w", encoding="utf-8") as f:
                json.dump(receta, f)
        archivos = []
        if entrada is not None:
            ruta = os.path.join(tmp, "entrada.json")
            with open(ruta, "w", encoding="utf-8") as f:
                json.dump(entrada, f)
            archivos.append(ruta)
        salida = os.path.join(tmp, "salida.json")
        entorno = {**os.environ, "HOME": tmp, "TALLA_DATOS": datos}
        registro = os.path.join(tmp, "ia.jsonl")
        if ia is not None:
            entorno["PATH"] = ia_falsa(os.path.join(tmp, "bin")) + os.pathsep + os.environ.get("PATH", "")
            entorno["IA_FALSA_REGISTRO"] = registro
            entorno["IA_FALSA_VUELTAS"] = os.path.join(tmp, "vueltas")
            entorno.update(ia)
        r = subprocess.run([sys.executable, os.path.join(RAIZ, "bin", script), *args, *archivos, salida],
                           capture_output=True, text=True, timeout=60, env=entorno)
        if r.returncode != 0:
            raise AssertionError(r.stderr)
        with open(salida, encoding="utf-8") as f:
            respuesta = json.load(f)
        if ia is None:
            return respuesta
        llamadas = [json.loads(l) for l in open(registro, encoding="utf-8")] if os.path.isfile(registro) else []
        return respuesta, llamadas


def ejemplo(ident):
    with open(os.path.join(RAIZ, "recetas", ident + ".json"), encoding="utf-8") as f:
        return json.load(f)


def _motor(archivo):
    """El código de un motor de ui/motor/, para revisar que diga lo mismo que el formato."""
    with open(os.path.join(RAIZ, "ui", "motor", archivo), encoding="utf-8") as f:
        return f.read()


class Listar(unittest.TestCase):
    def test_estan_las_recetas_que_trae_la_app(self):
        r = correr("receta.py", "listar")
        self.assertTrue(r["ok"])
        self.assertEqual([x["id"] for x in r["recetas"]], ["banco-nordico", "caja-sin-tornillos", "numero-casa"])
        self.assertEqual(r["rotas"], [])

    def test_el_resumen_cuenta_las_piezas_y_los_cortes(self):
        banco = next(x for x in correr("receta.py", "listar")["recetas"] if x["id"] == "banco-nordico")
        self.assertEqual((banco["piezas"], banco["cortes"], banco["material"], banco["origen"]), (3, 5, "mdf", "ejemplo"))

    def test_una_receta_rota_no_bota_la_lista(self):
        r = correr("receta.py", "listar", mias={"mala.json": {"formato": 1, "id": "mala"}})
        self.assertEqual([x["id"] for x in r["recetas"]], ["banco-nordico", "caja-sin-tornillos", "numero-casa"])
        self.assertEqual([x["archivo"] for x in r["rotas"]], ["mala.json"])

    def test_la_receta_de_la_persona_gana_sobre_el_ejemplo(self):
        mia = ejemplo("banco-nordico")
        mia["nombre"] = {"es": "Mi banco", "en": "My bench"}
        banco = next(x for x in correr("receta.py", "listar", mias={"banco-nordico.json": mia})["recetas"]
                     if x["id"] == "banco-nordico")
        self.assertEqual((banco["nombre"]["es"], banco["origen"]), ("Mi banco", "mia"))


class Leer(unittest.TestCase):
    def test_devuelve_la_receta_entera(self):
        r = correr("receta.py", "leer", entrada={"id": "banco-nordico"})
        self.assertTrue(r["ok"])
        self.assertEqual(r["origen"], "ejemplo")
        self.assertEqual(r["receta"], ejemplo("banco-nordico"))

    def test_la_que_no_existe(self):
        r = correr("receta.py", "leer", entrada={"id": "no-existe"})
        self.assertEqual(r, {"ok": False, "error": "No encontré esa receta."})

    def test_un_id_que_se_sale_de_la_carpeta(self):
        for malo in ["../app", "/etc/passwd", "con espacio", "", "MAYUSCULA"]:
            self.assertFalse(correr("receta.py", "leer", entrada={"id": malo})["ok"], malo)

    def test_una_receta_que_no_pasa_el_formato_no_se_entrega(self):
        r = correr("receta.py", "leer", entrada={"id": "banco-nordico"},
                   mias={"banco-nordico.json": {"formato": 1, "id": "banco-nordico"}})
        self.assertFalse(r["ok"])
        self.assertIn("problema", r["error"])


class Acciones(unittest.TestCase):
    def test_la_accion_declarada_manda_el_id_por_archivo(self):
        # Regla de oro: lo que escribe la persona nunca va como argumento del proceso.
        with open(os.path.join(RAIZ, "acciones.json"), encoding="utf-8") as f:
            a = json.load(f)["acciones"]["recetaLeer"]
        self.assertEqual(a["entrada"], "archivo")
        self.assertFalse(any(x.startswith("$") for x in a["args"]))


class ConLaIA(unittest.TestCase):
    """«Diséñalo con tu IA» (receta.pedir), con la IA falsa de pruebas/ia_falsa.py. Nunca se llama a una IA de verdad."""

    def pedir(self, texto, modo="", **extra):
        return correr("receta.py", "pedir", entrada={"texto": texto, **extra}, ia={"IA_FALSA_MODO": modo})

    def test_una_receta_valida_se_acepta(self):
        r, llamadas = self.pedir("una caja de 20 cm")
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["receta"]["id"], "lo-que-pediste")
        self.assertEqual(r["vueltas"], 1)
        self.assertEqual(len(llamadas), 1)

    def test_una_receta_entre_cercas_igual_se_lee(self):
        # Las IA suelen responder con ```json y una frase alrededor, aunque se les pida solo el JSON.
        r, _ = self.pedir("una caja", modo="cerca")
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["receta"]["id"], "lo-que-pediste")

    def test_si_la_primera_receta_no_sirve_se_le_dice_y_hay_segunda(self):
        r, llamadas = self.pedir("una caja", modo="mala")
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["vueltas"], 2)
        self.assertEqual(len(llamadas), 2)
        self.assertNotIn("Tu respuesta anterior no sirvió", llamadas[0]["prompt"])
        self.assertIn("Tu respuesta anterior no sirvió", llamadas[1]["prompt"])

    def test_una_receta_que_nunca_sirve_se_rechaza(self):
        r, llamadas = self.pedir("una caja", modo="siempre-mala")
        self.assertFalse(r["ok"])
        self.assertTrue(r["problemas"])
        self.assertEqual(len(llamadas), 2)   # VUELTAS: no se insiste para siempre

    def test_una_respuesta_sin_receta_se_rechaza(self):
        r, _ = self.pedir("una caja", modo="basura")
        self.assertFalse(r["ok"])

    def test_si_la_ia_se_cae_se_avisa(self):
        r, _ = self.pedir("una caja", modo="falla")
        self.assertFalse(r["ok"])
        self.assertTrue(r["error"])

    def test_un_pedido_vacio_no_llama_a_la_ia(self):
        r, llamadas = self.pedir("  ")
        self.assertFalse(r["ok"])
        self.assertEqual(llamadas, [])

    def test_lo_que_escribe_la_persona_nunca_va_como_argumento(self):
        # La regla de oro de la app: va por el archivo de entrada y de ahí a la entrada estándar de la IA.
        secreto = "una repisa de 60 cm para el pasillo"
        r, llamadas = self.pedir(secreto)
        self.assertTrue(r["ok"], r)
        self.assertNotIn(secreto, " ".join(llamadas[0]["args"]))
        self.assertIn(secreto, llamadas[0]["prompt"])

    def test_la_ia_corre_sin_mcp_ni_herramientas(self):
        _, llamadas = self.pedir("una caja")
        args = llamadas[0]["args"]
        self.assertIn("--strict-mcp-config", args)
        self.assertIn("--disallowedTools", args)

    def test_la_ia_no_recibe_las_variables_de_la_app(self):
        _, llamadas = self.pedir("una caja")
        self.assertEqual(llamadas[0]["entorno_app"], [])

    def test_con_una_receta_en_pantalla_el_pedido_es_una_correccion(self):
        base = ejemplo("banco-nordico")
        r, llamadas = self.pedir("más bajo", modo="cambio", base=json.dumps(base))
        self.assertTrue(r["ok"], r)
        prompt = llamadas[0]["prompt"]
        self.assertIn("LA RECETA DE AHORA:", prompt)
        # La receta de ahora va FUERA del bloque con el texto de la persona: lo suyo no se mezcla con los datos.
        entre = prompt.split("<<<", 1)[1].split(">>>", 1)[0]
        self.assertIn("más bajo", entre)
        self.assertNotIn("banco-nordico", entre)
        self.assertLess(base["parametros"]["alto"], 10000)
        self.assertLess(r["receta"]["parametros"]["alto"], base["parametros"]["alto"])

    def test_una_base_rota_se_ignora_y_se_disena_de_cero(self):
        r, llamadas = self.pedir("una caja", base='{"formato": 1, "id": "x"}')
        self.assertTrue(r["ok"], r)
        self.assertNotIn("LA RECETA DE AHORA:", llamadas[0]["prompt"])

    def test_lo_que_la_persona_eligio_llega_al_pedido(self):
        """Tipo, estilo, material, unión y fresa van al pedido como requisitos, aparte de lo que la persona escribió."""
        r, llamadas = self.pedir("para la entrada", tipo="banco", estilo="japandi", material="terciado",
                                 union="caja-y-espiga", grueso="18", fresa="compresion-6", pasada="4")
        self.assertTrue(r["ok"], r)
        prompt = llamadas[0]["prompt"]
        self.assertIn("LO QUE LA PERSONA YA ELIGIÓ", prompt)
        for esperado in ('"banco"', '"japandi"', '"terciado"', '"caja-y-espiga"', '"compresion-6"'):
            self.assertIn(esperado, prompt)
        # El estilo va con sus PROPIEDADES, no solo con su nombre: si no, la IA inventa qué significa japandi.
        self.assertIn("Esquinas de 2 a 10 mm", prompt)
        # Y la fresa va con la orden de no cambiarla: la elige la app, no la IA.
        self.assertIn("no la cambies", prompt)
        # Lo elegido va FUERA del bloque de la persona, que queda tal cual lo escribió.
        entre = prompt.split("<<<", 1)[1].split(">>>", 1)[0]
        self.assertIn("para la entrada", entre)
        self.assertNotIn("japandi", entre)

    def test_lo_elegido_que_no_esta_en_el_formato_se_descarta(self):
        """Nada que no esté en el formato llega a la IA, aunque la interfaz lo mande: son enums, no texto libre."""
        r, llamadas = self.pedir("una caja", tipo="dragon", estilo="no-existe", material="titanio",
                                 union="soldadura", grueso="999", fresa="laser-100")
        self.assertTrue(r["ok"], r)
        prompt = llamadas[0]["prompt"]
        for inventado in ("dragon", "no-existe", "titanio", "soldadura", "laser-100", "999"):
            self.assertNotIn(inventado, prompt, f"«{inventado}» no está en el formato y no debería llegar a la IA")
        self.assertNotIn("LO QUE LA PERSONA YA ELIGIÓ", prompt)

    def test_el_tipo_de_objeto_dice_cuanto_peso_aguanta(self):
        """El formato y el motor tienen que nombrar los mismos tipos: si no, un banco entraría sin que nadie calcule nada."""
        cargas = _motor("resiste.js").split("R.CARGAS = {", 1)[1].split("\n  };", 1)[0]
        tipos = re.findall(r"^    ([a-z][a-z-]*):", cargas, re.M)
        self.assertTrue(tipos, "no encontré las cargas de resiste.js")
        for tipo in tipos:
            self.assertIn(tipo, receta_formato.CATEGORIAS, f"resiste.js carga «{tipo}», que no es un tipo del formato")

    def test_las_familias_de_fresa_son_las_mismas_en_el_formato_y_en_el_motor(self):
        """Con una lista suelta, «laser-100» pasaba el formato y llegaba una receta nombrando una fresa que no existe."""
        bloque = _motor("fresas.js").split("F.FAMILIAS = {", 1)[1].split("\n  };", 1)[0]
        familias = re.findall(r'^    "([a-z-]+)": \{$', bloque, re.M)
        self.assertTrue(familias, "no encontré las familias de fresa en fresas.js")
        self.assertEqual(sorted(familias), sorted(receta_formato.FAMILIAS_FRESA))

    def test_un_pedido_larguisimo_se_recorta(self):
        r, llamadas = self.pedir("caja " + "a" * 5000)
        self.assertTrue(r["ok"], r)
        entre = llamadas[0]["prompt"].split("<<<", 1)[1].split(">>>", 1)[0]
        self.assertLessEqual(len(entre.strip()), 2000)

    def test_el_pedido_de_la_persona_va_por_archivo(self):
        with open(os.path.join(RAIZ, "acciones.json"), encoding="utf-8") as f:
            a = json.load(f)["acciones"]["recetaPedir"]
        self.assertEqual(a["entrada"], "archivo")
        self.assertFalse(any(x.startswith("$") for x in a["args"]))


class Guardar(unittest.TestCase):
    def test_se_guarda_y_queda_en_la_lista(self):
        r = correr("receta.py", "guardar", entrada={"receta": json.dumps({**ejemplo("caja-sin-tornillos"), "id": "mi-caja"})})
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["id"], "mi-caja")

    def test_no_pisa_una_receta_que_ya_existe(self):
        r = correr("receta.py", "guardar", entrada={"receta": json.dumps(ejemplo("banco-nordico"))})
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["id"], "banco-nordico-2")

    def test_una_receta_invalida_no_se_guarda(self):
        r = correr("receta.py", "guardar", entrada={"receta": json.dumps({"formato": 1, "id": "x"})})
        self.assertFalse(r["ok"])
        self.assertTrue(r["problemas"])

    def test_lo_que_no_es_json_no_se_guarda(self):
        r = correr("receta.py", "guardar", entrada={"receta": "no soy una receta"})
        self.assertFalse(r["ok"])


if __name__ == "__main__":
    unittest.main()
