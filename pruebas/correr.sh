#!/usr/bin/env bash
# Las pruebas de Talla. GitHub las corre todas en cada cambio (.github/workflows/revisar.yml).
#   bash pruebas/correr.sh           todas: antes de un commit
#   bash pruebas/correr.sh rapido    sin Python ni navegador: mientras trabajas (menos de un minuto)
# Una sola, la del área que tocas:
#   node pruebas/corte.mjs                                              un motor
#   python3 -m unittest discover -s pruebas -p 'test_codigo.py'         un tema de Python
#   node pruebas/interfaz.mjs corte precio                              una o varias secciones del navegador
# Una prueba nueva es un archivo nuevo (pruebas/<motor>.mjs, pruebas/test_<tema>.py o pruebas/interfaz/<sección>.mjs):
# aquí no hay ninguna lista que mantener. Las pruebas no comparten nada entre ellas, y por eso corren de a varias a la vez.
# Sin dependencias: Python con la biblioteca estándar y Node (y Rust para la app nativa, si lo tienes). La interfaz en un
# navegador de verdad necesita Playwright (PLAYWRIGHT=/ruta/a/node_modules/playwright); sin él se avisa y se sigue.
set -euo pipefail
cd "$(dirname "$0")/.."
MODO="${1:-todo}"
case "$MODO" in todo|rapido) ;; *) echo "No conozco «$MODO». Usa: bash pruebas/correr.sh [rapido]" >&2; exit 2 ;; esac

# Corre varios archivos de pruebas al mismo tiempo. $1 dice cómo: «node» o «python». De cada uno muestra su última línea;
# del que falla, todo lo que dijo. Termina mal si alguno falló, después de que terminen todos.
a_la_vez() {
  local como="$1" tmp f n i malas=0
  local -a pids=() nombres=()
  shift
  tmp="$(mktemp -d)"
  for f in "$@"; do
    n="$(basename "$f")"
    if [ "$como" = python ]; then
      python3 -W ignore -m unittest discover -q -s pruebas -p "$n" > "$tmp/$n.txt" 2>&1 &
    else
      node "$f" > "$tmp/$n.txt" 2>&1 &
    fi
    pids+=("$!"); nombres+=("$n")
  done
  for i in "${!pids[@]}"; do
    n="${nombres[$i]}"
    if wait "${pids[$i]}"; then
      echo "  $n: $(grep -E '^Ran [0-9]+ tests?' "$tmp/$n.txt" || tail -n 1 "$tmp/$n.txt")"
    else
      malas=1
      echo "FALLÓ $n:"
      cat "$tmp/$n.txt"
    fi
  done
  rm -rf "$tmp"
  return "$malas"
}

echo "Sintaxis"
python3 -m py_compile bin/*.py pruebas/*.py
for f in ui/*.js ui/app/*.js ui/motor/*.js pruebas/*.mjs pruebas/interfaz/*.mjs; do [ -e "$f" ] && node --check "$f"; done
echo "Recetas de ejemplo al día"
python3 herramientas/recetas_ejemplo.py --revisar >/dev/null
python3 herramientas/limites.py --revisar

echo "Los motores (pruebas/*.mjs)"
MOTORES=()
for f in pruebas/*.mjs; do
  case "$(basename "$f")" in interfaz.mjs|uso_casos.mjs) ;; *) MOTORES+=("$f") ;; esac   # el navegador va aparte; uso_casos son datos
done
a_la_vez node "${MOTORES[@]}"

# La app nativa (host-tauri, Rust): si hay cargo, que compile y pasen sus pruebas (sin cargo, lo revisa GitHub).
if [ "$MODO" = todo ] && [ -f escritorio/Cargo.toml ] && command -v cargo >/dev/null && [ "${SIN_RUST:-0}" != "1" ]; then
  echo "App nativa (Rust)"
  (cd escritorio && cargo test --quiet 2>&1 | tail -3)
fi
echo "Contrato del puente (pieza «contrato»)"
python3 pruebas/contrato.py

if [ "$MODO" = todo ]; then
  echo "Python (pruebas/test_*.py)"
  a_la_vez python pruebas/test_*.py
  if PLAYWRIGHT="${PLAYWRIGHT:-playwright}" node -e 'require(process.env.PLAYWRIGHT)' 2>/dev/null; then
    echo "Interfaz (Chromium)"
    node pruebas/interfaz.mjs
    echo "Página pública (pieza «pagina»)"
    node herramientas/pagina_capturas.mjs revisar ${CAPTURAS:+"$CAPTURAS/pagina"}
  else
    echo "Interfaz: sin Playwright, no la pruebo aquí (PLAYWRIGHT=/ruta/a/playwright)"
  fi
fi
echo "Privacidad"
bash herramientas/revisar_privacidad.sh --generico
if [ -s .terminos-privados ]; then bash herramientas/revisar_privacidad.sh --todo; fi
if [ "$MODO" = rapido ]; then
  echo "Las rápidas: todo bien en ${SECONDS} s. Faltan Python, la interfaz y la página: bash pruebas/correr.sh"
else
  echo "Todo bien (${SECONDS} s)"
fi
