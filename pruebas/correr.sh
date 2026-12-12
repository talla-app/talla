#!/usr/bin/env bash
# Todas las pruebas de Talla. Córrelas antes de cada commit; GitHub las corre en cada cambio (.github/workflows/revisar.yml).
# Sin dependencias: Python con la biblioteca estándar y Node (y Rust para la app nativa, si lo tienes). La interfaz en un navegador de verdad necesita Playwright
# (PLAYWRIGHT=/ruta/a/node_modules/playwright); sin él se avisa y se sigue.
set -euo pipefail
cd "$(dirname "$0")/.."
echo "Sintaxis"
python3 -m py_compile bin/*.py
for f in ui/*.js ui/motor/*.js; do [ -e "$f" ] && node --check "$f"; done
echo "Motor de geometría"
node pruebas/motor.mjs
echo "Recetas de ejemplo"
python3 herramientas/recetas_ejemplo.py --revisar >/dev/null
node pruebas/recetas.mjs
echo "Fresas: elegir y revisar (ui/motor/fresas.js)"
node pruebas/fresas.mjs

echo "¿Aguanta? (ui/motor/resiste.js)"
node pruebas/resiste.mjs

echo "Planos y lista de compra"
node pruebas/planos.mjs
echo "¿Sale de lo que tienes? (ui/motor/alcanza.js)"
node pruebas/alcanza.mjs
echo "Las muestras de la mesa de diseño (ui/motor/muestras.js)"
node pruebas/muestras.mjs
echo "La capa creativa: los adornos (ui/motor/adornos.js)"
node pruebas/adornos.mjs
echo "El calco de un dibujo desde una imagen (ui/motor/calco.js)"
node pruebas/calco.mjs
echo "Cómo se usa: el proyecto terminado y en su lugar (ui/motor/uso.js)"
node pruebas/uso.mjs
echo "Las vistas de un diseño: la hoja que mira tu IA (ui/motor/vistas.js)"
node pruebas/vistas.mjs
echo "El corte y el código G (ui/motor/corte.js, ui/motor/codigo.js, bin/codigo_revisa.py)"
node pruebas/corte.mjs
echo "Los DXF y SVG para otro programa (ui/motor/vectores.js, bin/vectores_revisa.py)"
node pruebas/vectores.mjs
echo "Lo que Talla aprende y lo que arregla sola (ui/motor/lecciones.js, ui/motor/arregla.js)"
node pruebas/lecciones.mjs
echo "El diseño por etapas y los encajes que pone Talla (ui/motor/etapas.js, ui/motor/encajes.js)"
node pruebas/etapas.mjs
echo "Las piezas largas que parte Talla (ui/motor/empalmes.js)"
node pruebas/empalmes.mjs
echo "El presupuesto y su dibujo (ui/motor/presupuesto.js, ui/motor/dibujo.js)"
node pruebas/presupuesto.mjs
echo "El PDF del proyecto: los planos y los pasos (ui/motor/hojas.js)"
node pruebas/hojas.mjs
echo "El modelo para imprimir en 3D (ui/motor/modelo.js)"
node pruebas/modelo.mjs
# La app nativa (host-tauri, Rust): si hay cargo, que compile y pasen sus pruebas (sin cargo, lo revisa GitHub).
if [ -f escritorio/Cargo.toml ] && command -v cargo >/dev/null && [ "${SIN_RUST:-0}" != "1" ]; then
  echo "App nativa (Rust)"
  (cd escritorio && cargo test --quiet 2>&1 | tail -3)
fi
echo "Contrato del puente (pieza «contrato»)"
python3 pruebas/contrato.py
echo "Python"
python3 -W ignore -m unittest discover -q -s pruebas -p 'test_*.py'
if PLAYWRIGHT="${PLAYWRIGHT:-playwright}" node -e 'require(process.env.PLAYWRIGHT)' 2>/dev/null; then
  echo "Interfaz (Chromium)"
  node pruebas/interfaz.mjs
  echo "Página pública (pieza «pagina»)"
  node herramientas/pagina_capturas.mjs revisar ${CAPTURAS:+"$CAPTURAS/pagina"}
else
  echo "Interfaz: sin Playwright, no la pruebo aquí (PLAYWRIGHT=/ruta/a/playwright)"
fi
echo "Privacidad"
bash herramientas/revisar_privacidad.sh --generico
if [ -s .terminos-privados ]; then bash herramientas/revisar_privacidad.sh --todo; fi
echo "Todo bien"
