// La fresa que elige el motor, para que el generador de recetas de ejemplo no tenga que saber de fresas.
// Uso: node herramientas/fresa_para.mjs '[{"material":"mdf","operacion":"contorno","profundidad":15,"grueso":15}, …]'
//
// Existe para que el saber de fresas viva en UN lugar (ui/motor/fresas.js). Si el generador eligiera por su cuenta, las
// recetas de ejemplo dirían una fresa y la app recomendaría otra, y nadie se enteraría hasta que alguien cortara.
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
require(path.join(RAIZ, "ui/motor/geometria.js"));
const F = require(path.join(RAIZ, "ui/motor/fresas.js"));

// Un pedido con `union` pide la fresa del proyecto (F.paraProyecto), con los gruesos que entran en sus encajes (`gruesos`).
// Uno con `entra` ({tipo, grueso}) pide la que corta la caja pasante de una pieza de otro material (F.entra).
const pedidos = JSON.parse(process.argv[2] || "[]");
console.log(JSON.stringify(pedidos.map((p) => {
  const e = p.entra ? F.entra({ tipo: p.material, grueso: p.grueso }, p.entra).fresa
    : p.union ? F.paraProyecto(p.material, p.grueso, p.union, p.gruesos)
    : F.elegir(p.material, p.operacion, p);
  return e && { fresa: e.id, pasada: e.corte && e.corte.pasada, avance: e.corte && e.corte.avance, rpm: e.corte && e.corte.rpm };
})));
