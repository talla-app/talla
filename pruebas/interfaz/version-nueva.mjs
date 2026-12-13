// La interfaz de Talla en un navegador de verdad: el aviso de una versión nueva en la cabecera, y Ajustes, que se queda donde iba.
//   node pruebas/interfaz.mjs version-nueva
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, APP, capturar, faltantes, sinDesborde, sinEscapes, terminar } from "./comun.mjs";

// ── Hay una versión nueva: se avisa arriba, y Ajustes se queda donde iba ─────────────────────────
// El aviso salía solo al final de Ajustes: quien no abría Ajustes no se enteraba. Y cada botón de Ajustes devolvía el
// diálogo al principio, así que la respuesta de «Buscar actualizaciones» quedaba fuera de la vista. Aquí la prueba hace de
// app: manda «actualizacionRevisada», como el host al abrir y cada seis horas. Se revisa cuándo sale el aviso y cuándo no,
// su texto exacto, que abra Ajustes en «Actualizaciones» con el foco en su botón, que un diálogo que sigue abierto conserve
// su scroll de una pintada a la otra, y el inglés a 390 px.
{
  const NUEVA = { hay: true, version: "0.2.0", notas: "Ahora Talla avisa arriba cuando hay una versión nueva.", texto: "Versión {v}", valores: { v: "0.2.0" } };
  const AL_DIA = { hay: false, version: "", notas: "", texto: "", valores: { v: "" } };
  const llega = (p, r) => p.evaluate(([app, r]) => window[app].actualizacionRevisada(r), [APP, r]);
  const avanza = (p, a) => p.evaluate(([app, a]) => window[app].actualizacionProgreso(a), [APP, a]);
  const trabaja = (p, si) => p.evaluate(([app, si]) => { window[app]._pruebas.E.pensando = si; }, [APP, si]);
  /** Lo que se lee en el aviso: el texto de lo que se ve, sin las mayúsculas del estilo. Sin aviso, null. */
  const aviso = (p) => p.evaluate(() => {
    const b = document.querySelector("#ver-version");
    return b ? [...b.querySelectorAll("span")].filter((s) => getComputedStyle(s).display !== "none").map((s) => s.textContent).join(" | ") : null;
  });
  /** Ajustes: dónde va su scroll, si la fila de «Actualizaciones» se ve entera y qué botón tiene el foco. */
  const ajustes = (p) => p.evaluate(() => {
    const d = document.querySelector('.pz-dialogo[aria-labelledby="t-ajustes"]'), f = d && d.querySelector(".pz-act");
    if (!f) return null;
    const a = d.getBoundingClientRect(), b = f.getBoundingClientRect(), e = document.activeElement;
    return { scroll: Math.round(d.scrollTop), cabe: d.scrollHeight <= d.clientHeight, seVe: b.top >= a.top - 1 && b.bottom <= a.bottom + 1,
      foco: e ? e.getAttribute("data-pz-act") || e.id || e.tagName : "", fila: f.textContent };
  });
  /** Un clic que no mueve nada: el de Playwright trae el botón a la vista, y aquí se mide justo que nada se mueva. */
  const toca = (p, selector) => p.evaluate((s) => document.querySelector(s).click(), selector);
  /** En la cabecera nada se pisa ni se sale: cada cosa termina antes de que empiece la que sigue. */
  const cabecera = async (p, donde) => {
    const cajas = await p.evaluate(() => [...document.querySelectorAll(".barra > *")].filter((e) => getComputedStyle(e).display !== "none")
      .map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; }).concat([[innerWidth, innerWidth]]));
    for (let i = 1; i < cajas.length; i++) assert.ok(cajas[i - 1][1] <= cajas[i][0], `${donde}: en la cabecera algo se pisa o se sale (${JSON.stringify(cajas)})`);
  };

  // 1. Cuándo sale y qué dice.
  let p = await abrir("?idioma=es");
  await p.waitForSelector(".armado li");
  assert.equal(await aviso(p), null, "sin una versión nueva no hay aviso en la cabecera");
  // Al abrir, la versión nueva llega con el estado de la app: la pieza solo la anota, y la dice la pintada que sigue.
  await p.evaluate(([app, r]) => window[app]._pruebas.ui.actualizacionDisponible(r, { pintar: false }), [APP, NUEVA]);
  assert.equal(await aviso(p), null);
  await p.click("#abrir-ajustes");
  await p.waitForSelector("[role=dialog]");
  assert.equal(await aviso(p), "Versión nueva: 0.2.0", "la versión que llegó con el estado se dice en la primera pintada");
  await p.keyboard.press("Escape");
  await p.waitForSelector("[role=dialog]", { state: "detached" });
  await llega(p, AL_DIA);
  assert.equal(await aviso(p), null);
  await llega(p, NUEVA);
  assert.equal(await aviso(p), "Versión nueva: 0.2.0", "con una versión nueva, la cabecera lo dice con su número");
  await cabecera(p, "el aviso a 1280 px");
  await capturar(p, "version-nueva-1-cabecera");
  await llega(p, { ...NUEVA, version: "", texto: "", valores: {} });
  assert.equal(await aviso(p), "Versión nueva", "sin el número, el aviso no deja un hueco");
  await llega(p, NUEVA);
  await trabaja(p, true);
  await llega(p, NUEVA);
  assert.equal(await aviso(p), null, "mientras tu IA trabaja no hay aviso: la app no se puede actualizar ahí");
  await trabaja(p, false);
  await llega(p, NUEVA);
  assert.equal(await aviso(p), "Versión nueva: 0.2.0");

  // 2. Un clic abre Ajustes en «Actualizaciones»: la fila a la vista y el foco en «Actualizar ahora».
  await p.click("#ver-version");
  await p.waitForSelector("[role=dialog]");
  let a = await ajustes(p);
  assert.equal(a.cabe, false, "en esta ventana Ajustes no cabe entero: tiene scroll (si no, esta prueba no mide nada)");
  assert.ok(a.scroll > 0 && a.seVe, `el aviso abre Ajustes en «Actualizaciones», no arriba (scroll ${a.scroll})`);
  assert.equal(a.foco, "instalar", "y el foco queda en «Actualizar ahora»");
  assert.match(a.fila, /Hay una versión nueva de Talla.*Versión 0\.2\.0.*Tus datos no se tocan al actualizar\./s);
  await capturar(p, "version-nueva-2-ajustes");

  // 3. Ajustes se queda donde iba: un botón que vuelve a pintar todo (el tema) no lo devuelve al principio.
  let antes = a.scroll;
  await toca(p, '.pz-dialogo button[data-pz-tema="claro"]');
  await p.waitForSelector('.pz-dialogo button[data-pz-tema="claro"][aria-pressed="true"]');
  a = await ajustes(p);
  assert.equal(a.scroll, antes, "cambiar el tema no mueve Ajustes");
  assert.equal(a.foco, "instalar", "ni le quita el foco al botón donde estaba");
  await capturar(p, "version-nueva-3-claro");
  await toca(p, '.pz-dialogo button[data-pz-tema="oscuro"]');
  await p.waitForSelector('.pz-dialogo button[data-pz-tema="oscuro"][aria-pressed="true"]');
  // Mientras se actualiza, el aviso lo dice; si falla, vuelve a ofrecer la versión.
  await avanza(p, { paso: "1", texto: "Versión {v}", valores: { v: "0.2.0" }, total: 3, pct: 20 });
  assert.equal(await aviso(p), "Actualizando…", "durante la actualización, el aviso dice que está en eso");
  a = await ajustes(p);   // la fila del avance es más baja que la del aviso: el diálogo se acorta, y el scroll llega a su fondo
  assert.ok(a.seVe && a.scroll > 0, `y el avance queda a la vista: Ajustes no saltó al principio (scroll ${a.scroll})`);
  assert.match(a.fila, /Versión 0\.2\.0.*Paso 1 de 3/s);
  await avanza(p, { paso: "error", texto: "", valores: {}, total: 3 });
  assert.equal(await aviso(p), "Versión nueva: 0.2.0", "si la actualización falla, la versión nueva se sigue ofreciendo");
  await p.keyboard.press("Escape");
  await p.waitForSelector("[role=dialog]", { state: "detached" });

  // 4. Al día: «Buscar actualizaciones» responde donde la persona está mirando (la vista previa contesta que no hay nada).
  await llega(p, AL_DIA);
  assert.equal(await aviso(p), null, "ya al día, el aviso se va");
  await p.click("#abrir-ajustes");
  await p.waitForSelector("[role=dialog]");
  assert.equal((await ajustes(p)).scroll, 0, "Ajustes abierto desde su botón parte arriba, como siempre");
  await p.evaluate(() => document.querySelector(".pz-dialogo .pz-act").scrollIntoView({ block: "center" }));
  antes = (await ajustes(p)).scroll;
  assert.ok(antes > 0, "la fila de las actualizaciones está más abajo");
  await toca(p, '.pz-dialogo [data-pz-act="buscar"]');
  await p.waitForFunction(() => /Estás en la última versión/.test(document.querySelector(".pz-dialogo .pz-act").textContent));
  a = await ajustes(p);
  assert.equal(a.scroll, antes, "al buscar actualizaciones, Ajustes se queda donde iba");
  assert.ok(a.seVe, "y la respuesta queda a la vista");
  await p.close();

  // 5. En el primer uso no hay aviso: ni con el idioma solo en la pantalla ni en la bienvenida.
  p = await abrir("?bienvenida");
  await p.waitForSelector(".opciones-idioma");
  await llega(p, NUEVA);
  assert.equal(await aviso(p), null, "antes de elegir el idioma no se avisa nada");
  assert.equal(await p.locator(".barra").count(), 0, "y la app sigue sin pintarse detrás");
  await p.click('[data-bv-idioma="es"]');
  await p.waitForSelector(".pieza-bv:not(.pieza-bv-idioma)");
  await llega(p, NUEVA);
  assert.equal(await aviso(p), null, "en la bienvenida tampoco");
  await p.close();

  // 6. En un celular va sin el número; en inglés, con el teclado, y nada se sale.
  p = await abrir("?idioma=es", 390);
  await p.waitForSelector(".armado li");
  await llega(p, NUEVA);
  assert.equal(await aviso(p), "Versión nueva", "a 390 px el aviso va sin el número");
  await cabecera(p, "el aviso a 390 px");
  await sinDesborde(p, "el aviso a 390 px");
  await p.close();
  p = await abrir("?idioma=en", 390);
  await p.waitForSelector(".armado li");
  await llega(p, NUEVA);
  assert.equal(await aviso(p), "New version", "el aviso, en inglés");
  await cabecera(p, "el aviso en inglés a 390 px");
  await sinDesborde(p, "el aviso en inglés a 390 px");
  await capturar(p, "version-nueva-4-390-en");
  await p.focus("#ver-version");
  await p.keyboard.press("Enter");
  await p.waitForSelector("[role=dialog]");
  a = await ajustes(p);
  assert.ok(a.seVe && a.foco === "instalar", "con el teclado también abre Ajustes en «Actualizaciones»");
  assert.match(a.fila, /There's a new version of Talla.*Version 0\.2\.0/s);
  await sinDesborde(p, "Ajustes abierto desde el aviso, en inglés a 390 px");
  await sinEscapes(p, "el aviso de versión nueva y Ajustes, en inglés");
  assert.deepEqual(await faltantes(p), [], "textos sin traducir en el aviso de versión nueva, en inglés");
  await capturar(p, "version-nueva-5-ajustes-390-en");
  await p.close();
}

await terminar();
