"""Lo general de la app en Python, y lo que está escrito en dos lados: que digan lo mismo.

    python3 -m unittest discover -s pruebas -p 'test_app.py'
Cada prueba corre con una carpeta temporal: nunca toca datos reales. Lo común está en pruebas/apoyo.py.
"""
import json
import random
import re
import os
import subprocess
import unittest

from apoyo import RAIZ, _motor, ejemplo, la_foto

import aprendizaje_formato  # noqa: E402  (apoyo deja bin/ en sys.path)
import codigo_revisa  # noqa: E402  (apoyo deja bin/ en sys.path)
import foto_formato  # noqa: E402  (apoyo deja bin/ en sys.path)
import modelo_revisa  # noqa: E402  (apoyo deja bin/ en sys.path)
import paquete  # noqa: E402  (apoyo deja bin/ en sys.path)
import proyecto_formato  # noqa: E402  (apoyo deja bin/ en sys.path)
import receta  # noqa: E402  (apoyo deja bin/ en sys.path)
import receta_etapas  # noqa: E402  (apoyo deja bin/ en sys.path)
import receta_formato  # noqa: E402  (apoyo deja bin/ en sys.path)


def _constantes():
    """Las listas que la interfaz tiene repetidas del formato, leídas de los motores de verdad (con node)."""
    guion = """
      const path = require("path");
      for (const f of ["geometria", "cuerpos", "adornos", "armable", "fresas", "resiste", "alcanza", "muestras", "corte", "lecciones", "arregla", "lista", "empalmes"]) require(path.join(process.argv[1], "ui/motor", f + ".js"));
      const C = globalThis.TallaCuerpos, M = globalThis.TallaMuestras, A = globalThis.TallaAlcanza, Ar = globalThis.TallaArmable;
      const F = globalThis.TallaFresas, Re = globalThis.TallaResiste, Co = globalThis.TallaCorte, L = globalThis.TallaLecciones;
      const alTope = Object.fromEntries(Object.keys(L.LECCIONES).map((id) => [id, L.TOPE]));
      const bordes = [0, 3, 4, 10, 20, 60, 100].map((m) => { F.franja(m); return [m, A.borde()]; });
      F.franja(NaN);
      const Em = globalThis.TallaEmpalmes, lim = Em.limites();
      process.stdout.write(JSON.stringify({ empalmes: { tipos: Em.TIPOS, caras: Em.CARAS, max: Em.MAX, tapa: Em.TAPA, lejos: Em.LEJOS,
          grueso: Em.GRUESO, larga: [lim.ancho, 2 * lim.largo], area: F.MAQUINA.area, cabe: [lim.ancho, lim.largo],
          franjas: [[520, 1700], [1700, 520], [590, 890], [600, 1800], [500, 480], [580, 1760], [580, 1761], [880, 1150], [881, 1150], [300, 881]]
            .map(([a, b]) => [a, b, Em.franja({ categoria: "arcade" }, { contorno: [["M", 0, 0], ["L", a, 0], ["L", a, b], ["L", 0, b], ["Z"]] })]) },
        formas: C.FORMAS, materialesExtra: C.MATERIALES, cortes: C.CORTES, tipos: M.TIPOS,
        uniones: Object.keys(M.UNIONES), materiales: Object.keys(M.MATERIALES), estilos: M.ESTILOS, separa: A.SEPARA, sierra: A.SIERRA,
        borde: Ar.BORDE, comoCaja: Ar.COMO_CAJA, secciones: M.SECCIONES, perfiles: M.PERFILES,
        margen: F.MARGEN, margenMax: F.MARGEN_MAX, margenAhora: F.MAQUINA.margen, rodea: A.RODEA, bordes,
        leccionesDicen: Object.values(L.LECCIONES).map((l) => l.dice),
        lecciones: Object.keys(L.LECCIONES), leccionesCuantas: L.CUANTAS, leccionesTope: L.TOPE, leccionesAlTope: L.escribir(alTope),
        encajan: F.ENCAJAN, holguraEncaje: F.HOLGURA_ENCAJE, puenteLargo: Co.PUENTE.largo, fresaMax: F.MAQUINA.diametroMax,
        vuelco: Re.VUELCO.bloquea, cuelgan: Re.CUELGAN, seFijan: Re.SE_FIJAN, cargas: Re.CARGAS, aguanta: Re.MATERIALES, flecha: Re.FLECHA,
        toca: Re.TOCA, cerca: Re.CERCA, sueltas: Re.SUELTAS,
        componentes: globalThis.TallaAdornos.COMPONENTES, compras: globalThis.TallaLista.COMPONENTES, margenAdorno: globalThis.TallaAdornos.MARGEN,
        calco: { ...globalThis.TallaAdornos.CALCO, modos: globalThis.TallaAdornos.MODOS,
          traza: (() => { const K = require(path.join(process.argv[1], "ui/motor/calco.js")); return { lado: K.LADO, contornos: K.MAX_CONTORNOS, puntos: K.MAX_PUNTOS }; })() },
        comunidad: { pares: L.MAX_PARES, deTodos: L.DE_TODOS, minimo: L.MINIMO, reglas: L.MAX_REGLAS, tipos: L.MAX_TIPOS, veces: L.MAX_VECES,
          masLargo: L.escribirPorTipo(Object.fromEntries(Array.from({ length: L.MAX_PARES + 9 }, (_, i) =>
            ["a" + "bcdefghijk"[Math.floor(i / 10)].repeat(21) + "lmnopqrstu"[i % 10] + "z." + Object.keys(L.LECCIONES).sort((a, b) => b.length - a.length)[0], L.TOPE]))) },
        rasgos: Object.fromEntries(Object.keys(M.ESTILOS).map((e) => [e, M.rasgos(e)])),
        familias: Object.fromEntries(Object.keys(M.PERFILES).map((t) => [t, M.familia(t)])) }));
    """
    r = subprocess.run(["node", "-e", guion, RAIZ], capture_output=True, text=True, timeout=60)
    if r.returncode != 0:
        raise AssertionError(r.stderr)
    return json.loads(r.stdout)


class LoMismoEnLosDosLados(unittest.TestCase):
    """La interfaz repite listas del formato (tipos, uniones, estilos, formas de los extras). Si se separan, la mesa ofrece algo
    que el formato rechaza, o la IA recibe un estilo con otras medidas que las que se ven en pantalla."""

    @classmethod
    def setUpClass(cls):
        cls.js = _constantes()

    def test_los_topes_de_la_conversacion(self):
        """Lo que la interfaz recorta antes de mandar (CHARLA en ui/app.js), lo que acepta el host (app.json) y lo que lee
        bin/receta_charla.py dicen lo mismo. Si no, el host bota la pregunta entera, o Python bota lo conversado sin decirlo."""
        import receta_charla  # noqa: PLC0415
        with open(os.path.join(RAIZ, "ui", "app.js"), encoding="utf-8") as f:
            m = re.search(r"const CHARLA = \{([^}]*)\};", f.read())
        self.assertIsNotNone(m, "ui/app.js tiene CHARLA")
        js = {k: int(v) for k, v in re.findall(r"(\w+): (\d+)", m.group(1))}
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            acciones = json.load(f)["acciones"]
        habla, cambia = acciones["recetaConversar"]["datos"], acciones["recetaCambiar"]["datos"]
        self.assertEqual(js, {"texto": receta_charla.MAX_TEXTO, "turnos": receta_charla.MAX_TURNOS,
                              "largo": receta_charla.MAX_CHARLA, "receta": habla["receta"]["max"],
                              "piezas": receta_charla.MAX_ELEGIDAS, "tengo": habla["tengo"]["max"]})
        self.assertEqual(habla["texto"]["max"], receta_charla.MAX_TEXTO)
        self.assertEqual(habla["charla"]["max"], receta_charla.MAX_CHARLA)
        self.assertEqual(cambia["charla"]["max"], receta_charla.MAX_CHARLA)
        self.assertEqual(cambia["receta"]["max"], habla["receta"]["max"])
        self.assertEqual(cambia["rechazada"]["max"], habla["receta"]["max"], "la segunda vuelta manda una receta igual de grande")
        self.assertEqual(cambia["motivos"]["max"], habla["motivos"]["max"])
        self.assertEqual(cambia["motivos"]["max"], acciones["recetaPedir"]["datos"]["motivos"]["max"])
        self.assertEqual(habla["receta"]["max"], acciones["recetaPedir"]["datos"]["base"]["max"])
        self.assertEqual(habla["tengo"]["max"], acciones["recetaPedir"]["datos"]["tengo"]["max"])
        self.assertNotIn("pieza", habla, "las piezas van juntas, en «piezas»")

    def test_los_topes_del_calco(self):
        """Un calco dice sus topes en cuatro lados: el formato (bin/receta_formato.py), el motor que lo pone en la pieza
        (ui/motor/adornos.js), el que lo calca (ui/motor/calco.js) y lo que acepta el host (app.json). Si se separan, Talla
        calca un dibujo que después su propio formato rechaza."""
        c = self.js["calco"]
        self.assertEqual((c["lado"], c["contornos"], c["puntos"], c["maximo"]),
                         (receta_formato.CALCO_LADO, receta_formato.CALCO["contornos"], receta_formato.CALCO["puntos"], receta_formato.MAX_CALCOS))
        self.assertEqual([float(x) for x in c["tamano"]], list(receta_formato.CALCO["tamano"]))
        self.assertEqual(c["traza"], {"lado": receta_formato.CALCO_LADO, "contornos": receta_formato.CALCO["contornos"],
                                      "puntos": receta_formato.CALCO["puntos"]})
        self.assertEqual(tuple(c["modos"]), receta_formato.MODOS_ADORNO)
        with open(os.path.join(RAIZ, "ui", "index.html"), encoding="utf-8") as f:
            self.assertIn('<script src="motor/calco.js"></script>', f.read())
        import receta_etapas  # noqa: PLC0415
        self.assertIn("calcos", receta_etapas.CAMPOS_FORMA)
        self.assertIn("calcos", receta_etapas.CAMPOS_ENCAJE)

    def test_los_componentes_comprados_dicen_la_misma_medida_en_todos_lados(self):
        """Un componente comprado dice su medida en cuatro lados: el formato (que se la dice a la IA), el motor que dibuja el
        recorte, la lista de compra y la pantalla. Una medida distinta en uno de ellos es un botón que no entra."""
        motor, compras = self.js["componentes"], self.js["compras"]
        self.assertEqual(list(motor), list(receta_formato.COMPONENTES))
        self.assertEqual(list(compras), list(receta_formato.COMPONENTES))
        for k, c in receta_formato.COMPONENTES.items():
            self.assertEqual({x: float(v) for x, v in motor[k].items()}, {x: float(v) for x, v in c.items() if x != "dice"}, k)
        with open(os.path.join(RAIZ, "ui", "app.js"), encoding="utf-8") as f:
            bloque = f.read().split("const COMPONENTE = {", 1)[1].split("};", 1)[0]
        nombres = dict(re.findall(r'"([a-z0-9-]+)": "([^"]+)"', bloque))
        self.assertEqual(nombres, {k: c["dice"] for k, c in receta_formato.COMPONENTES.items()})
        with open(os.path.join(RAIZ, "ui", "idiomas", "en.json"), encoding="utf-8") as f:
            en = json.load(f)["textos"]
        for k, c in receta_formato.COMPONENTES.items():
            self.assertIn(compras[k], en, k)
            self.assertIn(c["dice"], en, k)
        # El tope de tablero de un botón: el mismo número en el motor, en la lista de compra y en lo que lee la IA.
        tope = f"{receta_formato.TABLERO_BOTON:g}"
        for k in ("boton-30", "boton-24"):
            self.assertEqual(receta_formato.COMPONENTES[k]["tablero"], receta_formato.TABLERO_BOTON)
            self.assertIn(f"hasta {tope} mm con su tuerca", compras[k])
        for tipo in ("bartop", "control-arcade"):
            self.assertIn(f"tablero de {tope} mm o menos", " ".join(receta_formato.tipo_en_palabras(tipo)), tipo)
        # El pedido nombra cada componente con su recorte, y las formas (etapa 2) también.
        self.assertEqual(self.js["margenAdorno"], 6)
        caja = ejemplo("caja-sin-tornillos")
        formas = receta_etapas.pedido_formas(receta_etapas.formas_de_la_idea(caja, caja), caja["ensamble"], 6, caja["material"]["grueso"], None)
        for dice in (receta_formato.contrato(), formas if isinstance(formas, str) else "\n".join(formas)):
            for k, c in receta_formato.COMPONENTES.items():
                self.assertIn(f"{k}: {c['dice']}. Su recorte es", dice, k)
            self.assertIn("círculo de 90 mm cortado por cuatro lados rectos, a 78,5 mm entre lados opuestos", dice)
            self.assertIn("agujero redondo de 30 mm", dice)
            self.assertIn("los hace la persona con taladro", dice)

    def test_un_componente_es_cual_y_donde_y_nada_mas(self):
        """La receta dice qué componente y dónde va su centro. No trae ninguna medida, ni un contorno, ni una fresa: una
        medida escrita por la IA es justo lo que esta lista evita."""
        def con(componentes):
            r = json.loads(json.dumps(ejemplo("caja-sin-tornillos")))
            r["piezas"][0]["componentes"] = componentes
            return [x for x in receta_formato.validar(r) if "componente" in x]
        self.assertEqual(con([{"componente": k, "x": 60, "y": 40} for k in receta_formato.COMPONENTES]), [])
        self.assertEqual(con([]), [])
        for malo in ("boton-30", {"x": 10}, [{"componente": "palanca", "x": 10, "y": 10}], [{"componente": "boton-30", "x": 10}],
                     [{"componente": "boton-30", "x": 10, "y": 10, "tamano": 28}], [{"componente": "boton-30", "x": 10, "y": 10, "contorno": []}],
                     [{"componente": "boton-30", "x": 10, "y": 10, "fresa": "recta-6"}], [{"componente": ["boton-30"], "x": 10, "y": 10}],
                     [{"componente": "boton-30", "x": "10", "y": 10}], ["boton-30"],
                     [{"componente": "boton-30", "x": 10, "y": 10}] * (receta_formato.MAX_COMPONENTES + 1)):
            self.assertTrue(con(malo), malo if not isinstance(malo, list) or len(malo) < 5 else "demasiados")
        # Las etapas dejan pasar el campo: en las formas y en los encajes.
        self.assertIn("componentes", receta_etapas.CAMPOS_FORMA)
        self.assertIn("componentes", receta_etapas.CAMPOS_ENCAJE)

    def test_los_adornos_son_los_mismos_en_el_formato_y_en_el_motor(self):
        """Con un motivo de más en el motor, la interfaz ofrece un adorno que al guardar se rechaza; con otro rango, lo mismo."""
        js = _motor("adornos.js")
        bloque = js.split("Ad.MOTIVOS = {", 1)[1].split("\n  };", 1)[0]
        motivos = {}
        for m in re.finditer(r"^    ([a-z]+): \{ n: (null|\[(\d+), (\d+), (\d+)\])", bloque, re.M):
            motivos[m.group(1)] = None if m.group(2) == "null" else (int(m.group(3)), int(m.group(4)))
            if m.group(2) != "null":
                self.assertTrue(int(m.group(3)) <= int(m.group(5)) <= int(m.group(4)), m.group(1))
        self.assertEqual(motivos, receta_formato.MOTIVOS)
        modos = re.search(r"Ad\.MODOS = \[([^\]]*)\]", js).group(1)
        self.assertEqual(tuple(re.findall(r'"([a-z]+)"', modos)), receta_formato.MODOS_ADORNO)
        for nombre, campo in (("TAMANO", "tamano"), ("GIRO", "giro"), ("PROFUNDIDAD", "profundidad")):
            a, b = re.search(r"Ad\." + nombre + r" = \[([-\d.]+), ([-\d.]+)\]", js).groups()
            self.assertEqual((float(a), float(b)), tuple(float(x) for x in receta_formato.ADORNO[campo]), nombre)

    def test_los_topes_de_varios_materiales(self):
        """Cuántos materiales lleva un proyecto, en el formato, en el presupuesto y en el pedido, y qué se pega con cola."""
        import presupuesto
        guion = """
          const path = require("path");
          for (const f of ["geometria", "fresas", "cuerpos", "armable", "lista", "presupuesto", "muestras"]) require(path.join(process.argv[1], "ui/motor", f + ".js"));
          process.stdout.write(JSON.stringify({ planchas: globalThis.TallaPresupuesto.MATERIALES,
            maderasLista: globalThis.TallaLista.MADERAS, maderasMuestras: globalThis.TallaMuestras.MADERAS }));
        """
        x = subprocess.run(["node", "-e", guion, RAIZ], capture_output=True, text=True, timeout=60)
        self.assertEqual(x.returncode, 0, x.stderr)
        js = json.loads(x.stdout)
        # Una línea de material por cada material del proyecto, más máquina, mano y otros: caben en el PDF.
        self.assertEqual(js["planchas"], receta_formato.MAX_MATERIALES + 1)
        self.assertLessEqual(js["planchas"] + 3, presupuesto.MAX_LINEAS)
        self.assertEqual(js["maderasLista"], js["maderasMuestras"])
        self.assertTrue(set(js["maderasLista"]) <= set(receta_formato.MATERIALES))
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            acciones = json.load(f)["acciones"]
        for accion in ("recetaPedir", "recetaPreguntas", "recetaCambiar"):
            self.assertEqual(acciones[accion]["datos"]["materiales"]["max"], receta.MAX_MATERIALES_TEXTO, accion)

    def test_los_tipos_las_uniones_y_los_materiales(self):
        self.assertEqual(self.js["tipos"], list(receta_formato.CATEGORIAS))
        self.assertEqual(self.js["uniones"], list(receta_formato.UNIONES))
        self.assertEqual(self.js["materiales"], list(receta_formato.MATERIALES))

    def test_los_estilos_tienen_las_mismas_propiedades(self):
        self.assertEqual(list(self.js["estilos"]), list(receta_formato.ESTILOS))
        for ident, e in receta_formato.ESTILOS.items():
            js = self.js["estilos"][ident]
            self.assertEqual((js["radio"], js["patas"], js["canto"], js["materiales"], js["junta"]),
                             (list(e["radio"]), e["patas"], e["canto"], list(e["materiales"]), e["junta"]), ident)
            # La forma y el peso que se le piden a la IA son los de la muestra que la persona vio al elegir el estilo.
            self.assertEqual(self.js["rasgos"][ident], {"forma": e["forma"], "peso": e["peso"]}, ident)
            self.assertIn(e["forma"], receta_formato.FORMAS_ESTILO)
            self.assertIn(e["peso"], receta_formato.PESOS_ESTILO)

    def test_las_patas_del_estilo_tocan_a_los_mismos_tipos(self):
        """La pantalla nombra las patas del estilo solo en un mueble, una caja o una repisa (ui/app.js, con M.familia), y el
        pedido a la IA también. Antes, de una lámpara de mesa mid-century el pedido decía «patas inclinadas y finas»."""
        apoyo = {"mueble": "patas", "caja": "apoyos", "pared": "apoyos"}
        self.assertEqual({t: apoyo.get(f) for t, f in self.js["familias"].items() if apoyo.get(f)}, receta_formato.APOYO_ESTILO)
        self.assertTrue(set(receta_formato.SE_PARA).isdisjoint(receta_formato.APOYO_ESTILO))
        with open(os.path.join(RAIZ, "ui", "app.js"), encoding="utf-8") as f:
            bloque = f.read().split("const ESTILOS_DICE = {", 1)[1].split("\n  };", 1)[0]
        dice = {k.strip('"'): v for k, v in re.findall(r'^    ("?[a-z-]+"?): "([^"]+)",', bloque, re.M)}
        self.assertEqual(dice, {k: e["dice"]["es"] for k, e in receta_formato.ESTILOS.items()})
        for k, e in receta_formato.ESTILOS.items():
            self.assertNotIn("pata", e["dice"]["es"].lower(), f"{k}: lo que dice el estilo va a cualquier objeto")

    def test_las_familias_y_la_ficha_de_cada_tipo(self):
        """La ficha de un tipo va al pedido de la IA (Python) y a la pantalla, y de ella sale el material que se sugiere
        (interfaz). Con dos tablas distintas, la pantalla sugeriría una cosa y la IA recibiría otra."""
        self.assertEqual(self.js["secciones"], {s: list(ts) for s, ts in receta_formato.SECCIONES.items()})
        self.assertEqual(list(self.js["perfiles"]), list(receta_formato.CATEGORIAS))
        self.assertEqual(list(receta_formato.TIPOS), list(receta_formato.CATEGORIAS))
        for tipo, p in receta_formato.TIPOS.items():
            js = self.js["perfiles"][tipo]
            self.assertEqual((js["medidas"], js["materiales"], js["grueso"], js["cuelga"], js["intemperie"]),
                             ({k: list(v) for k, v in p["medidas"].items()}, list(p["materiales"]), list(p["grueso"]),
                              p["cuelga"], p["intemperie"]), tipo)
            self.assertTrue(set(p["medidas"]) <= set(receta_formato.MEDIDAS_TIPO), tipo)
            self.assertTrue(set(p["materiales"]) <= set(receta_formato.MATERIALES), tipo)

    def test_la_base_de_baile_se_le_dice_a_la_ia_con_los_numeros_del_motor(self):
        """La ficha le dice a la IA con cuánto peso se calcula un panel y cuánta luz aguanta sin apoyo. Si el motor cambia
        la carga o lo que aguanta el material, la frase tiene que cambiar con él: si no, la IA diseña con una regla y la
        interfaz rechaza con otra."""
        s = receta_formato.SALTO
        self.assertEqual(self.js["cargas"]["base-de-baile"]["punto"], s["kg"] * 10)
        m = self.js["aguanta"][s["material"]]
        # La misma fórmula del motor, al revés: la luz a la que la tensión llega a lo que el material aguanta.
        luz = 2 * s["ancho"] * (m["rotura"] / m["seguridad"]) * s["grueso"] ** 2 / (3 * s["kg"] * 10)
        self.assertEqual(int(luz // 10) * 10, s["luz"], luz)
        dice = " ".join(receta_formato.tipo_en_palabras("base-de-baile"))
        for dato in (f"{s['kg']} kg", f"{s['grueso']} mm", f"{s['ancho']} mm", f"{s['luz']} mm"):
            self.assertIn(dato, dice)
        self.assertIn(s["material"], receta_formato.TIPOS["base-de-baile"]["materiales"])

    def test_cada_juego_dice_lo_que_se_compra_y_que_cabe_en_la_maquina(self):
        """Lo que la persona lee antes de elegir un juego (ui/app.js → NOTA_TIPO) y lo que recibe la IA dicen lo mismo:
        qué se compra hecho, que la parte eléctrica no es de Talla y que cada pieza cabe en la superficie de corte."""
        with open(os.path.join(RAIZ, "ui", "app.js"), encoding="utf-8") as f:
            notas = f.read().split("const NOTA_TIPO = {", 1)[1].split("\n  };", 1)[0]
        for tipo in receta_formato.SECCIONES["juegos"]:
            dice = " ".join(receta_formato.tipo_en_palabras(tipo))
            self.assertIn("superficie de corte", dice, tipo)
            self.assertNotIn("categoria", dice, tipo)
        for tipo in ("bartop", "control-arcade", "base-de-baile"):
            dice = " ".join(receta_formato.tipo_en_palabras(tipo))
            self.assertIn("se compran hechos", dice, tipo)
            self.assertIn("parte eléctrica", dice, tipo)
            nota = re.search(r'^    "?' + tipo + r'"?: "([^"]+)",$', notas, re.M)
            self.assertTrue(nota, f"{tipo}: no tiene nota antes de elegirlo")
            self.assertIn("se compran", nota.group(1), tipo)
            self.assertIn("no la parte eléctrica" if tipo != "base-de-baile" else "no diseña la parte eléctrica", nota.group(1), tipo)
        self.assertIn("«extras»", " ".join(receta_formato.tipo_en_palabras("taca-taca")))

    def test_la_tele_y_la_musica_se_le_dicen_a_la_ia_con_los_numeros_del_motor(self):
        """Con cuánto peso se calcula cada mueble de tele y música, y cuánta luz aguanta un estante de discos, se le dicen a la
        IA con los números de ui/motor/resiste.js. Si el motor cambia la carga, la IA tiene que saberlo: si no, diseña un
        estante de 800 mm que la interfaz después marca porque se hunde."""
        cargas = self.js["cargas"]
        self.assertEqual(sorted(receta_formato.CARGA_MUSICA), sorted(receta_formato.SECCIONES["tele-y-musica"]))
        for tipo, kg in receta_formato.CARGA_MUSICA.items():
            c = cargas[tipo]
            self.assertEqual(c.get("punto", c.get("metro")), kg * 10, tipo)
            dice = " ".join(receta_formato.tipo_en_palabras(tipo))
            self.assertIn(f"{kg} kg", dice, tipo)
            self.assertIn("superficie de corte", dice, tipo)
        self.assertIn("metro", cargas["mueble-vinilos"], "los discos van por metro de estante, como los libros")
        # La luz que aguanta un estante de discos: la flecha del motor al revés, con la carga del metro puesta al medio.
        d = receta_formato.DISCOS
        inercia = d["fondo"] * d["grueso"] ** 3 / 12
        por_mm = cargas["mueble-vinilos"]["metro"] / 1000
        dice = " ".join(receta_formato.tipo_en_palabras("mueble-vinilos"))
        for material, luz in d["luz"].items():
            m = self.js["aguanta"][material]
            limite = self.js["flecha"]["avisa"] * (1 if m.get("fluye") else 0.7)
            justo = (48 * m["E"] * inercia / (limite * por_mm)) ** (1 / 3)
            self.assertEqual(int(justo // 10) * 10, luz, (material, justo))
            self.assertIn(f"{luz} mm", dice)
        self.assertIn(f"{receta_formato.CARATULA} mm", dice)
        self.assertIn(f"{receta_formato.CUBO} mm", dice)
        # El ancho de la pantalla de una tele 16:9 es geometría. LG da 1441 mm para su OLED65C4, con el marco.
        self.assertEqual([receta_formato.ancho_tele(p) for p in (55, 65, 75)], [1218, 1439, 1660])
        tele = " ".join(receta_formato.tipo_en_palabras("mueble-tv"))
        for dato in ("1218 mm", "1439 mm", "1660 mm", "correa antivuelco", "No diseñes un soporte que cuelgue la tele"):
            self.assertIn(dato, tele)
        # Lo que la persona lee antes de elegir el tipo dice lo mismo, con los mismos números.
        with open(os.path.join(RAIZ, "ui", "app.js"), encoding="utf-8") as f:
            notas = f.read().split("const NOTA_TIPO = {", 1)[1].split("\n  };", 1)[0]
        nota = {t: re.search(r'^    "' + t + r'": "([^"]+)",$', notas, re.M) for t in receta_formato.SECCIONES["tele-y-musica"]}
        self.assertTrue(all(nota.values()), [t for t, n in nota.items() if not n])
        self.assertIn("correa antivuelco", nota["mueble-tv"].group(1))
        for dato in (f"{receta_formato.CARGA_MUSICA['mueble-vinilos']} kg", f"{receta_formato.CUBO} mm", f"{receta_formato.CARATULA} mm"):
            self.assertIn(dato, nota["mueble-vinilos"].group(1))
        self.assertEqual(receta_formato.SE_PARA["pedestal-parlante"].split(",")[0], receta_formato.SE_PARA["lampara-pie"].split(",")[0])

    def test_las_piezas_largas_dicen_los_numeros_del_motor(self):
        """La app parte en dos una pieza larga (ui/motor/empalmes.js) y el pedido le dice a la IA cuánto puede medir y qué
        franja dejar libre. Si los números se separan, la IA deja la franja que le dijeron y el motor no encuentra dónde
        partir la pieza."""
        em = self.js["empalmes"]
        self.assertEqual(em["tipos"], list(receta_formato.EMPALMAN))
        self.assertEqual(sorted(em["caras"]), sorted(receta_formato.EMPALMAN))
        self.assertEqual(em["max"], receta_formato.MAX_EMPALMES)
        self.assertEqual((em["tapa"], em["lejos"], em["grueso"]),
                         (receta_formato.EMPALME["tapa"], receta_formato.EMPALME["lejos"], list(receta_formato.EMPALME["grueso"])))
        self.assertEqual(receta_formato.FRANJA_EMPALME, 2 * em["tapa"] + 2 * em["lejos"])
        # Lo más que mide una pieza larga: la misma cuenta en el motor y en el pedido, con la superficie de fábrica.
        x, y = em["area"]
        self.assertEqual(list(receta.larga(x, y, receta.borde(receta.MARGEN))), em["larga"])
        # La franja libre de cada pieza larga: la que busca el motor es la que el pedido le dice a la IA.
        self.assertEqual(receta.borde(receta.MARGEN) * 2, x - em["cabe"][0])
        vistas = 0
        for a, b, js in em["franjas"]:
            py = receta_etapas.franja_larga(a, b, em["cabe"])
            self.assertEqual(py and {"eje": py[0], "d": py[1], "h": py[2], "f": py[3]}, js, (a, b))
            vistas += py is not None
        self.assertTrue(3 <= vistas < len(em["franjas"]), "la lista prueba piezas largas y piezas que no lo son")
        for tipo in receta_formato.EMPALMAN:
            self.assertIn(tipo, receta_formato.SECCIONES["juegos"])
            dice = " ".join(receta_formato.tipo_en_palabras(tipo))
            for dato in (f"{receta_formato.FRANJA_EMPALME} mm", "cubrejunta", "Dibújala entera",
                         f"de {em['grueso'][0]} a {em['grueso'][1]} mm"):
                self.assertIn(dato, dice, tipo)
            # El grueso que sugiere la ficha del tipo es uno en que la app sabe partir.
            g = receta_formato.TIPOS[tipo]["grueso"]
            self.assertTrue(em["grueso"][0] <= g[0] and g[1] <= em["grueso"][1], tipo)
        for leccion in ("no-se-parte", "empalme"):
            self.assertIn(leccion, self.js["lecciones"])
        self.assertIn(f"{receta_formato.FRANJA_EMPALME} mm", receta_formato.LECCIONES["no-se-parte"])
        self.assertIn("  empalmes: opcional, solo en " + " y ".join(receta_formato.EMPALMAN), receta_formato.contrato())
        self.assertIn("«empalmes»", receta_formato.LECCIONES["empalme"])
        # Un tablero a medida es más ancho que cualquier perfil, y un perfil no pasa de su rango de siempre.
        self.assertTrue(receta_formato.medidas_extra("tablero", [1170, 6]))
        self.assertFalse(receta_formato.medidas_extra("tablero", [1600, 6]))
        self.assertFalse(receta_formato.medidas_extra("liston", [400, 20]))
        self.assertFalse(receta_formato.medidas_extra("tablero", [1170]))

    def test_la_app_puede_recordar_cualquier_tipo(self):
        """El tipo del último proyecto guardado se recuerda en la config. Un tipo que no está en esa lista no se guarda,
        y la próxima vez la mesa parte de otro."""
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            self.assertEqual(json.load(f)["config"]["prefiere_tipo"], list(receta_formato.CATEGORIAS))

    def test_lo_que_no_corta_la_cnc(self):
        self.assertEqual(self.js["formas"], {f: list(ms) for f, ms in receta_formato.FORMAS_EXTRA.items()})
        self.assertEqual(self.js["materialesExtra"], {m: list(fs) for m, fs in receta_formato.MATERIALES_EXTRA.items()})
        self.assertEqual(self.js["cortes"], list(receta_formato.CORTES_EXTRA))
        self.assertNotIn("cnc", self.js["cortes"], "un extra no se corta en la máquina: una router de madera no corta fierro")

    def test_el_revisor_del_codigo_y_los_motores_miden_con_la_misma_vara(self):
        """bin/codigo_revisa.py repite a propósito el perfil de la máquina y de las fresas: es un programa aparte, que no le
        cree al que escribe el código. Pero si los números se separan, o frena programas buenos o deja pasar uno malo."""
        guion = """
          const path = require("path");
          for (const f of ["geometria", "cuerpos", "adornos", "fresas", "alcanza", "corte", "codigo"]) require(path.join(process.argv[1], "ui/motor", f + ".js"));
          const F = globalThis.TallaFresas, C = globalThis.TallaCorte, K = globalThis.TallaCodigo, Ad = globalThis.TallaAdornos;
          process.stdout.write(JSON.stringify({ maquina: F.MAQUINA, largo: F.LARGO_UTIL, sobre: C.SOBRE, seguro: C.Z_SEGURO, cerca: C.Z_CERCA,
            baja: C.BAJA_MAX, espera: C.ESPERA, version: K.VERSION, grabado: Ad.PROFUNDIDAD[1] }));
        """
        r = subprocess.run(["node", "-e", guion, RAIZ], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        js, py = json.loads(r.stdout), codigo_revisa
        self.assertEqual((js["maquina"]["avanceMax"], js["maquina"]["pasadaMax"], tuple(js["maquina"]["rpm"]), js["maquina"]["diametroMax"]),
                         (py.MAQUINA["avance_max"], py.MAQUINA["pasada_max"], py.MAQUINA["rpm"], py.MAQUINA["diametro_max"]))
        self.assertEqual({float(k): v for k, v in js["largo"].items()}, {float(k): v for k, v in py.LARGO_UTIL.items()})
        self.assertEqual((js["seguro"], js["cerca"], js["baja"], js["version"]), (py.Z_SEGURO, py.Z_CERCA, py.BAJADA_MAX, py.VERSION))
        self.assertEqual(js["sobre"], py.SOBRE)
        self.assertLessEqual(py.SOBRE, py.SOBRE_MAX, "lo que el motor baja de más tiene que caber en lo que el revisor acepta")
        self.assertTrue(py.ESPERA_MIN <= js["espera"] <= py.ESPERA_MAX, "la espera que escribe el motor cabe en lo que el revisor acepta")
        self.assertEqual(js["grabado"], py.HONDO_V, "lo más que baja un grabado")

    def test_los_controles_son_los_mismos_en_todos_lados(self):
        """Para qué controles escribe Talla, y cómo lee cada uno la preparación, la espera y el fin: el que escribe
        (ui/motor/codigo.js), el que revisa (bin/codigo_revisa.py), el que guarda (bin/codigo.py) y lo que se puede anotar
        en Ajustes (app.json). Con una lista distinta en un lado, la persona elige un control cuyo código no se guarda, o
        se guarda un archivo escrito para otro."""
        guion = """
          const path = require("path");
          for (const f of ["geometria", "cuerpos", "adornos", "fresas", "alcanza", "corte", "codigo"]) require(path.join(process.argv[1], "ui/motor", f + ".js"));
          const C = globalThis.TallaCorte, K = globalThis.TallaCodigo;
          const de = {};
          for (const [id, c] of Object.entries(K.CONTROLES)) de[id] = { nombre: c.nombre, marca: c.marca, extension: c.extension, inicio: c.inicio,
            espera: c.espera(C.ESPERA), fin: c.fin, nuevo: c.nuevo, archivo: K.nombre("caja", { hoja: 0, n: 0, fresa: "espiral-arriba-6" }, id) };
          process.stdout.write(JSON.stringify({ controles: de, deFabrica: K.CONTROL, tolerancia: K.TOLERANCIA, activos: K.ACTIVOS, espera: C.ESPERA,
            sinControl: K.nombre("caja", { hoja: 0, n: 0, fresa: "espiral-arriba-6" }) }));
        """
        r = subprocess.run(["node", "-e", guion, RAIZ], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        import codigo
        js, py = json.loads(r.stdout), codigo_revisa
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            app = json.load(f)
        # La misma lista, en el mismo orden, en los cuatro lados. La primera es la de fábrica.
        self.assertEqual(list(js["controles"]), list(py.CONTROLES))
        self.assertEqual(list(js["controles"]), app["config"]["control"])
        self.assertEqual(list(js["controles"]), list(codigo.NOMBRE_DE))
        self.assertEqual(set(js["controles"]), set(codigo.NOMBRES) | set(codigo.PROPIO))
        self.assertEqual(len(set(codigo.NOMBRES)), len(js["controles"]))
        self.assertEqual((js["deFabrica"], py.CONTROL, app["config"]["control"][0]), ("mach3",) * 3)
        self.assertEqual(js["tolerancia"], py.TOLERANCIA)
        self.assertEqual((tuple(js["activos"]["conComa"]), tuple(js["activos"]["solos"])), (py.ACTIVOS_CON_COMA, py.ACTIVOS_SOLOS))
        self.assertEqual(js["sinControl"], js["controles"]["mach3"]["archivo"])
        marcas = set()
        for ident, c in js["controles"].items():
            p = py.CONTROLES[ident]
            self.assertEqual((c["marca"], c["extension"], tuple(c["inicio"]), "M%d" % p["fin"]), (p["marca"], p["extension"], p["inicio"], c["fin"]), ident)
            self.assertTrue(p["espera"].fullmatch(c["espera"]), f"{ident}: el revisor no lee la espera que escribe el motor ({c['espera']})")
            self.assertEqual(c["nombre"], codigo.NOMBRE_DE[ident], ident)
            self.assertEqual(c["nuevo"], ident in codigo.NUEVOS, f"{ident}: «sin probar en máquina» dice lo mismo en la pantalla y en el LEEME")
            self.assertTrue(re.fullmatch(r"[A-Z0-9]{1,12}", c["marca"]), ident)
            self.assertTrue(re.fullmatch(r"\.[a-z]{2,4}", c["extension"]), ident)
            self.assertTrue(codigo.NOMBRES[ident].fullmatch(c["archivo"]) and c["archivo"].endswith(c["extension"]), c["archivo"])
            self.assertIn(c["extension"], codigo.EXTENSIONES)
            self.assertEqual(set(codigo.PROPIO[ident]), {"es", "en"}, ident)
            for idioma in ("es", "en"):
                for linea in codigo.PROPIO[ident][idioma]:
                    self.assertTrue(linea.isascii() and len(linea) <= 108, linea)
                # El LEEME dice cómo va escrita la espera y el fin: tiene que ser lo que el motor escribe de verdad.
                junto = " ".join(codigo.PROPIO[ident][idioma])
                self.assertRegex(junto, re.escape(c["espera"]) + r"(?![0-9.])", f"{ident}, {idioma}: el LEEME no nombra la espera como va en el archivo")
                self.assertRegex(junto, r"M5 \([a-z ]+\) (y|and) " + c["fin"] + r"\b", f"{ident}, {idioma}: el LEEME no nombra el fin del programa")
                self.assertIn(f"{js['espera']} seg" if idioma == "es" else f"{js['espera']} sec", junto)
            marcas.add(c["marca"])
        self.assertEqual(len(marcas), len(js["controles"]), "cada control tiene su marca: por ella el revisor sabe para cuál es un archivo")
        # La espera de un control no la lee otro que la escribe distinto: «G4 P5» en Mach4 no pasa, ni «G4 P5.0» en Mach3.
        self.assertFalse(py.CONTROLES["mach4"]["espera"].fullmatch(js["controles"]["mach3"]["espera"]))
        self.assertFalse(py.CONTROLES["mach3"]["espera"].fullmatch(js["controles"]["mach4"]["espera"]))
        # Mach3 es el único que no va marcado como nuevo: es el control de la máquina con que se hizo Talla.
        self.assertEqual(codigo.NUEVOS, tuple(i for i in js["controles"] if i != "mach3"))
        # Dos controles nunca escriben lo mismo: si no, un archivo con el rótulo cambiado pasaría por el de otro.
        huellas = {i: (tuple(c["inicio"]), c["espera"], c["fin"]) for i, c in js["controles"].items()}
        self.assertEqual(len(set(huellas.values())), len(huellas), huellas)

    def test_cada_frase_del_revisor_del_codigo_esta_traducida(self):
        """Lo que dice el revisor se ve en la pestaña «Corte», con el nombre del archivo delante. Una frase sin su
        traducción sale en castellano con la app en inglés."""
        with open(os.path.join(RAIZ, "bin", "codigo_revisa.py"), encoding="utf-8") as f:
            frases = re.findall(r'\bmal\("([^"]+)"', f.read())
        with open(os.path.join(RAIZ, "bin", "codigo.py"), encoding="utf-8") as f:
            frases += re.findall(r'\{"frase": "([^"]+)", "valores"', f.read())
        self.assertGreater(len(frases), 40)
        with open(os.path.join(RAIZ, "ui", "idiomas", "en.json"), encoding="utf-8") as f:
            textos = json.load(f)["textos"]
        for frase in frases:
            self.assertIn("{archivo}, " + frase, textos, "falta en ui/idiomas/en.json")
        # Las del revisor de los DXF y SVG llevan delante el nombre de los dos archivos del paño.
        with open(os.path.join(RAIZ, "bin", "vectores_revisa.py"), encoding="utf-8") as f:
            vec = f.read()
        de_vectores = re.findall(r'\b(?:mal|_Malo)\("([^"]+)"', vec) + re.findall(r'\{"frase": "([^"]+)", "valores"', vec)
        self.assertGreater(len(de_vectores), 30)
        for frase in de_vectores:
            self.assertTrue("{archivo}, " + frase in textos or frase in textos, "falta en ui/idiomas/en.json: " + frase)
        sobran = [c for c in textos if c.startswith("{archivo}, ") and c[len("{archivo}, "):] not in frases + de_vectores]
        self.assertEqual(sobran, [], "una traducción de una frase que el revisor ya no dice")

    def test_las_capas_de_los_dxf_son_las_mismas_en_los_dos_lados(self):
        """Los nombres de las capas, sus colores y cómo se llaman los archivos: el que escribe (ui/motor/vectores.js) y el
        que revisa (bin/vectores_revisa.py) los tienen escritos cada uno a propósito. Y lo que el revisor exige de lugar
        (que quepa la fresa más ancha entre pieza y pieza, y entre la pieza y la franja libre) lo deja siempre el acomodo
        (ui/motor/alcanza.js): si no, Talla acomodaría piezas que después no deja guardar."""
        guion = """
          const path = require("path");
          for (const f of ["geometria", "cuerpos", "adornos", "fresas", "alcanza", "corte", "vectores"]) require(path.join(process.argv[1], "ui/motor", f + ".js"));
          const V = globalThis.TallaVectores, A = globalThis.TallaAlcanza, F = globalThis.TallaFresas;
          process.stdout.write(JSON.stringify({ capas: V.CAPAS, colores: V.COLORES, nombre: V.nombre("banco-de-ana", 2, "dxf"),
            ranura: V.capa("ranura", "es", 6.5, 3.175), separa: A.SEPARA, rodea: A.RODEA, diametroMax: F.MAQUINA.diametroMax }));
        """
        r = subprocess.run(["node", "-e", guion, RAIZ], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        js = json.loads(r.stdout)
        import vectores
        import vectores_revisa
        self.assertEqual(js["capas"], vectores_revisa.CAPAS)
        self.assertEqual({k: tuple(v) for k, v in js["colores"].items()}, vectores_revisa.COLORES)
        self.assertEqual(set(js["capas"]["es"]), set(vectores_revisa.FORMA))
        self.assertEqual(set(js["capas"]), set(vectores.QUE_ES))
        self.assertTrue(all(set(v) == set(vectores_revisa.FORMA) for v in vectores.QUE_ES.values()))
        self.assertEqual(js["nombre"], "banco-de-ana-p3.dxf")
        self.assertTrue(vectores.NOMBRE.fullmatch(js["nombre"]))
        self.assertEqual(vectores_revisa.capa_de(js["ranura"]), ("es", "ranura", 6.5, 3.18))
        self.assertTrue(all(len(t.replace("{p}", "999_99").replace("{a}", "999_99")) <= 31 for v in js["capas"].values() for t in v.values()),
                        "un nombre de capa del R12 tiene a lo más 31 letras")
        self.assertEqual(js["diametroMax"], vectores_revisa.DIAMETRO_MAX)
        self.assertGreaterEqual(js["separa"], vectores_revisa.DIAMETRO_MAX)
        self.assertGreaterEqual(js["rodea"], vectores_revisa.DIAMETRO_MAX)
        # Lo que la interfaz manda cabe en lo que el puente deja pasar, y eso es lo que Python lee.
        with open(os.path.join(RAIZ, "acciones.json"), encoding="utf-8") as f:
            accion = json.load(f)["acciones"]["vectoresGuardar"]
        self.assertEqual(accion["datos"]["archivos"]["max"], vectores.MAXIMO)
        self.assertEqual(accion["script"], "vectores.py")

    def test_lo_que_se_le_dice_a_la_ia_de_los_huecos(self):
        """Cuánto borde pide un hueco y cuándo un hueco sin operación cuenta como caja: lo que lee la IA y lo que revisa
        ui/motor/armable.js. Con números distintos, la IA diseña con una regla y la app la rechaza con otra."""
        self.assertEqual((self.js["borde"], self.js["comoCaja"]), (receta_formato.BORDE_HUECO, receta_formato.COMO_CAJA))
        contrato = receta_formato.contrato()
        self.assertIn("SIN operación propia", contrato)
        self.assertIn("lado «fuera»", contrato)

    def test_la_separacion_y_la_sierra_que_se_le_dicen_a_la_ia(self):
        """Lo que se le dice a la IA y lo que después revisa ui/motor/alcanza.js tienen que ser los mismos milímetros."""
        import receta
        self.assertEqual((self.js["separa"], self.js["sierra"]), (receta.SEPARA, receta.SIERRA))

    def test_la_franja_libre_es_la_misma_en_los_tres_lados(self):
        """La franja libre de cada orilla (las prensas) la usan el acomodo (ui/motor/alcanza.js), el pedido a la IA
        (bin/receta.py) y el revisor del código G (bin/codigo_revisa.py). Con números distintos, la IA diseña una pieza que
        no cabe, o el revisor frena un programa que el motor dio por bueno."""
        import receta
        js = self.js
        self.assertEqual((js["margen"], js["margenMax"], js["rodea"]), (receta.MARGEN, receta.MARGEN_MAX, receta.RODEA))
        self.assertEqual((js["margen"], js["margenMax"]), (codigo_revisa.MARGEN, codigo_revisa.MARGEN_MAX))
        self.assertEqual(js["margenAhora"], js["margen"], "sin anotar nada, la máquina parte con la franja de siempre")
        for m, borde in js["bordes"]:
            self.assertEqual(receta.borde(m), borde, m)
        self.assertEqual(receta.borde(receta.MARGEN), receta.SEPARA, "con la franja de siempre el acomodo no cambia")
        self.assertGreaterEqual(receta.RODEA, codigo_revisa.MAQUINA["diametro_max"], "el borde deja pasar la fresa más ancha")


    def test_las_etapas_son_las_mismas_en_la_interfaz_y_en_el_pedido(self):
        """La interfaz decide a qué etapa vuelve un problema (ui/motor/etapas.js) y el pedido de cada etapa lleva solo sus
        lecciones (bin/receta_etapas.py). Con listas distintas, la interfaz devuelve un problema a una etapa cuyo pedido no le
        dice a la IA cómo arreglarlo."""
        import receta_etapas
        guion = """
          const path = require("path");
          for (const f of ["lecciones", "etapas"]) require(path.join(process.argv[1], "ui/motor", f + ".js"));
          const Et = globalThis.TallaEtapas;
          process.stdout.write(JSON.stringify({ ids: Et.IDS, de: Et.LECCIONES_DE, repite: Et.REPITE, vuelve: Et.VUELVE }));
        """
        r = subprocess.run(["node", "-e", guion, RAIZ], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        js = json.loads(r.stdout)
        self.assertEqual(js["ids"], list(receta_etapas.ETAPAS))
        self.assertEqual({k: sorted(v) for k, v in js["de"].items()}, {k: sorted(v) for k, v in receta_etapas.LECCIONES_DE.items()})
        for etapa, ls in receta_etapas.LECCIONES_DE.items():
            for l in ls:
                self.assertIn(l, receta_formato.LECCIONES, etapa)
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            datos = json.load(f)["acciones"]["recetaPedir"]["datos"]
        self.assertEqual(datos["etapa"]["patron"], "(" + "|".join(receta_etapas.ETAPAS) + ")?")
        self.assertGreaterEqual(datos["etapa"]["max"], max(len(e) for e in receta_etapas.ETAPAS))
        self.assertGreaterEqual(datos["idea"]["max"], receta_etapas.MAX_IDEA)

    def test_los_casos_de_los_encajes_son_los_mismos_en_la_interfaz_y_en_el_pedido(self):
        """Cuando a Talla le falta una decisión para dibujar los encajes, la interfaz arma los casos (ui/motor/encajes.js) y
        el pedido se los dice a la IA (bin/receta_etapas.py). Con listas distintas, la interfaz ofrece una manera que el
        pedido rechaza, o el pedido le dice a la IA un número que no es el que Talla dibuja."""
        import receta_etapas
        guion = """
          const path = require("path");
          for (const f of ["geometria", "cuerpos", "adornos", "armable", "fresas", "lecciones", "arregla", "etapas", "encajes"])
            require(path.join(process.argv[1], "ui/motor", f + ".js"));
          const En = globalThis.TallaEncajes;
          process.stdout.write(JSON.stringify({ casos: En.CASOS, ninguna: En.NINGUNA, max: En.CASOS_MAX, opciones: En.OPCIONES_MAX,
            campos: En.OPCION_CAMPOS, espiga: En.ESPIGA, punta: En.PUNTA, corta: En.ESPIGA_CORTA, puntaCorta: En.PUNTA_CORTA }));
        """
        r = subprocess.run(["node", "-e", guion, RAIZ], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        js = json.loads(r.stdout)
        self.assertEqual({k: list(v) for k, v in receta_etapas.CASOS.items()}, js["casos"])
        self.assertEqual((receta_etapas.NINGUNA, receta_etapas.CASOS_MAX, receta_etapas.OPCIONES_MAX),
                         (js["ninguna"], js["max"], js["opciones"]))
        self.assertEqual(set(receta_etapas.OPCION_CAMPOS), {c for cs in receta_etapas.CASOS.values() for c in cs},
                         "cada manera dice qué campos trae")
        self.assertEqual({"id", "clase", *(c for cs in receta_etapas.OPCION_CAMPOS.values() for c in cs)}, set(js["campos"]))
        self.assertEqual((list(receta_etapas.ESPIGA), receta_etapas.PUNTA, receta_etapas.ESPIGA_CORTA, receta_etapas.PUNTA_CORTA),
                         (js["espiga"], js["punta"], js["corta"], js["puntaCorta"]), "los números de las espigas que dice el pedido")
        self.assertNotIn(receta_etapas.NINGUNA, [chr(65 + i) for i in range(receta_etapas.OPCIONES_MAX)])
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            datos = json.load(f)["acciones"]["recetaPedir"]["datos"]
        self.assertEqual(datos["casos"], {"tipo": "texto", "max": receta_etapas.MAX_CASOS})
        # El pedido más largo que la interfaz puede armar cabe en ese tope: todos los casos, con todas sus maneras, los ids
        # más largos del formato y los números con un decimal.
        largo = "p" * 60
        muesca = {"clase": "muesca", "entra": largo, "hacia": "-y", "desde": "adentro", "ancho": 1234.5, "hondo": 1234.5,
                  "largo": 1234.5, "punta": 1234.5, "cuantas": 200}
        tope = [{"n": i + 1, "tipo": "cruce", "piezas": [largo, largo[:-1] + "q"],
                 "opciones": [{"id": chr(65 + k), **muesca} for k in range(receta_etapas.OPCIONES_MAX)]}
                for i in range(receta_etapas.CASOS_MAX)]
        self.assertLessEqual(len(json.dumps(tope, separators=(",", ":"))), receta_etapas.MAX_CASOS)

    def test_las_lecciones_son_las_mismas_en_la_interfaz_y_en_el_pedido(self):
        """ui/motor/lecciones.js anota qué regla falló y bin/receta_formato.py se la recuerda a la IA con su texto. Con ids
        distintos, la app anota una lección que el pedido bota en silencio y la IA vuelve a fallar en lo mismo."""
        js = self.js
        self.assertEqual(js["lecciones"], list(receta_formato.LECCIONES))
        self.assertEqual((js["leccionesCuantas"], js["leccionesTope"]), (receta_formato.LECCIONES_CUANTAS, receta_formato.LECCIONES_TOPE))
        # Lo más largo que la interfaz puede anotar pasa el patrón de la config y el de la acción, y Python lo lee entero.
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            app = json.load(f)
        for regla in (app["config"]["aprendido"], app["acciones"]["recetaPedir"]["datos"]["aprendido"]):
            self.assertLessEqual(len(js["leccionesAlTope"]), regla["max"])
            self.assertTrue(re.fullmatch(regla["patron"], js["leccionesAlTope"]), regla["patron"])
            self.assertTrue(re.fullmatch(regla["patron"], ""), "sin nada anotado también vale")
        self.assertEqual(receta_formato.aprendido(js["leccionesAlTope"]), {i: receta_formato.LECCIONES_TOPE for i in receta_formato.LECCIONES})
        # El nombre de cada lección se ve en Ajustes: tiene que estar traducido.
        with open(os.path.join(RAIZ, "ui", "idiomas", "en.json"), encoding="utf-8") as f:
            textos = json.load(f)["textos"]
        for dice in js["leccionesDicen"]:
            self.assertIn(dice, textos, "falta en ui/idiomas/en.json")

    def test_el_aprendizaje_de_la_comunidad_dice_lo_mismo_en_todos_lados(self):
        """Los topes de un aporte y de lo que se baja están en cuatro lados: bin/aprendizaje_formato.py (que también vive en
        el repo del catálogo), ui/motor/lecciones.js, escritorio/src/comunidad.rs y los patrones de app.json. Con uno distinto,
        la app ofrece compartir un texto que su propio host rechaza, o muestra en Ajustes otras reglas que las que van al pedido."""
        f, c = aprendizaje_formato, self.js["comunidad"]
        self.assertEqual((c["pares"], c["deTodos"], c["minimo"], c["reglas"], c["tipos"], c["veces"]),
                         (f.MAX_PARES, f.CUANTAS, f.MINIMO, f.MAX_REGLAS, f.MAX_TIPOS, f.MAX_VECES))
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as fh:
            app = json.load(fh)
        with open(os.path.join(RAIZ, "escritorio", "src", "comunidad.rs"), encoding="utf-8") as fh:
            rs = fh.read()

        def de_rust(nombre):
            return re.search(r"pub const " + nombre + r": (?:&str|usize) = \"?([^\";]+)\"?;", rs).group(1)
        self.assertEqual(de_rust("TIPO"), "aprendizaje")
        self.assertIn(de_rust("TIPO"), app["catalogo"]["tipos"])
        self.assertEqual(app["catalogo"]["tipos"][de_rust("TIPO")]["validador"], "aprendizaje_formato")
        self.assertEqual(de_rust("ID"), f.ID)
        self.assertEqual(de_rust("REPO"), app["catalogo"]["repo"])
        self.assertEqual((int(de_rust("MAX_PARES")), int(de_rust("MAX_TEXTO"))), (f.MAX_PARES, f.MAX_TEXTO))
        import receta
        self.assertEqual(receta.COMUNIDAD, de_rust("TIPO"))
        self.assertEqual(app["config"]["comunidad"], "bool")
        # Lo más largo que la interfaz puede escribir (todos los pares que caben, con los nombres más largos y al tope) pasa
        # los patrones de la config y el de la acción, cabe en el texto de un aporte y Python lo lee entero.
        largo = c["masLargo"]
        self.assertEqual(len(largo.split(",")), f.MAX_PARES)
        self.assertLessEqual(len(largo), f.MAX_TEXTO)
        self.assertEqual(len(f.leer_aporte(largo)), f.MAX_PARES)
        reglas = [app["config"]["aprendido_tipos"], app["config"]["compartido"], app["acciones"]["comunidadCompartir"]["datos"]["cuentas"]]
        for regla in reglas:
            self.assertEqual(regla["max"], f.MAX_TEXTO)
            self.assertTrue(re.fullmatch(regla["patron"], largo), regla["patron"])
            self.assertTrue(re.fullmatch(regla["patron"], "banco.no-aguanta:1"))
            for malo in ("banco.no-aguanta:1," * (f.MAX_PARES + 1), "Banco.no-aguanta:1", "banco.no aguanta:1", "hola",
                         "banco.no-aguanta:1;rm", "banco.no-aguanta:12345", "https://example.com"):
                self.assertFalse(re.fullmatch(regla["patron"], malo.rstrip(",")), malo[:30])
        self.assertTrue(re.fullmatch(reglas[0]["patron"], ""), "sin nada anotado también vale")
        self.assertTrue(re.fullmatch(reglas[1]["patron"], ""))
        self.assertFalse(re.fullmatch(reglas[2]["patron"], ""), "un aporte vacío no se comparte")
        self.assertTrue(app["acciones"]["comunidadCompartir"]["rust"])
        # Lo que Ajustes muestra como «lo que más falla» es lo mismo que va al pedido: la misma cuenta en los dos lados.
        azar = random.Random(7)
        nombres, tipos = list(receta_formato.LECCIONES), list(receta_formato.CATEGORIAS)[:6]
        casos = []
        for _ in range(60):
            datos = f.vacio()
            for _ in range(azar.randint(0, 14)):
                datos = f.sumar(datos, {(azar.choice(tipos), azar.choice(nombres + ["otra-regla"])): azar.randint(1, 3)})
            casos.append({"datos": datos, "tipo": azar.choice(tipos + ["", "no-existe"]), "ya": azar.sample(nombres, azar.randint(0, 3))})
        guion = """
          const path = require("path");
          require(path.join(process.argv[1], "ui/motor/lecciones.js"));
          const L = globalThis.TallaLecciones, casos = JSON.parse(require("fs").readFileSync(0, "utf8"));
          process.stdout.write(JSON.stringify(casos.map((c) => L.masFallan(c.datos, c.tipo, c.ya).map((x) => x.id))));
        """
        r = subprocess.run(["node", "-e", guion, RAIZ], input=json.dumps(casos), capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        con_algo = 0
        for caso, del_motor in zip(casos, json.loads(r.stdout)):
            esperado = f.mas_fallan(caso["datos"], caso["tipo"], receta_formato.LECCIONES, ya=caso["ya"])
            self.assertEqual(del_motor, esperado, caso)
            con_algo += bool(esperado)
        self.assertGreater(con_algo, 20, "los casos al azar tienen que probar algo")

    def test_los_numeros_que_las_lecciones_le_dicen_a_la_ia_son_los_de_los_motores(self):
        """Una regla que revisa un motor se le dice a la IA con los mismos números: la holgura de un encaje, el contorno más
        corto que se puede sujetar, cuándo algo se da vuelta y qué tipos cuelgan (a esos no se les pregunta)."""
        import receta
        js = self.js
        self.assertEqual(js["encajan"], list(receta.ENCAJAN))
        self.assertEqual(js["holguraEncaje"], receta_formato.HOLGURA_ENCAJE)
        self.assertEqual((js["puenteLargo"], js["fresaMax"]), (receta_formato.PUENTE_LARGO, receta_formato.FRESA_MAX))
        self.assertEqual(js["vuelco"], receta_formato.VUELCO)
        self.assertEqual(js["cuelgan"], list(receta_formato.CUELGAN))
        self.assertEqual(js["cuelgan"], [t for t, p in self.js["perfiles"].items() if p["cuelga"]], "lo que cuelga, según la ficha de cada tipo")
        for tipo in js["seFijan"]:
            self.assertIn(tipo, receta_formato.CATEGORIAS)
            self.assertNotIn(tipo, js["cuelgan"])
        contrato = receta_formato.contrato()
        self.assertIn(f"no mide de alto más de {receta_formato.VUELCO} veces", contrato)
        # La regla del vuelco es una sola: el contrato, la lección y la etapa de la idea la dicen igual, con el número del
        # motor. Dice qué es «lo que toca el suelo»: sin eso llegó una lámpara de mesa parada en una tabla de canto.
        junto = " ".join(contrato.split())
        self.assertIn(receta_formato.REGLA_VUELCO, junto)
        self.assertEqual(receta_formato.LECCIONES["se-vuelca"], receta_formato.REGLA_VUELCO)
        self.assertIn(f"no pasa de {receta_formato.VUELCO} veces lo que le falta para salir del apoyo", receta_formato.REGLA_VUELCO)
        self.assertIn("una tabla parada de canto se apoya solo en su grueso", receta_formato.REGLA_VUELCO)
        for tipo in ("lampara", "lampara-pie", "trofeo"):
            self.assertIn("acostada", receta_formato.SE_PARA[tipo], tipo)
            self.assertIn("tabla de canto", receta_formato.SE_PARA[tipo], tipo)
        # Nada queda en el aire: la misma medida de «se tocan» en el motor y en el pedido, y la regla dicha una sola vez.
        self.assertEqual(js["toca"], receta_formato.TOCA)
        self.assertEqual(js["cerca"], receta_formato.CERCA)
        self.assertIn(f"a no más de {receta_formato.CERCA} mm de la pieza que lo lleva", receta_formato.REGLA_AIRE)
        self.assertEqual(js["sueltas"], [*receta_formato.CUELGAN, *js["seFijan"], "tablero-de-juego"])
        self.assertIn(receta_formato.REGLA_AIRE, junto)
        self.assertEqual(receta_formato.LECCIONES["en-el-aire"], receta_formato.REGLA_AIRE)
        self.assertIn("a más de " + str(receta_formato.TOCA).replace(".", ",") + " mm no se tocan", receta_formato.REGLA_AIRE)
        self.assertIn(", ".join(receta_formato.CUELGAN), junto)
        self.assertIn(f"menos de {receta_formato.CONTORNO_MINIMO} mm de contorno", receta_formato.LECCIONES["puentes"])

    def test_con_cuantas_fresas_se_corta_es_una_eleccion_de_dos(self):
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            self.assertEqual(json.load(f)["config"]["fresas"], ["una", "varias"])

    def test_el_presupuesto_tiene_los_mismos_topes_en_la_interfaz_y_en_python(self):
        """ui/motor/presupuesto.js saca la cuenta y bin/presupuesto.py la revisa. Con topes distintos, la interfaz deja anotar
        algo que después no se guarda, y la persona se entera al final."""
        guion = """
          const path = require("path");
          require(path.join(process.argv[1], "ui/motor/presupuesto.js"));
          const P = globalThis.TallaPresupuesto;
          const montos = [0, 1, 999, 1000, 12500, 1234567, 999999999];
          process.stdout.write(JSON.stringify({ tope: P.TOPE, dias: P.DIAS, largos: P.LARGOS, moneda: P.MONEDA, montos,
            es: montos.map((m) => P.plata(m, "$", "es")), en: montos.map((m) => P.plata(m, "US$", "en")) }));
        """
        r = subprocess.run(["node", "-e", guion, RAIZ], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        import presupuesto
        js = json.loads(r.stdout)
        self.assertEqual((js["tope"], js["dias"], js["largos"]), (presupuesto.TOPE, presupuesto.DIAS, presupuesto.LARGOS))
        self.assertEqual(js["es"], [presupuesto._plata(m, "$", False) for m in js["montos"]], "la plata se escribe igual en la pantalla y en el PDF")
        self.assertEqual(js["en"], [presupuesto._plata(m, "US$", True) for m in js["montos"]])
        self.assertEqual(presupuesto._leer({"datos": json.dumps({"nombre": "x", "lineas": [{"texto": "x", "monto": 1}], "total": 1})})[0]["moneda"], js["moneda"])
        # Lo que la interfaz manda cabe en lo que el puente deja pasar, y eso en lo que Python lee.
        with open(os.path.join(RAIZ, "acciones.json"), encoding="utf-8") as f:
            puente = json.load(f)["acciones"]["presupuestoGuardar"]["datos"]["datos"]["max"]
        with open(os.path.join(RAIZ, "ui", "app.js"), encoding="utf-8") as f:
            interfaz = int(re.search(r"const COBRO_MAX = (\d+);", f.read()).group(1))
        self.assertEqual(puente, presupuesto.MAXIMO)
        self.assertLess(interfaz, puente)
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            self.assertGreaterEqual(json.load(f)["config"]["presupuesto"]["max"], 2000, "las tarifas guardadas caben en la config")

    def test_la_carpeta_que_se_abre_es_la_misma_donde_se_guarda(self):
        """escritorio/src/taller.rs abre con un clic lo que escribieron bin/codigo.py y bin/presupuesto.py. Repite los
        nombres a propósito (no lee Python): si se separan, el botón abre una carpeta vacía o no encuentra el PDF."""
        import codigo
        import nucleo
        import presupuesto
        with open(os.path.join(RAIZ, "escritorio", "src", "taller.rs"), encoding="utf-8") as f:
            rust = f.read()
        lista = lambda nombre: re.findall(r'"([^"]+)"', re.search(r"pub const %s: \[&str; \d+\] = \[([^\]]*)\];" % nombre, rust).group(1))  # noqa: E731
        self.assertEqual(re.search(r'pub const CARPETA: &str = "([^"]+)";', rust).group(1), nucleo.app()["nombre"])
        self.assertEqual(sorted(lista("PRESUPUESTOS")), sorted(presupuesto.ARCHIVO.values()))
        with open(os.path.join(RAIZ, "bin", "codigo.py"), encoding="utf-8") as f:
            py = f.read()
        for guia in lista("GUIAS"):
            self.assertIn('"%s"' % guia, py, "la guía que se marca al abrir la carpeta es la que escribe codigo.py")
        self.assertEqual(len(lista("GUIAS")), 2)
        # El id del proyecto pasa por la misma lista blanca en los tres lados.
        with open(os.path.join(RAIZ, "acciones.json"), encoding="utf-8") as f:
            acciones = json.load(f)["acciones"]
        for accion in ("carpetaAbrir", "presupuestoGuardar", "hojasGuardar"):
            self.assertEqual(acciones[accion]["datos"]["id"]["patron"], codigo.ID.pattern, accion)
        # «proyecto» es el PDF del proyecto (bin/hojas.py): su nombre lo revisa pruebas/test_hojas.py.
        self.assertEqual(acciones["carpetaAbrir"]["datos"]["que"]["valores"], ["carpeta", "proyecto", "presupuesto", "paquete", "modelo", "vectores"])
        # La guía del modelo 3D: la que escribe bin/modelo.py es la que Rust deja marcada.
        import modelo
        self.assertEqual(sorted(lista("GUIAS_3D")), sorted(modelo.LEEME.values()))
        self.assertEqual(acciones["modeloGuardar"]["datos"]["id"]["patron"], codigo.ID.pattern)
        self.assertIn('Some("modelo") => "modelo"', rust)
        # Y la de los DXF y SVG: la que escribe bin/vectores.py.
        import vectores
        self.assertEqual(sorted(lista("GUIAS_VECTORES")), sorted(vectores.LEEME.values()))
        self.assertIn('Some("vectores") => "vectores"', rust)
        self.assertTrue(vectores.NOMBRE.pattern.startswith("(" + codigo.ID.pattern + ")"), "el nombre de un archivo parte con el id del proyecto")
        self.assertTrue(acciones["carpetaAbrir"]["rust"])
        self.assertIn("TALLA_CARPETA", rust)
        self.assertEqual(codigo.carpeta_de("banco"), os.path.join(os.path.expanduser("~"), nucleo.app()["nombre"], "banco"))

    def test_publicar_y_la_galeria_dicen_lo_mismo_en_todos_lados(self):
        """Los topes de la foto, los patrones del id y de la cuenta, cuántas fotos se piden de una vez y cómo se llama el
        paquete están en la interfaz (ui/app.js), en Python (bin/), en Rust (escritorio/src/) y en app.json. Con uno distinto,
        la interfaz arma una foto que Python rechaza, o el botón «Muéstrame el archivo» no encuentra el paquete."""
        import codigo
        import comunidad
        import receta
        with open(os.path.join(RAIZ, "ui", "app.js"), encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            app = json.load(f)
        with open(os.path.join(RAIZ, "escritorio", "src", "comunidad.rs"), encoding="utf-8") as f:
            rs = f.read()
        with open(os.path.join(RAIZ, "escritorio", "src", "taller.rs"), encoding="utf-8") as f:
            taller = f.read()

        def tope(nombre):
            lado, peso = re.search(r"const %s = \{ lado: (\d+), peso: (\d+) \* 1024 \};" % nombre, js).groups()
            return {"lado": int(lado), "peso": int(peso) * 1024}

        def numero(nombre):
            return int(re.search(r"const %s = (\d+);" % nombre, js).group(1))

        def patron(nombre):
            return re.search(r"const %s = /\^(.+)\$/;" % nombre, js).group(1)

        def de_rust(nombre, texto=rs):
            return re.search(r"pub const " + nombre + r": (?:&str|usize) = \"?([^\";]+)\"?;", texto).group(1)

        # La foto: la interfaz la achica hasta los mismos topes con que Python la revisa.
        self.assertEqual((tope("FOTO_GRANDE"), tope("FOTO_CHICA")), (foto_formato.FOTO, foto_formato.MINIATURA))
        self.assertEqual(numero("FOTO_LADO_MIN"), foto_formato.LADO_MINIMO)
        self.assertEqual(patron("ID_OBRA"), foto_formato.ID)
        self.assertEqual(patron("AUTOR"), proyecto_formato.AUTOR)
        # Cuántas fotos de una vez: la interfaz pide, Rust recorta y Python entrega con el mismo tope.
        self.assertEqual((numero("FOTOS_POR_VEZ"), int(de_rust("MAX_FOTOS"))), (comunidad.MAX_IDS, comunidad.MAX_IDS))
        # Lo que la interfaz manda al publicar cabe en lo que el puente deja pasar, y Python no acepta más que eso.
        datos = app["acciones"]["proyectoPublicar"]["datos"]
        self.assertEqual(datos["id"]["patron"], receta.ID.pattern)
        self.assertEqual(datos["id"]["patron"], codigo.ID.pattern)
        for campo, limite in (("foto", foto_formato.FOTO), ("miniatura", foto_formato.MINIATURA)):
            self.assertEqual(datos[campo]["patron"], patron("BASE64"))
            en_base64 = 4 * ((limite["peso"] + 2) // 3)
            self.assertGreaterEqual(datos[campo]["max"], en_base64, "lo más que arma la interfaz pasa el puente")
            self.assertLessEqual(datos[campo]["max"], 3 * en_base64, "y el puente no deja pasar mucho más que eso")
            with self.assertRaises(foto_formato.FotoMala, msg="Python corta antes que el puente"):
                foto_formato.de_texto("A" * datos[campo]["max"], limite["peso"])
            self.assertTrue(re.fullmatch(datos[campo]["patron"], foto_formato.a_texto(la_foto())))
            for malo in ("", "data:image/jpeg;base64,AAAA", "AA AA", "AAAA\n", "<svg>", "AAA==="):
                self.assertFalse(re.fullmatch(datos[campo]["patron"], malo), malo)
        self.assertEqual(app["acciones"]["proyectoPublicar"]["script"], "publicar.py")
        # El paquete: como lo escribe Python lo busca Rust, y el botón que lo muestra está en la lista de la acción.
        self.assertEqual(de_rust("PAQUETE", taller), paquete.SUFIJO)
        self.assertIn("paquete", app["acciones"]["carpetaAbrir"]["datos"]["que"]["valores"])
        self.assertIn('Some("paquete") => "paquete"', taller)
        self.assertEqual(paquete.MAX_PAQUETE, paquete.MAX_RECETA + foto_formato.FOTO["peso"] + foto_formato.MINIATURA["peso"] + 16 * 1024)
        # Los tipos del catálogo: los que nombra Rust existen en app.json, con su validador, y lo que se baja cabe.
        tipos = app["catalogo"]["tipos"]
        self.assertEqual((de_rust("PROYECTOS"), de_rust("FOTOS")), ("proyectos", "fotos"))
        self.assertEqual((tipos["proyectos"]["validador"], tipos["fotos"]["validador"]), ("proyecto_formato", "foto_formato"))
        self.assertEqual(tipos["proyectos"]["local"], receta.BAJADOS, "donde la pieza deja un proyecto es donde la app lo busca")
        self.assertEqual(tipos["fotos"].get("local", "fotos"), comunidad.TIPO)
        self.assertNotIn(receta.BAJADOS, ("recetas", "papelera", "catalogo"), "lo bajado no cae en la carpeta de la persona")
        self.assertGreaterEqual(tipos["proyectos"]["max_bytes"], paquete.MAX_RECETA)
        self.assertGreaterEqual(tipos["fotos"]["max_bytes"], 4 * ((foto_formato.MINIATURA["peso"] + 2) // 3) + 200)
        self.assertIs(tipos["fotos"]["categoria"], False)
        # El formulario para publicar es del mismo repo del catálogo, y abrirlo no lleva ningún dato.
        self.assertEqual(de_rust("REPO"), app["catalogo"]["repo"])
        self.assertRegex(de_rust("FORMULARIO_PROYECTO"), r"^[a-z]+\.yml$")
        self.assertIn('"https://github.com/{REPO}/issues/new?template={FORMULARIO_PROYECTO}"', rs)
        self.assertTrue(app["acciones"]["comunidadPublicar"]["rust"])
        self.assertEqual(app["acciones"]["comunidadPublicar"]["datos"], {})
        # Lo que la interfaz pide a la galería lo atiende el host a mano (no está en app.json): cada acción con su respuesta.
        with open(os.path.join(RAIZ, "escritorio", "src", "main.rs"), encoding="utf-8") as f:
            principal = f.read()
        for accion, respuesta in (("comunidadProyectos", "comunidadProyectosTraidos"), ("comunidadFotos", "comunidadFotosTraidas"),
                                  ("comunidadBajar", "comunidadBajado")):
            self.assertIn('host.registrar("%s"' % accion, principal)
            self.assertIn('"%s"' % respuesta, principal)
            self.assertIn('host.enviar("%s"' % accion, js)
            self.assertIn("%s(r) {" % respuesta, js)


    def test_el_modelo_3d_dice_lo_mismo_en_los_dos_lados(self):
        """ui/motor/modelo.js arma el modelo y bin/modelo_revisa.py lo revisa sin conocerlo. Los topes se repiten a propósito:
        si se separan, la pantalla ofrece una escala que el revisor bota, o deja pasar un modelo que no se puede guardar."""
        import modelo
        import nucleo
        guion = """
          const path = require("path");
          for (const f of ["geometria", "cuerpos", "adornos", "modelo"]) require(path.join(process.argv[1], "ui/motor", f + ".js"));
          const M = globalThis.TallaModelo;
          process.stdout.write(JSON.stringify({ escalas: M.ESCALAS, modos: M.MODOS, camas: M.MAX_CAMAS, cuerpos: M.MAX_CUERPOS,
            triangulos: M.MAX_TRIANGULOS, lado: M.MAX_LADO, decimales: M.DECIMALES, texto: M.MAX_TEXTO, cama: M.CAMA,
            camaMin: M.CAMA_MIN, camaMax: M.CAMA_MAX, camaTexto: M.camaTexto(M.CAMA), masLarga: M.camaTexto([M.CAMA_MAX, M.CAMA_MAX, M.CAMA_MAX]),
            masCorta: M.camaTexto([M.CAMA_MIN, M.CAMA_MIN, M.CAMA_MIN]) }));
        """
        r = subprocess.run(["node", "-e", guion, RAIZ], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        js = json.loads(r.stdout)
        self.assertEqual(js["escalas"], list(modelo_revisa.ESCALAS))
        self.assertEqual(js["modos"], list(modelo_revisa.MODOS))
        self.assertEqual((js["camas"], js["cuerpos"], js["triangulos"], js["lado"], js["decimales"]),
                         (modelo_revisa.MAX_CAMAS, modelo_revisa.MAX_CUERPOS, modelo_revisa.MAX_TRIANGULOS, modelo_revisa.MAX_LADO, modelo_revisa.DECIMALES))
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            app = json.load(f)
        accion = app["acciones"]["modeloGuardar"]
        self.assertEqual((accion["script"], accion["args"], accion["entrada"], accion["responde"]), ("modelo.py", ["guardar"], "archivo", "modeloGuardado"))
        self.assertEqual(js["texto"], modelo.MAXIMO)
        self.assertEqual(accion["datos"]["modelo"]["max"], modelo.MAXIMO)
        self.assertLess(modelo.MAXIMO, nucleo.MAXIMO_ENTRADA, "el modelo más grande que se manda cabe en la entrada de un script")
        # Cada escala cabe en el nombre del archivo, y el nombre que se escribe es el que después se reconoce como exportación anterior.
        for que in modelo_revisa.MODOS:
            for n in modelo_revisa.ESCALAS:
                for camas in (1, modelo_revisa.MAX_CAMAS):
                    for nombre in modelo.nombres("banco-de-ana", que, n, camas):
                        for como in ("stl", "3mf"):
                            m = re.fullmatch("banco-de-ana" + modelo.ARCHIVO, f"{nombre}.{como}")
                            self.assertTrue(m and m.group(1) == que and int(m.group(2)) == n, nombre)
                        self.assertTrue(modelo_revisa.NOMBRE.fullmatch(nombre))
        # La impresora que se guarda en la config: lo que escribe el motor pasa el patrón de app.json, y nada más largo.
        impresora = app["config"]["impresora"]
        for texto in (js["camaTexto"], js["masLarga"], js["masCorta"], ""):
            self.assertTrue(re.fullmatch(impresora["patron"], texto), texto)
            self.assertLessEqual(len(texto), impresora["max"])
        self.assertEqual(js["camaTexto"], "x".join(str(n) for n in js["cama"]))
        for no in ("220x220", "220x220x250x1", "9x220x250", "a", "220 x 220 x 250"):
            self.assertFalse(re.fullmatch(impresora["patron"], no), no)
        # El aviso de la pantalla dice los mismos topes que usa el motor.
        with open(os.path.join(RAIZ, "ui", "app.js"), encoding="utf-8") as f:
            self.assertIn(f"cada lado de la impresora va entre {js['camaMin']} y {js['camaMax']} mm.", f.read())

    def test_la_regla_de_los_repuestos_es_la_misma_en_la_pantalla_en_el_pedido_y_en_la_revision(self):
        with open(os.path.join(RAIZ, "ui", "app.js"), encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(RAIZ, "ui", "idiomas", "en.json"), encoding="utf-8") as f:
            en = json.load(f)["textos"]
        # 1. La pantalla: la misma frase del pedido, antes de elegir el tipo, y con su traducción.
        self.assertIn(f'const REGLA_REPUESTO = {json.dumps(receta_formato.REGLA_REPUESTO, ensure_ascii=False)};', js)
        self.assertIn('${sec === "repuestos" ? reglaRepuesto() : ""}', js, "se lee en el paso del tipo, con la familia a la vista")
        self.assertIn("T(REGLA_REPUESTO)", js.split("function reglaRepuesto()")[1].split("\n  }\n")[0])
        self.assertIn(receta_formato.REGLA_REPUESTO, en)
        self.assertIn("Una pieza de forma libre en 3D no sale de una tabla.", js.split("function reglaRepuesto()")[1].split("\n  }\n")[0])
        # 2. La revisión de quien junta un proyecto en el catálogo, y la guía de seguridad.
        for doc in ("CONTRIBUTING.md", "SECURITY.md"):
            with open(os.path.join(RAIZ, doc), encoding="utf-8") as f:
                texto = f.read()
            for palabra in receta_formato.NO_REPUESTO:
                self.assertIn(palabra, texto, f"{doc} nombra «{palabra}»")
        # 3. Un repuesto dice que no es una pieza original donde se vea: su ficha, la galería y antes de publicarlo.
        self.assertGreaterEqual(js.count("${NO_ORIGINAL}"), 3)
        m = re.search(r'const NO_ORIGINAL = "([^"]+)";', js)
        self.assertIn("no es una pieza original", m.group(1))
        self.assertIn("bajo la responsabilidad de quien lo corta", m.group(1))
        self.assertIn(m.group(1), en)

    def test_los_topes_de_un_repuesto_son_los_mismos_en_la_pantalla_en_el_formato_y_en_el_host(self):
        with open(os.path.join(RAIZ, "ui", "app.js"), encoding="utf-8") as f:
            js = f.read()

        def objeto(nombre):
            m = re.search(r"const %s = \{([^}]*)\};" % nombre, js)
            self.assertIsNotNone(m, f"ui/app.js tiene {nombre}")
            return {k: float(v) for k, v in re.findall(r"(\w+): ([0-9.]+)", m.group(1))}
        self.assertEqual(objeto("PARA"), {k: float(v) for k, v in receta_formato.PARA.items()})
        self.assertEqual(objeto("AJUSTE"), {k: float(v) for k, v in receta_formato.AJUSTES.items()})
        m = re.search(r"const HOLGURA = \[([0-9.]+), ([0-9.]+)\];", js)
        self.assertEqual((float(m.group(1)), float(m.group(2))), tuple(float(v) for v in receta_formato.HOLGURA))
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            acciones = json.load(f)["acciones"]
        for accion in ("recetaPedir", "recetaPreguntas"):
            d = acciones[accion]["datos"]
            self.assertEqual(d["ajuste"]["patron"], "(%s)?" % "|".join(receta_formato.AJUSTES), accion)
            # Lo más largo que la pantalla puede mandar de «para» cabe en el tope del host.
            lleno = json.dumps({k: "ñ" * tope for k, tope in receta_formato.PARA.items()}, ensure_ascii=False)
            self.assertLessEqual(len(lleno), d["para"]["max"], accion)
            for vale in ("", "0", "0.2", "0.35", "3"):
                self.assertTrue(re.fullmatch(d["holgura"]["patron"], vale), (accion, vale))
            for no in ("10", "-1", "0.123", "1,5", "x"):
                self.assertFalse(re.fullmatch(d["holgura"]["patron"], no), (accion, no))
        self.assertIn("repuesto", receta_formato.CATEGORIAS)
        self.assertEqual(receta_formato.SECCIONES["repuestos"], ("repuesto",))

    def test_las_familias_de_fresa_son_las_mismas_en_el_formato_y_en_el_motor(self):
        """Con una lista suelta, «laser-100» pasaba el formato y llegaba una receta nombrando una fresa que no existe."""
        bloque = _motor("fresas.js").split("F.FAMILIAS = {", 1)[1].split("\n  };", 1)[0]
        familias = re.findall(r'^    "([a-z-]+)": \{$', bloque, re.M)
        self.assertTrue(familias, "no encontré las familias de fresa en fresas.js")
        self.assertEqual(sorted(familias), sorted(receta_formato.FAMILIAS_FRESA))


class Ingles(unittest.TestCase):
    """ui/idiomas/en.json: lo que no se ve corriendo la interfaz."""

    def setUp(self):
        with open(os.path.join(RAIZ, "ui", "idiomas", "en.json"), encoding="utf-8") as f:
            self.textos = json.load(f)["textos"]

    def test_ninguna_frase_es_solo_marcadores(self):
        """Una clave como «{forma} {material}» no tiene nada fijo, y la pieza «i18n» la usa de patrón: calza con cualquier texto
        de dos palabras y lo «traduce» a sí mismo. Con una sola de esas, medio centenar de textos quedó en español con la app en
        inglés y la prueba de interfaz no vio ninguno."""
        for clave in self.textos:
            if "{" in clave:
                fijo = re.sub(r"\{\w+\}", "", clave)
                self.assertTrue(re.search(r"[^\W\d_]", fijo), f"«{clave}» no tiene ninguna palabra fija: calza con cualquier texto")

    def test_cada_traduccion_tiene_los_marcadores_de_su_frase(self):
        for clave, valor in self.textos.items():
            self.assertEqual(sorted(re.findall(r"\{\w+\}", clave)), sorted(re.findall(r"\{\w+\}", valor)), clave)


class Icono(unittest.TestCase):
    """El ícono de la app y de la página sale de docs/favicon.svg (app.json → «icono»)."""

    def setUp(self):
        self.ruta = os.path.join(RAIZ, "docs", "favicon.svg")
        with open(self.ruta, encoding="utf-8") as f:
            self.svg = f.read()

    def test_es_xml_bien_formado(self):
        # Un navegador dibuja un SVG suelto solo si es XML válido. Con dos guiones seguidos en un comentario, la página y la
        # imagen para compartir quedaban con el ícono roto, y dentro de un HTML se veía bien: por eso se revisa aquí.
        import xml.dom.minidom
        xml.dom.minidom.parse(self.ruta)

    def test_lleva_los_colores_de_la_app(self):
        # Fósforo sobre negro: el fondo oscuro y el acento oscuro de ui/app.css. Si la app cambia de color, el ícono cambia con ella.
        with open(os.path.join(RAIZ, "ui", "app.css"), encoding="utf-8") as f:
            css = f.read()
        for token in ("--fondo-oscuro", "--acento-oscuro"):
            color = re.search(re.escape(token) + r":\s*(#[0-9a-fA-F]{6})", css).group(1).lower()
            self.assertIn(color, self.svg.lower(), f"el ícono no usa {token} ({color})")

    def test_app_json_apunta_a_ese_archivo(self):
        with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
            self.assertEqual(json.load(f).get("icono"), "docs/favicon.svg")


if __name__ == "__main__":
    unittest.main()
