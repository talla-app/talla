#!/usr/bin/env python3
"""IA falsa para las pruebas: se copia como `claude` en un PATH temporal. Nunca se llama a una IA de verdad.

Lee el pedido por la entrada estándar, deja en `IA_FALSA_REGISTRO` (un JSONL) lo que recibió y con qué argumentos, y responde
según `IA_FALSA_MODO`:

  (vacío)   la receta de ejemplo que venía en el pedido, con otro id y otro nombre: una receta válida.
  cambio    la receta de «LA RECETA DE AHORA» con el alto cambiado: lo que hace una IA al corregir un diseño.
  cerca     la misma receta válida, dentro de ``` y con una frase antes y otra después.
  mala      la primera vez una receta inválida (grueso 0 y sin piezas); la segunda, una válida.
  siempre-mala  una receta inválida todas las veces.
  basura    texto sin ninguna receta.
  falla     se cae con código 1.

Las pruebas revisan el registro para afirmar que corre sin herramientas ni MCP y que el pedido de la persona nunca va como
argumento de un proceso."""
import json
import os
import sys

if sys.argv[1:] == ["--help"]:
    print("Usage: claude [options]\n  --strict-mcp-config\n  --disallowedTools <tools...>\n  --output-format <format>"
          "  text, json or stream-json\n  --safe-mode   Start with all customizations disabled")
    sys.exit(0)
if sys.argv[1:] == ["--version"]:
    print("2.0.0 (Claude Code)")
    sys.exit(0)

pedido = sys.stdin.read()
registro = os.environ.get("IA_FALSA_REGISTRO")
if registro:
    with open(registro, "a", encoding="utf-8") as f:
        f.write(json.dumps({
            "args": sys.argv[1:],
            "prompt": pedido,
            "cwd": os.getcwd(),
            "entorno_app": sorted(k for k in os.environ if k.upper().startswith("TALLA")),
            "sin_memoria": sorted(k for k in os.environ if k.startswith("CLAUDE_CODE_DISABLE_")),
        }, ensure_ascii=False) + "\n")

modo = os.environ.get("IA_FALSA_MODO", "")
vueltas = os.environ.get("IA_FALSA_VUELTAS")  # archivo para contar cuántas veces se la llamó en una misma pedida
n = 0
if vueltas:
    n = (int(open(vueltas, encoding="utf-8").read() or 0) if os.path.isfile(vueltas) else 0) + 1
    with open(vueltas, "w", encoding="utf-8") as f:
        f.write(str(n))

if modo == "falla":
    print("se cayó", file=sys.stderr)
    sys.exit(1)
if modo == "basura":
    print("No sé diseñar eso. ¿Me cuentas más?")
    sys.exit(0)

MALA = {"formato": 1, "id": "rota", "material": {"tipo": "mdf", "grueso": 0, "plancha": [10, 10]}, "piezas": [], "ensamble": []}
if modo == "siempre-mala" or (modo == "mala" and n <= 1):
    print(json.dumps(MALA, ensure_ascii=False))
    sys.exit(0)


def despues_de(marca):
    """El JSON que viene en la línea siguiente a `marca` dentro del pedido. Así la IA falsa no repite el formato: usa el que le
    mandaron, y si el formato cambia, la prueba sigue valiendo."""
    if marca not in pedido:
        return None
    for linea in pedido.split(marca, 1)[1].split("\n"):
        linea = linea.strip()
        if linea.startswith("{"):
            try:
                return json.loads(linea)
            except ValueError:
                return None
    return None


base = despues_de("LA RECETA DE AHORA:")
ejemplo = despues_de("Un ejemplo de receta válida")

if modo == "cambio":
    r = base or ejemplo
    if not r:
        print("no venía ninguna receta")
        sys.exit(0)
    r = dict(r)
    if isinstance(r.get("parametros"), dict) and "alto" in r["parametros"]:
        r["parametros"] = {**r["parametros"], "alto": max(60, int(r["parametros"]["alto"]) - 100)}
    r["nombre"] = {"es": "Lo que pediste", "en": "What you asked for"}
    print(json.dumps(r, ensure_ascii=False))
    sys.exit(0)

if not ejemplo:
    print("no venía ningún ejemplo")
    sys.exit(0)
r = {**ejemplo, "id": "lo-que-pediste", "nombre": {"es": "Lo que pediste", "en": "What you asked for"}}
texto = json.dumps(r, ensure_ascii=False)
if modo == "cerca":
    texto = "Claro, aquí va la receta:\n```json\n" + texto + "\n```\nLas espigas quedan de 15 mm."
print(texto)
