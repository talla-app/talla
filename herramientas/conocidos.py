#!/usr/bin/env python3
"""Lo que el repo del catálogo tiene que saber de Talla (talla-app/talla-catalogo → herramientas/conocidos.json).

  python3 herramientas/conocidos.py                              lo muestra
  python3 herramientas/conocidos.py <salida.json>                escribe el archivo
  python3 herramientas/conocidos.py --copiar <catálogo>/herramientas    escribe el archivo y deja las copias al día

Todo sale de la app, nada se escribe a mano:

- `reglas` y `tipos`: los nombres que Talla conoce. El catálogo suma un aporte de aprendizaje solo si nombra una regla y un
  tipo de objeto de esta lista: así nadie llena el archivo de la comunidad con nombres inventados.
- `copias`: la huella de cada archivo de `bin/` que el catálogo lleva copiado (`COPIAS`). Sus pruebas fallan si una copia no
  es la misma: lo que el catálogo deja entrar es lo que la app acepta al bajar. `formato_sha256` es la de
  `aprendizaje_formato.py`, con el nombre que tenía antes.
- `copias_motor`: lo mismo para los archivos de `ui/motor/` que el catálogo lleva en `herramientas/motor/` (`MOTOR`). Con
  ellos dibuja el plano de cada pieza de un proyecto publicado: el plano de la página es el mismo que muestra la app.
- `catalogo`, `proyectos` y `fotos`: cómo es cada tipo del catálogo en `app.json` (topes en bytes y demás). Con eso el
  catálogo arma sus índices, para que la app acepte lo que baja. En el índice de `proyectos` va un resumen de cada uno
  (`proyecto_formato.RESUMEN`), no la receta entera, y en el de `fotos` solo el id: la foto se baja cuando se mira.
- `ejemplos`: los proyectos que vienen con Talla. Un proyecto publicado no puede llamarse igual que uno de ellos.

Cuando Talla agrega una regla (LECCIONES) o un tipo (TIPOS), o cambia un formato, este archivo se vuelve a escribir y va al
catálogo en un pull request, junto con las copias nuevas.
"""
import hashlib
import json
import os
import shutil
import sys

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(RAIZ, "bin"))
import proyecto_formato  # noqa: E402
import receta_formato  # noqa: E402

TIPO = "aprendizaje"
#: Los archivos de bin/ que el catálogo lleva copiados en su carpeta herramientas/.
COPIAS = ("aprendizaje_formato.py", "catalogo.py", "foto_formato.py", "paquete.py", "proyecto_formato.py", "receta_formato.py")
#: Los archivos de ui/motor/ que el catálogo lleva copiados en herramientas/motor/: con ellos dibuja los planos.
MOTOR = ("adornos.js", "geometria.js", "plano.js")
DEL_MOTOR = os.path.join("ui", "motor")


def _huella(nombre, carpeta="bin"):
    with open(os.path.join(RAIZ, carpeta, nombre), "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def conocidos():
    with open(os.path.join(RAIZ, "app.json"), encoding="utf-8") as f:
        tipos = json.load(f)["catalogo"]["tipos"]
    ejemplos = sorted(x[:-5] for x in os.listdir(os.path.join(RAIZ, "recetas")) if x.endswith(".json"))
    return {"reglas": list(receta_formato.LECCIONES), "tipos": list(receta_formato.TIPOS),
            "formato_sha256": _huella("aprendizaje_formato.py"), "catalogo": tipos[TIPO],
            "copias": {n: _huella(n) for n in COPIAS},
            "copias_motor": {n: _huella(n, DEL_MOTOR) for n in MOTOR},
            "proyectos": {**tipos["proyectos"], "campos": list(proyecto_formato.RESUMEN)},
            "fotos": {**tipos["fotos"], "campos": ["formato", "id"]},
            "ejemplos": ejemplos}


def copiar(carpeta):
    """Deja en `carpeta` (herramientas/ del catálogo) las copias de bin/, las de ui/motor/ (en motor/) y conocidos.json."""
    for n in COPIAS:
        shutil.copyfile(os.path.join(RAIZ, "bin", n), os.path.join(carpeta, n))
    os.makedirs(os.path.join(carpeta, "motor"), exist_ok=True)
    for n in MOTOR:
        shutil.copyfile(os.path.join(RAIZ, DEL_MOTOR, n), os.path.join(carpeta, "motor", n))
    with open(os.path.join(carpeta, "conocidos.json"), "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(conocidos(), ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--copiar" and os.path.isdir(sys.argv[2]):
        copiar(sys.argv[2])
        sys.exit(0)
    if len(sys.argv) > 2 or (len(sys.argv) == 2 and sys.argv[1].startswith("--")):
        raise SystemExit(__doc__)
    texto = json.dumps(conocidos(), ensure_ascii=False, indent=1) + "\n"
    if len(sys.argv) > 1:
        with open(sys.argv[1], "w", encoding="utf-8", newline="\n") as f:
            f.write(texto)
    else:
        sys.stdout.write(texto)
