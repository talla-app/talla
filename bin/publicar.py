#!/usr/bin/env python3
"""La acción `proyectoPublicar`: deja listo el paquete de un proyecto para publicarlo en el catálogo de la comunidad.

No publica nada y no sale a internet. Toma un proyecto DE LA PERSONA, ya guardado, y la foto que ella eligió (la interfaz ya
la achicó y la volvió a dibujar), y deja `~/Talla/<proyecto>/<proyecto>-talla.zip`. Después la interfaz abre el formulario de
GitHub en el navegador y muestra el archivo: lo arrastra y lo envía la persona, con su cuenta.

Lo que va en el paquete es lo que arma bin/paquete.py: la receta (sin «autor»), la foto y la miniatura, las dos limpias
(sin EXIF ni GPS). Nada más del computador: ni lo que la persona le escribió a su IA, ni sus precios, ni su config.

    python3 bin/publicar.py publicar <entrada.json> <salida.json>
    entrada: {"id": "<proyecto>", "foto": "<jpeg en base64>", "miniatura": "<jpeg en base64>"}
"""
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nucleo  # noqa: E402
import codigo  # noqa: E402
import foto_formato  # noqa: E402
import paquete  # noqa: E402
import receta  # noqa: E402


def _escribir(ruta, crudo):
    """El .zip, sin dejar nunca un archivo a medias: temporal en la misma carpeta y reemplazo."""
    fd, tmp = tempfile.mkstemp(prefix=".talla-", dir=os.path.dirname(ruta))
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(crudo)
        if os.name != "nt":
            os.chmod(tmp, nucleo.DOCUMENTO)
        os.replace(tmp, ruta)
    except OSError:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def publicar(d):
    ident = d.get("id") if isinstance(d.get("id"), str) else ""
    if not receta.ID.fullmatch(ident):
        return {"ok": False, "error": "Ese nombre de proyecto no es válido."}
    # Solo un proyecto de la persona, de su carpeta: un ejemplo de Talla o uno que bajó de la comunidad no es suyo.
    mias = os.path.join(nucleo.carpeta_datos(), "recetas")
    r, problemas = receta._leer(mias, ident + ".json") if os.path.isdir(mias) else (None, ["no existe"])
    if r is None:
        return {"ok": False, "error": "Solo puedes publicar un proyecto tuyo, ya guardado."}
    # Una réplica se publica con su marca «replica»: con ella, la galería y el catálogo dicen «Basado en…»
    # (proyecto_formato.BASADO_EN). La marca la puso Talla y va en el paquete tal como está.
    try:
        grande = foto_formato.de_texto(d.get("foto"), foto_formato.FOTO["peso"])
        chica = foto_formato.de_texto(d.get("miniatura"), foto_formato.MINIATURA["peso"])
        crudo = paquete.armar(r, grande, chica)
        paquete.leer(crudo)                              # lo que se va a enviar se lee igual que lo va a leer el catálogo
    except foto_formato.FotoMala as e:
        return {"ok": False, "error": "Esa foto no sirve.", "detalle": f"la foto {e}"}
    except paquete.PaqueteMalo as e:
        return {"ok": False, "error": "No pude armar el paquete.", "detalle": str(e)}
    carpeta = nucleo.carpeta_privada(codigo.carpeta_de(ident))
    nombre = ident + paquete.SUFIJO
    _escribir(os.path.join(carpeta, nombre), crudo)
    return {"ok": True, "id": ident, "archivo": nombre, "pesa": len(crudo)}


if __name__ == "__main__":
    nucleo.script({"publicar": publicar}, __doc__)
