// La interfaz de Talla en un navegador de verdad: conversar con la IA sobre el diseño que se mira, y guardar y eliminar un diseño.
//   node pruebas/interfaz.mjs conversar
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, APP, capturar, faltantes, nuevoDeEjemplo, sinDesborde, sinEscapes, terminar } from "./comun.mjs";

let page;
// 4. Conversar con la IA sobre el diseño que se mira. La vista previa responde como lo haría la app (simular() en
//    ui/app/vista-previa.js): una respuesta de ejemplo que propone quitar una copia de una pieza. Lo que se revisa: una pregunta nunca
//    cambia el diseño; un cambio se hace solo con un sí, toca solo la pieza que nombra y se deshace con un paso.
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
const charla = () => page.evaluate(() => window.Talla._pruebas.charla());
const preguntar = async (texto) => {
  const n = ((await charla()) || { turnos: [] }).turnos.length;
  await page.fill("#charla-texto", texto);
  await page.click("#charla-preguntar");
  await page.waitForFunction((k) => { const P = window.Talla._pruebas; return !P.E.charlando && P.charla().turnos.length === k + 2; }, n);
};
const antes = await page.textContent(".ficha h2");
const original = await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta));
assert.equal(await page.locator("#pedido").count(), 0, "con un diseño a la vista no hay un cuadro que lo rehaga entero: se conversa");
// Dos preguntas seguidas. Antes, dos preguntas en el cuadro de corrección rehicieron el diseño entero.
await page.fill("#charla-texto", "¿Cómo se sostiene el asiento? <b>¿y esto?</b>");
await page.click("#charla-preguntar");
assert.match(await page.textContent(".charla-espera"), /Está pensando\. El diseño no cambia\./, "mientras espera, dice que el diseño no cambia");
assert.ok(await page.locator("#charla-preguntar").isDisabled(), "y no se manda otra pregunta encima");
await page.waitForFunction(() => !window.Talla._pruebas.E.charlando);
await preguntar("¿Y si le saco un lateral?");
assert.equal(await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta)), original, "una pregunta no cambia el diseño");
assert.equal(await page.evaluate(() => window.Talla._pruebas.E.propuesta), null, "ni deja una propuesta");
assert.equal(await page.locator(".charla b").count(), 0, "lo que escribe la persona se muestra como texto");
assert.match(await page.textContent(".charla"), /<b>¿y esto\?<\/b>/, "tal cual lo escribió");
let ultima = await page.evaluate(() => window.Talla._pruebas.ultimaCharla());
assert.equal(ultima.accion, "recetaConversar");
assert.equal(JSON.parse(ultima.charla).length, 2, "la segunda pregunta lleva lo conversado");
assert.equal(ultima.piezas, undefined, "sin elegir una pieza, se pregunta por el diseño entero");
assert.equal(await page.locator("#charla-si").count(), 1, "solo la última respuesta se puede aceptar");
await page.click("#charla-no");
assert.equal(await page.locator("#charla-si").count(), 0, "con un no, los cambios quedan anotados y no se hacen");
assert.match(await page.textContent(".charla"), /No quisiste hacer estos cambios/);
assert.equal(await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta)), original, "y el diseño sigue igual");
// Varias piezas elegidas en la lista quedan encendidas en el 3D y van juntas con la pregunta: las patas de un banco son
// varias piezas. Tocar una elegida la suelta.
await page.click('[data-charla-pieza="lateral"]');
await page.click('[data-charla-pieza="faldon"]');
assert.equal(await page.getAttribute('[data-charla-pieza="lateral"]', "aria-pressed"), "true");
assert.equal(await page.getAttribute('[data-charla-pieza="faldon"]', "aria-pressed"), "true", "se eligen varias a la vez");
assert.equal(await page.getAttribute('[data-charla-pieza=""]', "aria-pressed"), "false");
// Sin WebGL (un Chromium sin tarjeta) no hay 3D: la lista basta, y lo del 3D se revisa solo si hay visor.
const conVisor = await page.evaluate(() => !!window.Talla._pruebas.visor());
if (conVisor) assert.deepEqual(await page.evaluate(() => window.Talla._pruebas.visor().estado().fijo), ["lateral", "faldon"], "las elegidas quedan encendidas en el 3D");
await preguntar("¿Aguantan juntas?");
ultima = await page.evaluate(() => window.Talla._pruebas.ultimaCharla());
assert.deepEqual(JSON.parse(ultima.piezas), [{ pieza: "lateral" }, { pieza: "faldon" }], "las elegidas van juntas con la pregunta");
assert.match(await page.textContent(".charla"), /Tú, sobre «lateral», «faldon»/);
await page.click("#charla-no");
await page.click('[data-charla-pieza="faldon"]');
assert.equal(await page.getAttribute('[data-charla-pieza="faldon"]', "aria-pressed"), "false", "tocar una elegida la suelta");
await preguntar("¿Por qué hay dos?");
ultima = await page.evaluate(() => window.Talla._pruebas.ultimaCharla());
assert.deepEqual(JSON.parse(ultima.piezas), [{ pieza: "lateral" }], "la pieza elegida va con la pregunta");
assert.match(await page.textContent(".charla"), /Tú, sobre «lateral»/);
assert.match(await page.textContent(".charla-cambios.abierto"), /Por qué: Es un ejemplo/, "cada cambio dice por qué");
assert.match(await page.textContent(".charla-cambios.abierto"), /¿Quieres hacer estos cambios\?[\s\S]*Quitar una copia de «lateral»[\s\S]*Toca: lateral/,
  "la pregunta dice qué piezas toca cada cambio");
// Marcar o desmarcar redibuja la conversación: la casilla se busca de nuevo cada vez.
await page.click('[data-cambio="0"]');
await page.waitForFunction(() => document.querySelector("#charla-si").disabled);
assert.equal(await page.isChecked('[data-cambio="0"]'), false, "sin ningún cambio marcado no hay nada que hacer");
await page.click('[data-cambio="0"]');
await page.waitForFunction(() => !document.querySelector("#charla-si").disabled);
await page.click("#charla-si");
await page.waitForSelector(".propuesta");
await page.waitForFunction(() => !window.Talla._pruebas.E.pensando);
const hecho = await page.evaluate(() => window.Talla._pruebas.E.propuesta);
const o = JSON.parse(original);
assert.deepEqual(hecho.piezas.filter((x) => JSON.stringify(x) !== JSON.stringify(o.piezas.find((y) => y.id === x.id))).map((x) => x.id), ["lateral"],
  "el cambio toca solo la pieza que nombra");
assert.deepEqual(hecho.ensamble.filter((e) => e.pieza !== "lateral"), o.ensamble.filter((e) => e.pieza !== "lateral"), "y las demás quedan donde estaban");
assert.equal(JSON.parse((await page.evaluate(() => window.Talla._pruebas.ultimaCharla())).cambios).length, 1, "va solo el cambio marcado");
assert.equal((await page.textContent("#quitar")).trim(), "Deshaz el último cambio", "un cambio al mismo diseño se deshace");
assert.match(await page.textContent(".charla"), /Le pediste que hiciera estos cambios:[\s\S]*Están a la vista/, "la conversación cuenta que se hizo");
await capturar(page, "7-propuesta-es");
// Un segundo cambio encima: se deshacen de a uno, y la conversación sigue ahí.
await page.click('[data-charla-pieza=""]');
assert.equal(await page.getAttribute('[data-charla-pieza="lateral"]', "aria-pressed"), "false", "«El diseño entero» las suelta todas");
await preguntar("¿Algo más?");
await page.click("#charla-si");
await page.waitForFunction(() => window.Talla._pruebas.E.pila.length === 2 && !window.Talla._pruebas.E.pensando);
await page.click("#quitar");
await page.waitForFunction(() => window.Talla._pruebas.E.pila.length === 1);
assert.ok(await page.$(".propuesta"), "deshacer una vez deja el cambio anterior a la vista");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
assert.equal(await page.$(".propuesta"), null, "deshacer todo saca la barra de la propuesta");
assert.equal(await page.textContent(".ficha h2"), antes, "y vuelve el proyecto que se miraba antes");
assert.equal(await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta)), original, "igual que antes de conversar");
assert.equal((await charla()).turnos.length, 10, "y la conversación sigue ahí");
// Un cambio que llega con algo pendiente que el diseño no tenía vuelve solo a la IA, una vez, con el porqué y sobre el
// mismo diseño de antes. Pasó con Claude de verdad: tres agujeros para colgar una lámpara se leyeron como cajas sin espiga.
await preguntar("¿Y los faldones?");
await page.evaluate(() => { document.getElementById("charla-si").click(); window.Talla._pruebas.callar(); });
const pedidoCambio = await page.evaluate(() => window.Talla._pruebas.ultimaCharla());
assert.equal(pedidoCambio.accion, "recetaCambiar");
const conCaja = await page.evaluate(() => {
  const r = structuredClone(window.Talla._pruebas.E.receta), p = r.piezas.find((x) => x.id === "asiento");
  const b = TallaGeo.caja(TallaGeo.leerContorno(p.contorno)), x = b.x + b.ancho / 2, y = b.y + b.alto / 2, g = r.material.grueso;
  p.huecos = [...(p.huecos || []), [["M", x - g / 2, y - g / 2], ["L", x + g / 2, y - g / 2], ["L", x + g / 2, y + g / 2], ["L", x - g / 2, y + g / 2], ["Z"]]];
  return r;
});
await page.evaluate((r) => window.Talla.recetaCambiada({ ok: true, receta: r, tocadas: ["asiento"] }), conCaja);
const segunda = await page.evaluate(() => ({ ...window.Talla._pruebas.ultimaCharla(), pensando: window.Talla._pruebas.E.pensando,
  ocupada: document.querySelector(".ocupada")?.textContent || "" }));
assert.ok(segunda.pensando && segunda.accion === "recetaCambiar", "el cambio con una caja sin espiga vuelve solo a la IA");
assert.equal(segunda.receta, pedidoCambio.receta, "sobre el mismo diseño de antes de los cambios");
assert.equal(segunda.cambios, pedidoCambio.cambios, "con los mismos cambios");
assert.ok(JSON.parse(segunda.motivos).some((m) => /asiento.*no recibe ninguna espiga/.test(m)), `con el porqué: ${segunda.motivos}`);
assert.equal(JSON.parse(segunda.rechazada).piezas.find((x) => x.id === "asiento").huecos.length, conCaja.piezas.find((x) => x.id === "asiento").huecos.length,
  "y con lo que mandó la IA");
assert.match(segunda.ocupada, /Tu IA está corrigiendo los cambios/, "la espera lo dice");
assert.equal(await page.evaluate(() => window.Talla._pruebas.E.propuesta), null, "mientras tanto, el diseño no cambia");
// La segunda vuelta no llega: queda la primera, con lo que le falta. Un cambio que costó minutos no se bota.
await page.evaluate(() => window.Talla.recetaCambiada({ ok: false, error: "Claude se demoró demasiado en responder." }));
await page.waitForSelector(".propuesta.con-falta");
assert.match(await page.textContent(".propuesta"), /asiento.*no recibe ninguna espiga/, "queda la primera vuelta, con lo que le falta");
await page.waitForFunction(() => /no alcanzó a corregir los cambios/.test(document.getElementById("toast").textContent));
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
assert.equal(await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta)), original, "y se deshace con un paso");
// Tu IA puede proponer otro material, con su razón. Si no está en el taller, el cambio no se marca hasta que la persona dice
// si lo va a comprar. «No lo tengo» no le pide nada a la IA: va con la próxima pregunta.
const tengoAntes = await page.evaluate(() => {
  const E = window.Talla._pruebas.E, antes = E.tengo;
  E.tengo = [{ que: "tabla", material: "mdf", grueso: 15, ancho: 600, largo: 900, cantidad: 2 }];
  return antes;
});
const otroMaterial = { ok: true, respuesta: "En terciado aguanta más.", cambios: [{ dice: "Hacerlo de terciado de 12 mm",
  porque: "El terciado aguanta más que el MDF en las patas.", piezas: [], todo: true, material: { tipo: "terciado", grueso: 12 } }] };
const conMaterial = async (texto) => {
  await page.fill("#charla-texto", texto);
  await page.evaluate(() => { document.getElementById("charla-preguntar").click(); window.Talla._pruebas.callar(); });
  const pedido = await page.evaluate(() => window.Talla._pruebas.ultimaCharla());
  await page.evaluate((x) => window.Talla.recetaConversada(x), otroMaterial);
  await page.waitForSelector("[data-compra]");
  return pedido;
};
let pedidoMaterial = await conMaterial("¿Aguanta en MDF?");
assert.equal(JSON.parse(pedidoMaterial.tengo)[0].material, "mdf", "la pregunta lleva lo que hay en el taller");
assert.match(await page.textContent(".charla-cambios.abierto"),
  /Hacerlo de terciado de 12 mm[\s\S]*Rehace el diseño entero[\s\S]*Por qué: El terciado aguanta más[\s\S]*No lo tienes en el taller/);
assert.ok(await page.locator('[data-cambio="0"]').isDisabled(), "sin decir si lo compras, ese cambio no se marca");
assert.ok(await page.locator("#charla-si").isDisabled());
await page.click("[data-no-tengo]");
assert.equal(await page.evaluate(() => document.activeElement.id), "charla-texto", "«No lo tengo» deja el cursor para preguntar por otro camino");
assert.equal(await page.evaluate(() => window.Talla._pruebas.E.charlando), null, "y no le pide nada a la IA");
assert.match(await page.textContent(".charla-cambios.abierto"), /No lo tienes: tu IA lo sabrá/);
pedidoMaterial = await conMaterial("¿Y con otra cosa?");
assert.equal(JSON.parse(pedidoMaterial.charla).at(-1).cambios[0].tengo, "no", "tu IA sabe que no lo tienes");
await page.click("[data-compra]");
assert.ok(await page.isChecked('[data-cambio="0"]'), "«Lo voy a comprar» marca el cambio");
assert.match(await page.textContent(".charla-cambios.abierto"), /Lo vas a comprar/);
await page.evaluate(() => { document.getElementById("charla-si").click(); window.Talla._pruebas.callar(); });
const pideMaterial = await page.evaluate(() => window.Talla._pruebas.ultimaCharla());
assert.equal(pideMaterial.accion, "recetaCambiar");
assert.deepEqual([pideMaterial.material, pideMaterial.grueso], ["terciado", "12"], "el cambio se pide con el material nuevo");
assert.ok(pideMaterial.fresa, "y con la fresa que elige Talla para ese material");
assert.deepEqual(JSON.parse(pideMaterial.cambios)[0].material, { tipo: "terciado", grueso: 12 });
await page.evaluate(() => window.Talla.recetaCambiada({ ok: false, error: "Claude se demoró demasiado en responder." }));
await page.waitForFunction(() => !window.Talla._pruebas.E.pensando);
await page.evaluate((t) => { window.Talla._pruebas.E.tengo = t; }, tengoAntes);
assert.equal(await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta)), original, "un cambio que no llegó no toca el diseño");
// Tocar una pieza en el 3D la elige, con la copia que se tocó; tocarla otra vez la suelta.
if (conVisor) {
  await page.locator("canvas.lienzo").scrollIntoViewIfNeeded();
  const punto = await page.evaluate(async () => {
    const v = window.Talla._pruebas.visor(), c = document.querySelector("canvas.lienzo");
    // La vuelta de presentación avanza más mientras más lento es el navegador: en el de GitHub dejaba el faldón detrás de
    // una pata. Se corta y la cámara va a la vista de siempre de la app, sin animar.
    v.orbitar(false);
    v.mirar(0.6, 0.42, 0);
    const cuadros =async (n) => { for (let i = 0; i < n; i++) await new Promise((ok) => requestAnimationFrame(ok)); };
    // Un punto con faldón también alrededor: así un cuadro más de la cámara no lo saca de la pieza.
    const es = (x, y, k) => { const q = v.apuntar(x, y); return q && q.pieza === "faldon" && (k === undefined || String(q.copia) === k) ? q : null; };
    const rodeado = (x, y, k) => [[0, 0], [-6, 0], [6, 0], [0, -6], [0, 6]].every(([dx, dy]) => es(x + dx, y + dy, k));
    // En un navegador lento (el de GitHub) la cámara puede seguir acomodándose: se busca de nuevo unos cuadros después,
    // y el punto vale solo si sigue sobre el faldón 10 cuadros más tarde.
    for (let vuelta = 0; vuelta < 8; vuelta++) {
      await cuadros(40);
      const R = c.getBoundingClientRect();
      for (let y = 12; y < R.height - 12; y += 6) for (let x = 12; x < R.width - 12; x += 6) {
        const q = es(x, y);
        if (!q || !rodeado(x, y, String(q.copia))) continue;
        await cuadros(10);
        if (rodeado(x, y, String(q.copia))) return { x: R.left + x, y: R.top + y, copia: q.copia };
        y = R.height; break;
      }
    }
    return null;
  });
  assert.ok(punto, "el faldón se ve en el 3D");
  await page.mouse.click(punto.x, punto.y);
  await page.waitForFunction(() => window.Talla._pruebas.charla().piezas.some((p) => p.id === "faldon"));
  assert.equal(await page.getAttribute('[data-charla-pieza="faldon"]', "aria-pressed"), "true", "tocar una pieza en el 3D la elige en la lista");
  assert.deepEqual((await charla()).piezas, [{ id: "faldon", copia: String(punto.copia) }], "y se sabe qué copia se tocó");
  assert.match(await page.textContent(".pedir"), new RegExp(`Tocaste la copia ${punto.copia + 1} de 2 de «faldon»\\.`));
  await page.mouse.click(punto.x, punto.y);
  await page.waitForFunction(() => !window.Talla._pruebas.charla().piezas.length);
  assert.equal(await page.evaluate(() => window.Talla._pruebas.visor().estado().fijo), null, "tocarla otra vez la suelta");
}
// Sin pregunta no se manda nada: se dice, y el cursor queda donde hay que escribir.
await page.fill("#charla-texto", "");
await page.click("#charla-preguntar");
await page.waitForFunction(() => /Escribe primero tu pregunta/.test(document.getElementById("toast").textContent));
assert.equal(await page.evaluate(() => window.Talla._pruebas.E.charlando), null, "sin texto no se le pregunta nada a la IA");
assert.equal(await page.evaluate(() => document.activeElement.id), "charla-texto", "y el cursor queda donde hay que escribir");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en la conversación");
await sinEscapes(page, "la conversación");
// En inglés y en un celular: nada en español y nada que se salga a lo ancho.
for (const ancho of [1280, 390]) {
  const pEn = await abrir("?idioma=en", ancho);
  await pEn.waitForSelector(".ficha h2");
  await pEn.fill("#charla-texto", "How does the seat stay up?");
  await pEn.click("#charla-preguntar");
  await pEn.waitForSelector("#charla-si");
  assert.match(await pEn.textContent(".pedir"), /Talk it over with your AI[\s\S]*You[\s\S]*Your AI[\s\S]*Do you want to make these changes\?[\s\S]*Touches: [\s\S]*Yes, make them/,
    `la conversación en inglés a ${ancho} px`);
  await sinDesborde(pEn, `la conversación en inglés a ${ancho} px`);
  if (ancho === 390) await capturar(pEn, "7d-conversa-390-en");
  await pEn.click("#charla-si");
  await pEn.waitForSelector(".propuesta");
  await pEn.waitForFunction((app) => !window[app]._pruebas.E.pensando, APP);
  assert.deepEqual(await faltantes(pEn), [], `textos sin traducir en la conversación, en inglés, a ${ancho} px`);
  await sinDesborde(pEn, `un cambio de la conversación en inglés a ${ancho} px`);
  await pEn.close();
}

// 4b. Guardar un diseño y eliminarlo. Lo que viene con Talla no se elimina; lo guardado sí, preguntando antes, con el foco en
//     «Cancelar» y con un paso atrás mientras dura el aviso.
const E_ = (f) => page.evaluate(f);
assert.equal(await page.locator("#eliminar").count(), 0, "un proyecto que viene con Talla no trae el botón de eliminar");
assert.match(await page.textContent(".zona-eliminar"), /viene con Talla/, "y la ficha dice por qué");
await nuevoDeEjemplo(page, "una caja para los lápices");
assert.equal(await page.locator("#eliminar").count(), 0, "una propuesta sin guardar tampoco: se quita, no se elimina");
const habia = await E_(() => window.Talla._pruebas.E.recetas.length);
await page.click("#guardar");
await page.waitForSelector("#eliminar");
const mio = await page.textContent(".ficha h2");
assert.equal(await E_(() => window.Talla._pruebas.E.recetas.length), habia + 1, "lo guardado entra a la lista");
await page.click("#eliminar");
await page.waitForSelector("[role=alertdialog]");
assert.ok((await page.textContent("[role=alertdialog]")).includes(mio), "la pregunta nombra el proyecto que se va a eliminar");
assert.equal(await E_(() => document.activeElement && document.activeElement.getAttribute("data-pz-confirmar")), "no",
  "el foco parte en «Cancelar»: un Enter apurado no elimina nada");
await capturar(page, "7b-eliminar-pregunta");
await page.click("[data-pz-confirmar=no]");
await page.waitForFunction(() => !document.querySelector("[role=alertdialog]"));
assert.equal(await E_(() => window.Talla._pruebas.E.recetas.length), habia + 1, "cancelar no elimina nada");
assert.equal(await page.textContent(".ficha h2"), mio, "y el proyecto sigue en pantalla");
await page.click("#eliminar");
await page.waitForSelector("[role=alertdialog]");
await page.click("[data-pz-confirmar=si]");
await page.waitForFunction((n) => window.Talla._pruebas.E.recetas.length === n && !window.Talla._pruebas.E.eliminando, habia);
await page.waitForFunction(() => /eliminado/i.test(document.getElementById("toast").textContent));
await page.waitForFunction(() => !window.Talla._pruebas.E.cargando && window.Talla._pruebas.E.receta);
assert.notEqual(await page.textContent(".ficha h2"), mio, "eliminado, la pantalla pasa a otro proyecto");
assert.equal(await page.locator("#eliminar").count(), 0, "que es uno de los que vienen con Talla");
assert.equal(await page.locator(".lista [data-receta]").evaluateAll((xs, n) => xs.filter((x) => x.textContent.includes(n)).length, mio), 0,
  "y ya no está en la lista de la izquierda");
await capturar(page, "7c-eliminado");
await page.click(".pz-toast-accion");
await page.waitForSelector("#eliminar");
assert.equal(await page.textContent(".ficha h2"), mio, "«Deshacer» lo trae de vuelta, y se ve de nuevo");
assert.equal(await E_(() => window.Talla._pruebas.E.recetas.length), habia + 1, "y vuelve a la lista");
// Se elimina de nuevo, para que lo que sigue parta con la lista de siempre.
await page.click("#eliminar");
await page.waitForSelector("[role=alertdialog]");
await page.click("[data-pz-confirmar=si]");
await page.waitForFunction((n) => window.Talla._pruebas.E.recetas.length === n && !window.Talla._pruebas.E.eliminando, habia);
assert.deepEqual(await faltantes(page), [], "textos sin traducir al guardar y eliminar");

await terminar();
