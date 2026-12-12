#!/usr/bin/env python3
"""Lo que ya se bajó de la comunidad y está en el disco: las fotos de los proyectos.

No sale a internet: bajar es de la pieza «catalogo» (escritorio/src/pieza/catalogo.rs), que revisa la huella de cada archivo.
Aquí solo se lee lo guardado, y se valida de nuevo antes de entregarlo a la interfaz.

    python3 bin/comunidad.py fotos <entrada.json> <salida.json>
    entrada: {"ids": ["silla-de-ana", …]}      salida: {"ok": true, "fotos": {"silla-de-ana": "<jpeg en base64>"}}
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nucleo  # noqa: E402
import foto_formato  # noqa: E402

#: El tipo del catálogo donde viven las fotos (app.json → catalogo.tipos) y cuántas se piden de una vez, a lo más.
TIPO = "fotos"
MAX_IDS = 12


def fotos(d):
    """Las fotos guardadas de esos proyectos. La que no está, o no pasa el formato, no viene: no es un error."""
    ids = d.get("ids") if isinstance(d.get("ids"), list) else []
    carpeta = os.path.join(nucleo.carpeta_datos(), TIPO)
    r = {}
    for ident in ids[:MAX_IDS]:
        if not isinstance(ident, str) or not re.fullmatch(foto_formato.ID, ident) or len(ident) > 60:
            continue
        ruta = nucleo.ruta_en(carpeta, ident + ".json") if os.path.isdir(carpeta) else None
        if not ruta or not os.path.isfile(ruta) or os.path.islink(ruta):
            continue
        obj = nucleo.leer_json(ruta, None, maximo=2 * foto_formato.MINIATURA["peso"])
        if isinstance(obj, dict) and obj.get("id") == ident and isinstance(obj.get("jpeg"), str) and not foto_formato.validar(obj):
            r[ident] = obj["jpeg"]
    return {"ok": True, "fotos": r}


if __name__ == "__main__":
    nucleo.script({"fotos": fotos}, __doc__)
