// La interfaz de Talla en un navegador de verdad: la mesa de diseño, con un proyecto nuevo paso a paso.
//   node pruebas/interfaz.mjs mesa
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, capturar, disenar, faltantes, terminar } from "./comun.mjs";

let page;
// ── 7. La mesa de diseño: un proyecto nuevo, paso a paso ─────────────────────────────────────────────────────────────────────
//    Lo que se revisa: cada opción se explica ANTES de elegirla; los estilos se dibujan sobre el tipo de objeto elegido (una
//    repisa no muestra bancos); y «Diséñalo» parte aunque no se escriba nada, porque lo elegido ya es un pedido completo.
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
const estado = (f) => page.evaluate(f);
const explica = () => page.textContent("#explica-texto");
const mirar = async (op, pista) => {            // pasa el puntero por una tarjeta y espera a que la explicación la nombre
  await page.hover(`.opcion[data-op="${op}"]`);
  await page.waitForFunction((p) => new RegExp(p, "i").test(document.getElementById("explica-texto").textContent), pista);
  return explica();
};
await page.click("#abrir-nuevo");
await page.waitForSelector(".mesa .opcion");
// El tipo: primero la familia y después el tipo. Treinta y tantas tarjetas juntas no se leen, y «mesa» sola no dice cuál.
const familias = await page.$$eval(".familias [data-seccion]", (xs) => xs.map((x) => x.dataset.seccion));
assert.ok(familias.length >= 5, `los tipos van ordenados en familias, hay ${familias.length}`);
let tipos = 0;
for (const f of familias) {
  await page.click(`.familias [data-seccion="${f}"]`);
  await page.waitForSelector(`.familias [data-seccion="${f}"][aria-pressed="true"]`);
  const n = await page.locator(".opcion[data-op]").count();
  // «Repuestos» tiene un solo tipo a propósito: su regla de seguridad se lee con la familia a la vista, antes de elegirlo.
  if (f === "repuestos") assert.equal(n, 1, `la familia «${f}» tiene un solo tipo: tiene ${n} tarjetas`);
  else assert.ok(n >= 2 && n <= 8, `la familia «${f}» se lee de una mirada: tiene ${n} tarjetas`);
  assert.equal(await page.locator(".opcion[data-op] svg").count(), n, `en «${f}», cada tarjeta de tipo lleva su dibujo`);
  tipos += n;
}
assert.ok(tipos >= 30, `entre todas las familias está cada tipo de objeto, hay ${tipos}`);
await page.click('.familias [data-seccion="mesas"]');
assert.ok(await page.locator('.opcion[data-op="mesa-centro"]').count() && await page.locator('.opcion[data-op="mesa-terraza"]').count(),
  "una mesa no es una sola cosa: está la de centro y la de terraza");
await page.click('.familias [data-seccion="guardar"]');
await page.click('.opcion[data-op="repisa"]');
assert.match(await page.textContent(".frase"), /una repisa/, "la frase dice lo elegido");
// Al sacar el puntero de las tarjetas para apretar «Sigue», la explicación vuelve a lo elegido con una espera corta. Si el
// clic llega antes, esa explicación es del paso que se deja y no puede aparecer en el paso nuevo.
await page.hover('.opcion[data-op="estante"]');
await page.click("#mesa-sigue");
await page.waitForTimeout(250);
assert.doesNotMatch(await explica(), /estante/i, "al seguir, la explicación es la del paso nuevo y no la del tipo que se miraba");

// El estilo va antes que el material, porque de los dos sale qué material conviene. El dibujo de cada estilo es el tipo
// de objeto elegido con ese estilo: cambiar el tipo cambia los dibujos.
await page.waitForSelector('.opcion[data-op="industrial"] svg');
const dibujoEstilo = () => page.$eval('.opcion[data-op="industrial"] svg', (x) => x.innerHTML);
const enRepisa = await dibujoEstilo();
const delEstilo = await mirar("industrial", "repisa");
assert.match(delEstilo, /una repisa con este estilo/, "la explicación dice que la muestra es una repisa");
// Un estilo no es un nombre: al mirarlo se lee qué le pone a lo elegido, y que eso va escrito en el pedido.
assert.match(delEstilo, /Lo que le pone a una repisa/i, "el estilo dice qué le pone a este tipo de objeto");
assert.match(delEstilo, /Esquinas[\s\S]*\d+ (a \d+ )?mm/i, "con sus medidas, no solo con adjetivos");
assert.match(delEstilo, /van escritas, con sus medidas, en el pedido a tu IA/, "y que esas reglas van en el pedido");
assert.doesNotMatch(await page.textContent(".mesa-opciones"), /Patas /, "en una repisa, las tarjetas de estilo no hablan de patas");
await page.click('.frase [data-ir="tipo"]');
await page.click('.familias [data-seccion="asientos"]');
await page.click('.opcion[data-op="silla"]');
await page.click('.frase [data-ir="estilo"]');
await page.waitForSelector('.opcion[data-op="industrial"] svg');
assert.notEqual(await dibujoEstilo(), enRepisa, "con otro tipo de objeto, los estilos se dibujan sobre ese tipo");
await page.click('.frase [data-ir="tipo"]');
await page.click('.familias [data-seccion="guardar"]');
await page.click('.opcion[data-op="repisa"]');
await page.click('.frase [data-ir="estilo"]');
assert.equal(await dibujoEstilo(), enRepisa, "y al volver a la repisa, vuelven sus dibujos");
await page.click('.opcion[data-op="industrial"]');
await capturar(page, "11-mesa-estilo-es");
await page.click("#mesa-sigue");

// El material: la demo tiene cosas anotadas en el taller, así que parte usándolas. Comprando la plancha, cada material se
// explica al pasar el puntero, con la fresa que elige el motor.
await page.waitForSelector(".de-donde");
assert.equal(await page.getAttribute('[data-con="tengo"]', "aria-pressed"), "true", "con cosas en el taller, parte usándolas");
assert.ok(await page.locator(".tengo-fila").count() >= 2, "se ve lo que hay en el taller");
await page.click('[data-con="plancha"]');
await page.waitForSelector('.opcion[data-op="acrilico"]');
// Talla sugiere el material y el grueso para lo elegido (el tipo dice para qué es; el estilo, cómo se ve), y lo dice con
// su porqué. Es una sugerencia: se toma con un botón o se elige otra cosa.
const sugiere = await page.textContent(".sugerencia");
assert.match(sugiere, /Para una repisa de estilo industrial, Talla sugiere [a-záéíóúñ ]+ de \d+ mm/i, `la sugerencia nombra lo elegido, el material y el grueso: ${sugiere}`);
// Con otra cosa elegida, la sugerencia trae su botón; al apretarlo queda elegido lo sugerido y la mesa lo dice.
await page.click('.opcion[data-op="acrilico"]');
await page.waitForSelector("#usar-sugerido");
assert.ok(await page.locator(".aviso-ojo").count() >= 1, "un material que no es lo usual para una repisa se avisa, sin prohibirlo");
await page.click("#usar-sugerido");
await page.waitForSelector(".sugerencia .marca.si");
const sugerido = await estado(() => { const n = window.Talla._pruebas.E.nuevo; return [n.material, n.grueso]; });
assert.ok(sugerido[0] !== "acrilico" && sugerido[1] >= 9, `«Usa lo sugerido» deja elegidos el material y el grueso: ${sugerido}`);
assert.ok(sugiere.toLowerCase().includes(`de ${sugerido[1]} mm`), `y son los que decía la sugerencia: ${sugerido} en «${sugiere}»`);
assert.equal(await page.locator(".aviso-ojo").count(), 0, "con lo sugerido no hay nada de qué avisar");
const enMdf = await mirar("mdf", "MDF");
const enAcrilico = await mirar("acrilico", "Acrílico");
assert.notEqual(enMdf, enAcrilico, "la explicación cambia con la tarjeta que se mira");
assert.match(enAcrilico, /rpm/, "la explicación del material trae los números de la fresa");
await page.click('.opcion[data-op="terciado"]');
await page.click("#mesa-sigue");

// La unión: quien no sabe qué es un «encaje a presión» lo lee, y lo ve, antes de elegirlo.
await page.waitForSelector('.opcion[data-op="encaje-a-presion"]');
assert.match(await mirar("encaje-a-presion", "ranura"), /Firmeza \d de 3/, "la unión dice cuánto aguanta");
assert.equal(await page.locator(".opcion[data-op] svg").count(), await page.locator(".opcion[data-op]").count(), "cada unión lleva su dibujo");
await page.click("#mesa-sigue");

// El pedido: sin escribir nada, «Diséñalo» está prendido y manda la frase que se ve en pantalla.
await page.waitForSelector("#pedido");
assert.equal(await page.inputValue("#pedido"), "", "el cuadro parte vacío");
assert.ok(await page.locator("#disenar").isEnabled(), "sin texto, «Diséñalo» igual está prendido: lo elegido ya es un pedido");
assert.match(await page.textContent(".mesa .aviso-vista"), /no hay IA/, "antes de apretar, la vista previa dice que aquí no hay IA");
await disenar(page);
await page.waitForFunction(() => window.Talla._pruebas.E.pensando);
// La espera se tiene que VER. Con un recuadro chico en una esquina y el botón apagado, quien apretó «Diséñalo» creyó que no
// había pasado nada. Por eso se mide: en grande, a la vista, con el botón latiendo y con la barra de arriba diciéndolo.
const espera = await estado(() => {
  const caja = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { y: r.top, w: r.width, h: r.height }; };
  const boton = document.querySelector("#disenar");
  return { panel: caja(".trabajando"), boton: boton.textContent.trim(), late: boton.classList.contains("anda"),
    opaco: getComputedStyle(boton).opacity, barra: caja(".ocupada"), ancho: innerWidth, alto: innerHeight };
});
assert.ok(espera.panel, "mientras se espera, la mesa muestra que está trabajando");
assert.ok(espera.panel.w >= espera.ancho * 0.6 && espera.panel.h >= 220, "y lo muestra en grande, no en un recuadro");
assert.ok(espera.panel.y >= 0 && espera.panel.y < espera.alto - 120, "a la vista, sin tener que desplazar");
assert.equal(espera.boton, "Diseñando…", "el botón dice que está diseñando");
assert.ok(espera.late && espera.opaco === "1", "y no queda apagado: late");
assert.ok(espera.barra && espera.barra.w > 0, "la barra de arriba también lo dice, desde cualquier pantalla");
assert.match(await page.textContent(".trabajando"), /ejemplo/i, "en la vista previa, la espera dice que viene un ejemplo");
assert.match(await page.textContent("#lleva"), /\d:\d\d/, "y se ve cuánto lleva");
await page.waitForSelector(".propuesta");
await page.waitForFunction(() => /Llegó/.test(document.getElementById("toast").textContent));
assert.equal(await page.locator(".ocupada").count(), 0, "cuando llega, la espera se apaga y se avisa que llegó");
const pedido = await estado(() => window.Talla._pruebas.pedido());
assert.match(pedido.texto, /^Quiero una repisa de estilo industrial, de terciado de \d+ mm, con caja y espiga\.$/, "sin texto, va la frase de la mesa");
assert.deepEqual([pedido.tipo, pedido.estilo, pedido.material, pedido.union], ["repisa", "industrial", "terciado", "caja-y-espiga"],
  "y lo elegido va aparte, como datos");
assert.ok(pedido.fresa && pedido.superficie, "con la fresa que eligió el motor y la superficie de corte");
assert.equal(pedido.tengo, undefined, "comprando la plancha no se manda lo que hay en el taller");
assert.match(await page.textContent(".propuesta"), /vista previa/, "la vista previa dice que el diseño es un ejemplo y no lo pedido");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);

// Con texto, va el texto de la persona; y usando lo que hay en el taller, va la lista.
await page.click("#abrir-nuevo");
await page.waitForSelector(".mesa .opcion");
for (let i = 0; i < 4; i++) await page.click("#mesa-sigue");
await page.fill("#pedido", "Para el pasillo, de 60 cm");
await disenar(page);
await page.waitForSelector(".propuesta");
const conTexto = await estado(() => window.Talla._pruebas.pedido());
assert.equal(conTexto.texto, "Para el pasillo, de 60 cm", "con texto, va lo que escribió la persona");
assert.ok(JSON.parse(conTexto.tengo).length >= 2, "usando lo que hay en el taller, va la lista");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);

// Varios materiales: una lámpara con la base de terciado y la pantalla de acrílico. El otro material se suma en el paso del
// material, la frase de arriba lo dice, Talla dice con qué fresa se corta y lo que pasa entre los dos, y el pedido lo lleva
// como datos: con su fresa y con los encajes que no tienen fresa.
await page.click("#abrir-nuevo");
await page.waitForSelector(".mesa .opcion");
await page.click('.frase [data-ir="material"]');
await page.click('[data-con="plancha"]');
await page.click('.opcion[data-op="terciado"]');
await page.click('[data-grueso="15"]');
assert.equal(await page.locator(".otro-material").count(), 0, "un proyecto parte con un solo material");
await page.click("#otro-suma");
await page.waitForSelector('[data-otro-material="0"]');
assert.equal(await page.evaluate(() => document.activeElement.dataset.otroMaterial), "0", "al sumar otro, el foco queda en su material");
assert.match(await page.textContent(".frase"), /, de terciado de 15 mm, .*\. Lleva también acrílico de 5 mm\.$/, "la frase dice el otro material");
await page.fill('[data-otro-para="0"]', "la pantalla");
await page.keyboard.press("Tab");
await page.waitForFunction(() => /para la pantalla\.$/.test(document.querySelector(".frase").textContent));
assert.match(await page.textContent(".otro-material"), /Talla lo corta con una fresa/, "cada material dice con qué fresa se corta");
await page.click('.frase [data-ir="union"]');
await page.click('.opcion[data-op="cola-de-milano"]');
assert.match(await page.textContent(".mesa-opciones"), /La cola de milano une piezas del mismo grueso\. Elige otra unión/,
  "el paso de la unión dice por qué no va, y se puede seguir para cambiarla o cambiar un grueso");
assert.ok(await page.locator("#mesa-sigue").isEnabled(), "«Siguiente» no queda apagado sin decir por qué");
await page.click('.frase [data-ir="material"]');
assert.match(await page.textContent(".otros-materiales"), /la cola de milano une piezas del mismo grueso, y terciado mide 15 mm y acrílico, 5 mm\./i,
  "lo que no se puede entre dos materiales se dice ahí mismo, con los números");
for (let i = 0; i < 3 && !(await page.locator("#pedido").count()); i++) await page.click("#mesa-sigue");
await page.waitForSelector("#pedido");
assert.ok(await page.locator("#disenar").isDisabled(), "con la cola de milano entre dos gruesos no se pide: el formato no lo deja");
assert.match(await page.textContent(".mesa-opciones"), /La cola de milano une piezas del mismo grueso\. Elige otra unión/, "y la mesa dice por qué");
await page.click('.frase [data-ir="union"]');
await page.click('.opcion[data-op="encaje-a-presion"]');
await page.click('.frase [data-ir="material"]');
assert.match(await page.textContent(".otros-materiales"), /A presión, una espiga de terciado en una caja de acrílico/, "a presión, avisa que la madera raja el acrílico");
for (let i = 0; i < 3 && !(await page.locator("#pedido").count()); i++) await page.click("#mesa-sigue");
await page.waitForSelector("#pedido");
assert.ok(await page.locator("#disenar").isEnabled(), "con una unión que les va, se pide");
assert.match(await page.textContent("#explica-texto"), /Terciado de 15 mm, acrílico de 5 mm/, "el pedido dice los dos materiales");
await disenar(page);
await page.waitForSelector(".propuesta");
const conDos = await estado(() => window.Talla._pruebas.pedido());
assert.match(conDos.texto, /\. Lleva también acrílico de 5 mm para la pantalla\.$/, "sin texto, la frase lleva el otro material");
assert.deepEqual([conDos.material, conDos.grueso], ["terciado", "15"], "el material de arriba va como siempre");
const mats = JSON.parse(conDos.materiales);
assert.equal(mats.otros.length, 1, "y el otro va aparte, como datos");
assert.deepEqual([mats.otros[0].material, mats.otros[0].grueso, mats.otros[0].para], ["acrilico", 5, "la pantalla"], "con su grueso y para qué es");
assert.ok(mats.otros[0].fresa && mats.otros[0].pasada > 0, "con la fresa que eligió el motor para él");
assert.ok(Array.isArray(mats.noEntran), "y la lista de los encajes que no tienen fresa");
assert.ok(conDos.materiales.length <= 2000, "dentro del tope de app.json");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);

// Antes de diseñar, tu IA pregunta lo que le falta: cómo se para, dónde va la luz. Una lámpara de mesa llegó con patas porque
// nadie le preguntó a la persona. Lo respondido va al pedido, con sus palabras; sin preguntas, el diseño parte de una.
await page.click("#abrir-nuevo");
await page.waitForSelector(".mesa .opcion");
for (let i = 0; i < 4; i++) await page.click("#mesa-sigue");
await page.fill("#pedido", "Para el velador");
await page.evaluate(() => { document.getElementById("disenar").click(); window.Talla._pruebas.callar(); });
assert.match(await page.textContent(".preguntas"), /Tu IA lee tu pedido/, "mientras lee, lo dice");
assert.ok(await page.locator("#disenar").isDisabled(), "y no se pide dos veces");
assert.equal(await page.evaluate(() => window.Talla._pruebas.E.pensando), false, "preguntar no es diseñar todavía");
const pidio = await page.evaluate(() => window.Talla._pruebas.ultimasPreguntas());
assert.equal(pidio.accion, "recetaPreguntas");
assert.equal(pidio.texto, "Para el velador");
assert.ok(pidio.tipo && pidio.material && pidio.union && pidio.grueso, "con lo elegido, como datos");
assert.equal(pidio.fresa, undefined, "sin la fresa: de eso no se pregunta");
await page.evaluate(() => window.Talla.recetaPreguntadas({ ok: true, preguntas: [
  { pregunta: "¿Cómo se para? <b>ojo</b>", opciones: ["Sobre una base", "Sobre tres patas"] }, { pregunta: "¿Dónde va la luz?", opciones: [] }] }));
await page.waitForSelector("#preguntas-sigue");
assert.equal(await page.locator(".preguntas legend").count(), 2);
assert.equal(await page.locator(".preguntas legend b").count(), 0, "lo que pregunta la IA se muestra como texto");
assert.equal(await page.locator(".preguntas .aviso-vista").count(), 0, "unas preguntas de tu IA no dicen que son de ejemplo");
await page.click('[data-preg="0"][data-opcion="1"]');
await page.fill('[data-preg-texto="0"]', "bien abiertas");
await page.click('[data-preg="0"][data-opcion="0"]');
assert.equal(await page.getAttribute('[data-preg="0"][data-opcion="0"]', "aria-pressed"), "true", "se elige una opción por pregunta");
assert.equal(await page.getAttribute('[data-preg="0"][data-opcion="1"]', "aria-pressed"), "false");
assert.equal(await page.inputValue('[data-preg-texto="0"]'), "bien abiertas", "lo escrito no se pierde al elegir");
await page.fill('[data-preg-texto="1"]', "Hacia abajo");
await page.click("#preguntas-sigue");
await page.waitForSelector(".propuesta");
assert.equal((await estado(() => window.Talla._pruebas.pedido())).texto,
  "Para el velador\n\nLo que respondí a tus preguntas:\n- ¿Cómo se para? <b>ojo</b> Sobre una base. bien abiertas\n- ¿Dónde va la luz? Hacia abajo",
  "lo respondido va al pedido, con las palabras de la persona");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
// Si a tu IA no le falta nada, el diseño parte de una, con lo escrito.
await page.click("#abrir-nuevo");
await page.waitForSelector(".mesa .opcion");
for (let i = 0; i < 4; i++) await page.click("#mesa-sigue");
await page.fill("#pedido", "Redonda, sobre una base de 15 cm");
await page.evaluate(() => { document.getElementById("disenar").click(); window.Talla._pruebas.callar(); });
await page.evaluate(() => window.Talla.recetaPreguntadas({ ok: true, preguntas: [] }));
await page.waitForSelector(".propuesta");
assert.equal((await estado(() => window.Talla._pruebas.pedido())).texto, "Redonda, sobre una base de 15 cm", "sin preguntas, va lo escrito");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);

// Un pedido que no llega a ser diseño queda escrito en la mesa: un aviso que se va a los segundos no basta.
await page.click("#abrir-nuevo");
await page.waitForSelector(".mesa .opcion");
for (let i = 0; i < 4; i++) await page.click("#mesa-sigue");
await page.evaluate(() => window.Talla.recetaPedida({ ok: false, error: "En la vista previa no hay IA." }));
assert.match(await page.textContent(".mesa .problemas"), /No salió ningún diseño[\s\S]*no hay IA/, "lo que falló queda escrito en la mesa");
assert.ok(await page.locator("#disenar").isEnabled(), "y se puede volver a pedir");
await page.click("#cancelar-nuevo");
await page.waitForSelector(".ficha h2");

// En el taller, con un proyecto a la vista, se conversa: sin texto no se pregunta nada, pero se dice y el cursor queda en el cuadro.
await page.fill("#charla-texto", "");
assert.ok(await page.locator("#charla-preguntar").isEnabled(), "el botón del taller no se apaga en silencio");
await page.click("#charla-preguntar");
await page.waitForFunction(() => /Escribe primero/.test(document.getElementById("toast").textContent));
assert.equal(await estado(() => window.Talla._pruebas.E.charlando), null, "sin texto en el taller no se pregunta nada");
assert.equal(await estado(() => document.activeElement.id), "charla-texto", "y el cursor queda donde hay que escribir");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en la mesa");

await terminar();
