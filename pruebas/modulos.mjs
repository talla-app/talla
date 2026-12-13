// Los módulos de la interfaz (ui/app.js y ui/app/*.js): lo que el navegador no avisa hasta que alguien pasa por esa línea.
//   · un módulo importa solo de indice.js, y solo nombres que otro módulo exporta;
//   · nadie usa un nombre de otro módulo sin importarlo (sería un «no está definido» recién al apretar ese botón);
//   · nadie asigna lo que importa (el navegador lo rechaza al correr: se cambia con una función de su dueño);
//   · lo que un módulo calcula al cargar usa solo lo de los módulos que cargan antes (el orden es el de indice.js);
//   · no sobra ningún import ni ningún export, y cada archivo de ui/app/ está en indice.js.
//   node pruebas/modulos.mjs [carpeta del repo]
// Lee el código con el analizador de JavaScript que trae Node (acorn). Node no lo publica: por eso esta prueba se corre
// de nuevo a sí misma con --expose-internals. Si una versión de Node lo saca, la prueba falla y lo dice.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (!process.execArgv.includes("--expose-internals")) {
  const r = spawnSync(process.execPath, ["--expose-internals", fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}
let acorn;
try { acorn = createRequire(import.meta.url)("internal/deps/acorn/acorn/dist/acorn"); }
catch (e) { console.error(`Módulos: este Node (${process.version}) no trae el analizador «acorn» donde lo busco: ${e.message}`); process.exit(1); }

const RAIZ = process.argv[2] || path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const APP = path.join(RAIZ, "ui", "app");
const problemas = [];
const mal = (donde, texto) => problemas.push(`${donde}: ${texto}`);

// ── Los nombres de un módulo: qué declara arriba, qué importa, qué exporta y dónde usa cada nombre ──
const nombresDe = (p, fuera = []) => {
  if (!p) return fuera;
  if (p.type === "Identifier") fuera.push(p.name);
  else if (p.type === "ObjectPattern") p.properties.forEach((q) => nombresDe(q.type === "RestElement" ? q.argument : q.value, fuera));
  else if (p.type === "ArrayPattern") p.elements.forEach((e) => nombresDe(e, fuera));
  else if (p.type === "AssignmentPattern" || p.type === "RestElement") nombresDe(p.left || p.argument, fuera);
  return fuera;
};
/** { importa: Map(nombre → de dónde), exporta: Map(nombre → "function" | "const" | "let"), todo: de dónde hace `export *`,
 *    juntos: los nombres de cada export, usos: [{ nombre, linea, mio, escribe, alCargar }] } con cada uso de un nombre que no es de una función ni de un bloque. */
function leer(ruta) {
  const ast = acorn.parse(fs.readFileSync(ruta, "utf8"), { ecmaVersion: "latest", sourceType: "module", locations: true });
  const importa = new Map(), exporta = new Map(), juntos = [], todo = [], arriba = new Set(), usos = [];
  const declara = (n, alc, deFuncion) => {
    if (n.type === "VariableDeclaration") for (const d of n.declarations) for (const x of nombresDe(d.id)) (n.kind === "var" ? deFuncion : alc).add(x);
    else if (n.type === "FunctionDeclaration" || n.type === "ClassDeclaration") alc.add(n.id.name);
  };
  for (const s of ast.body) {
    if (s.type === "ImportDeclaration") for (const e of s.specifiers) importa.set(e.local.name, e.type === "ImportSpecifier" ? s.source.value : `${s.source.value} (entero)`);
    else if (s.type === "ExportAllDeclaration") todo.push(s.source.value);
    else if (s.type === "ExportNamedDeclaration" && s.declaration) {
      declara(s.declaration, arriba, arriba);
      const tipo = s.declaration.type === "VariableDeclaration" ? s.declaration.kind : "function";
      const nombres = s.declaration.type === "VariableDeclaration" ? s.declaration.declarations.flatMap((d) => nombresDe(d.id)) : [s.declaration.id.name];
      for (const x of nombres) exporta.set(x, tipo);
      juntos.push(nombres);   // un `export let a, b` exporta los dos aunque afuera se use uno
    } else if (s.type.startsWith("Export")) mal(path.basename(ruta), `línea ${s.loc.start.line}: un export que esta prueba no sabe leer (usa «export function», «export const» o «export let»)`);
    else declara(s, arriba, arriba);
  }
  let hondo = 0;
  const usa = (id, alcances, escribe) => {
    if (alcances.some((a) => a.has(id.name))) return;   // de una función o de un bloque
    usos.push({ nombre: id.name, linea: id.loc.start.line, mio: arriba.has(id.name), escribe, alCargar: hondo === 0 });
  };
  const patron = (p, alc, escribe) => {
    if (!p) return;
    if (p.type === "Identifier") { if (escribe) usa(p, alc, true); return; }
    if (p.type === "ObjectPattern") return p.properties.forEach((q) => { if (q.type === "RestElement") return patron(q.argument, alc, escribe); if (q.computed) ver(q.key, alc); patron(q.value, alc, escribe); });
    if (p.type === "ArrayPattern") return p.elements.forEach((e) => patron(e, alc, escribe));
    if (p.type === "AssignmentPattern") { patron(p.left, alc, escribe); return ver(p.right, alc); }
    if (p.type === "RestElement") return patron(p.argument, alc, escribe);
    ver(p, alc);
  };
  const cuerpo = (sentencias, alc, deFuncion) => { for (const s of sentencias) declara(s.type.startsWith("Export") && s.declaration ? s.declaration : s, alc.at(-1), deFuncion); sentencias.forEach((s) => ver(s, alc, deFuncion)); };
  function ver(n, alc, deFuncion = alc.findLast((a) => a.deFuncion) || arriba) {
    if (!n || typeof n.type !== "string") return;
    switch (n.type) {
      case "Identifier": return usa(n, alc, false);
      case "Program": return n.body.forEach((s) => ver(s, alc, arriba));   // lo de arriba ya está anotado
      case "ImportDeclaration": case "ExportAllDeclaration": case "BreakStatement": case "ContinueStatement": case "MetaProperty": return;
      case "ExportNamedDeclaration": return ver(n.declaration, alc, deFuncion);
      case "BlockStatement": return cuerpo(n.body, [...alc, new Set()], deFuncion);
      case "FunctionDeclaration": case "FunctionExpression": case "ArrowFunctionExpression": {
        const a = Object.assign(new Set(), { deFuncion: true });
        if (n.type === "FunctionExpression" && n.id) a.add(n.id.name);
        for (const p of n.params) for (const x of nombresDe(p)) a.add(x);
        const dentro = [...alc, a];
        hondo++;
        for (const p of n.params) patron(p, dentro, false);
        if (n.body.type === "BlockStatement") cuerpo(n.body.body, dentro, a); else ver(n.body, dentro, a);
        hondo--;
        return; }
      case "VariableDeclaration": for (const d of n.declarations) { patron(d.id, alc, false); ver(d.init, alc, deFuncion); } return;
      case "ForStatement": case "ForInStatement": case "ForOfStatement": {
        const dentro = [...alc, new Set()];
        for (const k of ["init", "left"]) if (n[k] && n[k].type === "VariableDeclaration") declara(n[k], dentro.at(-1), deFuncion);
        for (const k of ["init", "left", "test", "update", "right"]) if (n[k]) (n[k].type !== "VariableDeclaration" && k === "left" ? patron(n[k], dentro, true) : ver(n[k], dentro, deFuncion));
        return ver(n.body, dentro, deFuncion); }
      case "CatchClause": { const a = new Set(nombresDe(n.param)); return cuerpo(n.body.body, [...alc, a], deFuncion); }
      case "MemberExpression": ver(n.object, alc, deFuncion); if (n.computed) ver(n.property, alc, deFuncion); return;
      case "Property": case "MethodDefinition": case "PropertyDefinition": if (n.computed) ver(n.key, alc, deFuncion); return ver(n.value, alc, deFuncion);
      case "LabeledStatement": return ver(n.body, alc, deFuncion);
      case "AssignmentExpression": patron(n.left, alc, true); return ver(n.right, alc, deFuncion);
      case "UpdateExpression": if (n.argument.type === "Identifier") return usa(n.argument, alc, true); return ver(n.argument, alc, deFuncion);
      default:
        for (const k of Object.keys(n)) {
          if (k === "type" || k === "loc" || k === "start" || k === "end") continue;
          const v = n[k];
          if (Array.isArray(v)) v.forEach((x) => ver(x, alc, deFuncion)); else if (v && typeof v.type === "string") ver(v, alc, deFuncion);
        }
    }
  }
  ver(ast, []);
  return { importa, exporta, juntos, todo, usos };
}

// ── El orden de carga: indice.js ──
const indice = leer(path.join(APP, "indice.js"));
const orden = indice.todo.map((d) => d.replace(/^\.\//, ""));
if (indice.importa.size || indice.exporta.size || indice.usos.length) mal("indice.js", "solo lleva líneas «export * from \"./módulo.js\"»");
const enDisco = fs.readdirSync(APP).filter((f) => f.endsWith(".js") && f !== "indice.js").sort();
for (const f of enDisco) if (!orden.includes(f)) mal(f, "no está en indice.js: no carga");
for (const f of orden) if (!enDisco.includes(f)) mal("indice.js", `nombra ${f}, que no existe`);
if (new Set(orden).size !== orden.length) mal("indice.js", "nombra un módulo dos veces");

const modulos = new Map(orden.filter((f) => enDisco.includes(f)).map((f) => [f, leer(path.join(APP, f))]));
const duenio = new Map();   // nombre → { modulo, tipo }
for (const [f, m] of modulos) for (const [n, tipo] of m.exporta) {
  if (duenio.has(n)) mal(f, `exporta «${n}», que ya exporta ${duenio.get(n).modulo}`);
  else duenio.set(n, { modulo: f, tipo });
}
const pedidos = new Set();   // lo que alguien importa

function revisar(f, m, desde) {
  const usados = new Set();
  for (const [n, de] of m.importa) {
    if (de !== desde) mal(f, `importa «${n}» de ${de}: se importa solo de ${desde}, con llaves`);
    else if (!duenio.has(n)) mal(f, `importa «${n}», que ningún módulo exporta`);
    else if (duenio.get(n).modulo === f) mal(f, `importa «${n}», que es suyo`);
    pedidos.add(n);
  }
  for (const u of m.usos) {
    if (u.mio) continue;
    const d = duenio.get(u.nombre);
    if (!m.importa.has(u.nombre)) { if (d) mal(f, `línea ${u.linea}: usa «${u.nombre}», que es de ${d.modulo}, sin importarlo`); continue; }
    usados.add(u.nombre);
    if (u.escribe) mal(f, `línea ${u.linea}: asigna «${u.nombre}», que importa de ${d ? d.modulo : "otro módulo"}. Se cambia con una función de su dueño`);
    if (u.alCargar && d && d.tipo !== "function" && orden.indexOf(d.modulo) > orden.indexOf(f))
      mal(f, `línea ${u.linea}: al cargar usa «${u.nombre}», de ${d.modulo}, que carga después (mira el orden de indice.js)`);
  }
  for (const n of m.importa.keys()) if (!usados.has(n)) mal(f, `importa «${n}» y no lo usa`);
}
for (const [f, m] of modulos) revisar(f, m, "./indice.js");
const entrada = leer(path.join(RAIZ, "ui", "app.js"));
if (entrada.exporta.size) mal("app.js", "es la entrada: no exporta nada");
orden.push("app.js");   // la entrada corre al final
revisar("app.js", entrada, "./app/indice.js");
for (const [f, m] of modulos) for (const nombres of m.juntos) if (!nombres.some((n) => pedidos.has(n))) mal(f, `exporta «${nombres.join("», «")}» y nadie lo importa (quítale el export)`);

if (problemas.length) { for (const p of problemas) console.error("✗ " + p); console.error(`Módulos: ${problemas.length} problema${problemas.length === 1 ? "" : "s"}`); process.exit(1); }
console.log(`Módulos de la interfaz: todo bien (${modulos.size} módulos, ${duenio.size} nombres compartidos)`);
