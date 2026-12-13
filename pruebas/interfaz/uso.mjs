// La interfaz de Talla en un navegador de verdad: cómo se usa, con el proyecto terminado y en su lugar.
//   node pruebas/interfaz.mjs uso
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, capturar, faltantes, sinDesborde, sinEscapes, terminar } from "./comun.mjs";

let page;
// ── Cómo se usa: el proyecto terminado y en su lugar, en la ficha y en el 3D ─────────────────────
// ui/motor/uso.js arma lo que el proyecto lleva en uso (la mesa, la pared, una persona, la ampolleta con su cable). Qué
// pone y dónde lo revisa pruebas/uso.mjs. Aquí se revisa la pantalla: la sección de la ficha, el botón del 3D, que la
// receta no cambie, que lo de uso no lleve nombre ni se toque, y que nada quede sin traducir ni se salga a 390 px.
{
  const { casos } = await import("../uso_casos.mjs");
  const sinHoyo = { ...casos()["lampara-sin-hoyo"].receta, nombre: { es: "Lámpara de prueba", en: "Test lamp" },
    descripcion: { es: "Una lámpara de prueba, sin hoyo para el cable.", en: "A test lamp, without a hole for the cable." } };
  const elegir = async (p, id) => {
    await p.click(`.lista [data-receta="${id}"]`);
    await p.waitForFunction((x) => { const E = window.Talla._pruebas.E; return E.receta && E.receta.id === x && !E.cargando; }, id);
  };
  /** La sección «Cómo se usa» de la ficha, un renglón por elemento; las listas, con « · » entre sus líneas. */
  const seccion = (p) => p.evaluate(() => {
    const h = [...document.querySelectorAll(".ficha h3")].find((x) => /^(Cómo se usa|How it is used)$/.test(x.textContent.trim()));
    const ls = [];
    for (let n = h; n && (n === h || n.tagName !== "H3"); n = n.nextElementSibling) {
      ls.push(n.tagName === "UL" ? [...n.children].map((li) => li.textContent.trim()).join(" · ") : n.textContent.replace(/\s+/g, " ").trim());
    }
    return ls.filter(Boolean).join("\n");
  });
  const visto = (p) => p.evaluate(() => { const v = window.Talla._pruebas.visor(); return v ? v.estado() : null; });
  const receta = (p) => p.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta));

  page = await abrir("?idioma=es");
  await page.waitForSelector(".ficha h2");
  await elegir(page, "lampara-de-mesa");
  const gl = !(await page.evaluate(() => window.Talla._pruebas.E.sinGL));
  let s = await seccion(page);
  assert.match(s, /^Cómo se usa\n/, "la ficha de una lámpara trae «Cómo se usa»");
  assert.match(s, /Lo que le falta para usarse\nUna ampolleta LED\. La del dibujo tiene rosca E27 y mide 60 mm de diámetro y 107 mm de largo: si usas otra, mira que quepa\. · Un soquete que ya traiga su cable, su interruptor y su enchufe\. La parte eléctrica no es de Talla\./,
    "la lámpara dice lo que le falta para usarse, y que la parte eléctrica no es de Talla");
  if (gl) {
    assert.match(s, /^Cómo se usa\nMíralo en uso\nTalla dibuja el proyecto terminado y en su lugar, con esto:\nLa mesa o el mueble donde se apoya\. · La ampolleta, con su soquete y su cable\.\n/,
      "la sección dice lo que Talla va a dibujar alrededor de la lámpara");
    assert.match(s, /Lo que se dibuja en uso es una referencia\. No se corta, no está en la lista de compra y ninguna revisión lo mira\.$/);
    assert.equal(await page.getAttribute("#en-uso", "aria-pressed"), "false", "el 3D parte con las piezas solas");
    await page.waitForFunction(() => window.Talla._pruebas.visor() && window.Talla._pruebas.visor().estado().cuerpos > 0);
    const antes = await receta(page), solo = await visto(page);
    assert.equal(solo.deUso, 0, "sin pedirlo, el 3D no lleva nada de uso");
    await page.click("#ver-uso");
    await page.waitForFunction(() => window.Talla._pruebas.E.uso && window.Talla._pruebas.visor().estado().deUso > 0);
    const uso = await visto(page);
    // La mesa, el soquete, las diez rodajas de la ampolleta, el cable y el enchufe.
    assert.equal(uso.deUso, 14, `en uso, la lámpara de ejemplo lleva sus 14 cuerpos (lleva ${uso.deUso})`);
    assert.equal(uso.cuerpos - uso.deUso, solo.cuerpos, "las piezas del proyecto son las mismas");
    assert.ok(uso.caja[2] < solo.caja[2] - 20, "el encuadre toma la mesa donde se apoya");
    assert.equal(await receta(page), antes, "mirarlo en uso no cambia la receta");
    assert.equal(await page.textContent("#ver-uso"), "Deja solo las piezas");
    assert.equal(await page.getAttribute("#ver-uso", "aria-pressed"), "true");
    assert.equal(await page.getAttribute("#en-uso", "aria-pressed"), "true", "el botón del 3D dice lo mismo que el de la ficha");
    await page.waitForTimeout(250);
    const nombres = await page.evaluate(() => window.Talla._pruebas.visor().rotulos().map((r) => String(r.pieza)));
    assert.ok(nombres.length > 0 && nombres.every((n) => !n.startsWith("uso-")), "lo de uso no lleva nombre sobre el 3D");
    await capturar(page, "35-en-uso-lampara");
    // Abrirlo en el aire y mirar un paso del armado, con lo de uso puesto: no se rompe nada y la receta sigue igual.
    await page.click("#explotar");
    await page.waitForTimeout(300);
    await page.click(".armado .paso");
    await page.waitForFunction(() => window.Talla._pruebas.E.paso === 1);
    assert.equal(await receta(page), antes, "abrirlo en uso no cambia la receta");
    // Al cambiar de proyecto se sigue mirando en uso: la repisa, colgada en su pared y con libros.
    await elegir(page, "repisa-con-barra");
    await page.waitForFunction(() => window.Talla._pruebas.visor().estado().deUso > 1);
    s = await seccion(page);
    assert.match(s, /Deja solo las piezas\n[^\n]+\nLa pared donde va fijo\. · Libros\.\nLo que le falta para usarse\nTornillos y tarugos para tu tipo de pared: no es lo mismo el hormigón que un tabique\./,
      "la repisa dice su pared, sus libros y cómo se fija");
    const repisa = await visto(page);
    assert.ok(repisa.caja[2] < 1 && repisa.caja[5] > 400, "la repisa se dibuja colgada: la pared va del suelo hasta arriba de ella");
    assert.ok(!(await receta(page)).includes("uso-"), "nada de uso queda en la receta");
    await capturar(page, "36-en-uso-repisa");
    // Con el botón del 3D se vuelve a las piezas solas.
    await elegir(page, "banco-nordico");
    await page.waitForFunction(() => window.Talla._pruebas.visor().estado().deUso === 2);
    assert.match(await seccion(page), /Una persona de 1,70 m, para ver el tamaño\./, "el banco lleva a alguien sentado");
    await capturar(page, "37-en-uso-banco");
    await page.click("#en-uso");
    await page.waitForFunction(() => !window.Talla._pruebas.E.uso && window.Talla._pruebas.visor().estado().deUso === 0);
    assert.equal(await page.textContent("#ver-uso"), "Míralo en uso");
    await page.click("#en-uso");
    await page.waitForFunction(() => window.Talla._pruebas.E.uso);
  } else {
    assert.equal(await page.locator("#ver-uso").count(), 0, "sin 3D no se ofrece mirarlo en uso");
    assert.equal(await page.locator("#en-uso").count(), 0);
  }
  // De un letrero Talla no sabe dónde va: ni sección, ni botón, ni nada dibujado.
  await elegir(page, "numero-casa");
  assert.equal(await seccion(page), "", "un letrero no lleva «Cómo se usa»");
  assert.equal(await page.locator("#en-uso").count(), 0, "ni el botón del 3D");
  if (gl) assert.equal((await visto(page)).deUso, 0, "y el 3D queda con las piezas solas");
  // Una lámpara sin hoyo para el cable: la ampolleta se dibuja donde cabe, y se dice.
  await page.evaluate((r) => window.Talla.recetaLista({ ok: true, receta: r }), sinHoyo);
  await page.waitForFunction(() => window.Talla._pruebas.E.receta.id === "caso-lampara-sin-hoyo");
  s = await seccion(page);
  assert.match(s, /Este diseño no trae un hoyo para el cable: Talla dibujó la ampolleta donde cabe\. Mira dónde se sujeta el soquete y por dónde sale el cable\./,
    "una lámpara sin hoyo para el cable lo dice en la ficha");
  await sinEscapes(page, "«Cómo se usa»");
  await page.close();

  // En inglés y en un celular: todo traducido y nada se sale.
  page = await abrir("?idioma=en", 390);
  await page.waitForSelector(".ficha h2");
  await elegir(page, "lampara-de-mesa");
  s = await seccion(page);
  assert.match(s, /^How it is used\n/, "«Cómo se usa», en inglés");
  assert.match(s, /What it still needs to be used\nAn LED bulb\. The one in the drawing has an E27 base and measures 60 mm in diameter and 107 mm in length: if you use another one, check that it fits\. · A socket that already comes with its cable, its switch and its plug\. The electrical part is not Talla's\./);
  if (gl) {
    assert.match(s, /See it in use\nTalla draws the finished project in its place, with this:\nThe table or the cabinet it stands on\. · The bulb, with its socket and its cable\./);
    await page.click("#ver-uso");
    await page.waitForFunction(() => window.Talla._pruebas.E.uso);
    assert.equal(await page.textContent("#ver-uso"), "Show only the parts");
    assert.equal((await page.textContent("#en-uso")).trim(), "In use");
    assert.match(await seccion(page), /What is drawn in use is a reference\. It is not cut, it is not in the shopping list and no check looks at it\.$/);
  }
  await elegir(page, "repisa-con-barra");
  assert.match(await seccion(page), /Screws and wall plugs for your type of wall: concrete is not the same as a partition wall\./);
  await page.evaluate((r) => window.Talla.recetaLista({ ok: true, receta: r }), sinHoyo);
  await page.waitForFunction(() => window.Talla._pruebas.E.receta.id === "caso-lampara-sin-hoyo");
  assert.match(await seccion(page), /This design has no hole for the cable: Talla drew the bulb where it fits\. Check where the socket is held and where the cable comes out\./);
  await sinDesborde(page, "«Cómo se usa» a 390 px");
  await sinEscapes(page, "«Cómo se usa», en inglés");
  assert.deepEqual(await faltantes(page), [], "textos sin traducir en «Cómo se usa»");
  await page.locator("#ver-uso, .uso-lista").first().scrollIntoViewIfNeeded();
  await capturar(page, "38-en-uso-390");
  await page.close();
}

await terminar();
