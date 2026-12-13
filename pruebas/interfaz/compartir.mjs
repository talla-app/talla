// La interfaz de Talla en un navegador de verdad: compartir, con publicar un proyecto con su foto y los proyectos de la comunidad.
//   node pruebas/interfaz.mjs compartir
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  abrir, APP, capturar, CAPTURAS, carpeta, faltantes, fotoDeTelefono, nuevoDeEjemplo, RASTROS, sinDesborde,
  sinEscapes, terminar, UI,
} from "./comun.mjs";

let page;
// ── 13. Compartir: publicar un proyecto con su foto, y los proyectos de la comunidad ─────────────────────────────────────
// Los formatos los mide pruebas/test_app.py. Aquí va la pantalla y el contrato de verdad: la foto que arma el navegador
// (achicada y vuelta a dibujar) pasa por bin/publicar.py como la pasa la app, y el paquete sale sin los datos de la cámara.
const paquete = (p) => p.evaluate((app) => window[app]._pruebas.paquete(), APP);
const aviso = (p, patron) => p.waitForFunction((t) => new RegExp(t).test((document.getElementById("toast") || {}).textContent || ""), patron);
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-publicar-"));
  try {
    page = await abrir("?idioma=es");
    await page.waitForSelector(".ficha h2");
    assert.equal(await page.locator("#publicar").count(), 0, "un proyecto que viene con Talla no se publica: no es de la persona");
    await nuevoDeEjemplo(page, "Un banco para la entrada");
    assert.equal(await page.locator("#publicar").count(), 0, "una propuesta sin guardar tampoco");
    await page.click("#guardar");
    await page.waitForSelector("#publicar");
    assert.ok(await page.locator("#publicar").isEnabled(), "un proyecto propio, guardado y sin nada pendiente, se puede publicar");
    const mia = await page.evaluate((app) => window[app]._pruebas.E.receta, APP);
    // El diálogo: qué se publica, qué no, y la foto primero.
    await page.click("#publicar");
    await page.waitForSelector(".pz-dialogo .publicar");
    const dice = await page.textContent(".pz-dialogo");
    assert.match(dice, /Lo que se publica[\s\S]*El diseño entero[\s\S]*Una foto del proyecto ya hecho/, "dice qué se publica");
    assert.match(dice, /Nada más sale de tu computador: ni tus precios, ni lo que tienes en el taller, ni lo que le escribiste a tu IA/, "y qué no");
    assert.match(dice, /Queda público y a nombre de tu cuenta de GitHub[\s\S]*CC BY 4\.0/, "que queda público, a su nombre, y con qué licencia");
    assert.ok(await page.locator("#publicar-armar").isDisabled(), "sin foto no se arma nada");
    // Lo que no es una foto se dice, y no pasa.
    await page.setInputFiles("#foto", { name: "notas.txt", mimeType: "text/plain", buffer: Buffer.from("no es una foto") });
    await page.waitForSelector(".publicar .aviso-malo");
    assert.match(await page.textContent(".publicar .aviso-malo"), /no es una foto que pueda leer/);
    await page.setInputFiles("#foto", { name: "rota.jpg", mimeType: "image/jpeg", buffer: Buffer.from("esto no es un JPEG de verdad") });
    await page.waitForFunction(() => /No pude usar esa foto/.test((document.querySelector(".publicar .aviso-malo") || {}).textContent || ""));
    assert.ok(await page.locator("#publicar-armar").isDisabled(), "con una foto que no sirve tampoco");
    // Una foto de teléfono: 3000 × 2000, con la ubicación adentro.
    await page.setInputFiles("#foto", await fotoDeTelefono(page, tmp));
    await page.waitForSelector(".foto-vista img", { timeout: 15000 });
    assert.match(await page.textContent(".foto-vista figcaption"), /Así va: 1600 × 1067 px, \d+ KB\. Talla la achicó y le quitó lo que la cámara guarda adentro/,
      "se dice cómo va la foto: achicada y sin los datos de la cámara");
    assert.equal(await page.locator(".publicar .aviso-malo").count(), 0, "y el aviso de la foto anterior se va");
    await capturar(page, "21-publicar-es");
    // El diálogo se queda donde iba: el botón de armar está abajo y su respuesta sale debajo. Antes, al pintar de nuevo, el
    // diálogo volvía al principio y la respuesta quedaba fuera de la vista.
    const bajado = () => page.evaluate(() => Math.round(document.querySelector('.pz-dialogo[aria-labelledby="t-publicar"]').scrollTop));
    await page.evaluate(() => { const d = document.querySelector('.pz-dialogo[aria-labelledby="t-publicar"]'); d.scrollTop = d.scrollHeight; });
    const ibaEn = await bajado();
    assert.ok(ibaEn > 0, "con la foto puesta, el diálogo de publicar no cabe entero (si no, esto no mide nada)");
    assert.ok(await page.locator("#publicar-armar").isEnabled(), "con una foto buena, se puede armar");
    await page.evaluate(() => document.querySelector("#publicar-armar").click());   // el clic de Playwright acomoda el scroll por su cuenta
    await page.waitForSelector(".publicar .aviso-vista");
    assert.equal(await bajado(), ibaEn, "al armar el paquete, el diálogo de publicar se queda donde iba");
    assert.match(await page.textContent(".publicar .aviso-vista"), /En la vista previa no se arma el paquete ni se publica nada/, "la vista previa dice que no armó nada");
    // Lo que salió hacia la app: el id y las dos fotos, ya achicadas y vueltas a dibujar. Nada más.
    const mandado = await paquete(page);
    assert.deepEqual(Object.keys(mandado).sort(), ["foto", "id", "miniatura"], "a la app le llegan el id y las dos fotos, nada más");
    assert.equal(mandado.id, mia.id);
    for (const campo of ["foto", "miniatura"]) {
      const crudo = Buffer.from(mandado[campo], "base64");
      assert.ok(crudo[0] === 0xff && crudo[1] === 0xd8, `${campo}: es un JPEG`);
      for (const rastro of RASTROS) assert.ok(!crudo.includes(rastro), `${campo}: no lleva «${rastro}»`);
    }
    // El contrato de verdad: eso mismo, pasado a bin/publicar.py como lo pasa la app, deja el paquete en la carpeta del proyecto.
    fs.mkdirSync(path.join(tmp, "datos", "recetas"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "datos", "recetas", mia.id + ".json"), JSON.stringify(mia));
    fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(mandado));
    const BIN = path.join(UI, "..", "bin");
    execFileSync("python3", [path.join(BIN, "publicar.py"), "publicar", path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
      { env: { ...process.env, HOME: tmp, TALLA_DATOS: path.join(tmp, "datos") }, timeout: 60000 });
    const salio = JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8"));
    assert.deepEqual([salio.ok, salio.id, salio.archivo], [true, mia.id, mia.id + "-talla.zip"], `la app acepta lo que manda la interfaz (${JSON.stringify(salio)})`);
    const zip = path.join(tmp, "Talla", mia.id, salio.archivo);
    assert.equal(fs.statSync(zip).size, salio.pesa, "y el paquete queda en la carpeta del proyecto");
    // Y el paquete se lee como lo va a leer el catálogo: la receta entera, sin autor, y las dos fotos de su tamaño y limpias.
    const guion = `
import json, sys
sys.path.insert(0, sys.argv[1])
import foto_formato, paquete
p = paquete.leer(open(sys.argv[2], "rb").read())
f = foto_formato.limpiar(p["foto"])
c = foto_formato.limpiar(p["miniatura"], foto_formato.MINIATURA["lado"], foto_formato.MINIATURA["peso"])
rastros = [x.decode() for x in (b"GPS-DE-PRUEBA", b"Exif", b"casa de Ana") if x in p["foto"] or x in p["miniatura"]]
print(json.dumps({"receta": p["receta"], "foto": [f[1], f[2], len(f[0])], "chica": [c[1], c[2], len(c[0])], "rastros": rastros}))`;
    const leido = JSON.parse(execFileSync("python3", ["-c", guion, BIN, zip], { encoding: "utf8", timeout: 60000 }));
    assert.deepEqual(leido.receta, mia, "en el paquete va el proyecto entero, igual al guardado");
    assert.deepEqual(leido.foto.slice(0, 2), [1600, 1067], "la foto grande, achicada a 1600 de lado");
    assert.deepEqual(leido.chica.slice(0, 2), [640, 427], "y la chica, a 640");
    assert.ok(leido.foto[2] <= 450 * 1024 && leido.chica[2] <= 120 * 1024, `las dos caben en su tope (${leido.foto[2]} y ${leido.chica[2]} bytes)`);
    assert.deepEqual(leido.rastros, [], "y ninguna trae la ubicación ni los datos de la cámara");
    if (CAPTURAS) { fs.mkdirSync(CAPTURAS, { recursive: true }); fs.copyFileSync(zip, path.join(CAPTURAS, salio.archivo)); }
    // Lo que responde la app de verdad: el paquete listo, y los pasos que hace la persona.
    await page.evaluate(([app, r]) => window[app].proyectoPublicado(r), [APP, salio]);
    await page.waitForSelector(".pasos-publicar");
    const listo = await page.textContent(".pz-dialogo");
    assert.ok(listo.includes(`El paquete está listo: ${salio.archivo} (${Math.max(1, Math.round(salio.pesa / 1024))} KB)`), "dice cómo se llama el archivo y cuánto pesa");
    assert.match(listo, /Arrastra el paquete al recuadro del formulario[\s\S]*Talla no manda nada sola: lo envías tú\. Una persona del proyecto lo revisa/, "y que lo envía la persona");
    await capturar(page, "22-publicar-listo-es");
    await page.click("#publicar-carpeta");
    assert.deepEqual(await carpeta(page), { id: mia.id, que: "paquete" }, "«Muéstrame el paquete» pide el paquete de ese proyecto");
    await page.click("#publicar-abrir");
    await aviso(page, "En la vista previa no se publica nada");
    await page.evaluate((app) => window[app].comunidadPublicada({ ok: true }), APP);
    await aviso(page, "Se abrió GitHub en tu navegador\\. Arrastra el paquete y envíalo tú");
    await page.evaluate((app) => window[app].carpetaAbierta({ ok: false, que: "paquete" }), APP);
    await aviso(page, "No encontré el paquete");
    // Lo que la app rechaza se dice con sus palabras, y el diálogo vuelve a la foto.
    await page.click(".pz-dialogo [data-pz-cerrar]");
    await page.click("#publicar");
    await page.waitForSelector(".pz-dialogo .publicar");
    await page.evaluate((app) => window[app].proyectoPublicado({ ok: false, error: "Esa foto no sirve.", detalle: "la foto mide demasiado" }), APP);
    await page.waitForFunction(() => /Esa foto no sirve/.test((document.querySelector(".publicar .aviso-malo") || {}).textContent || ""));
    assert.deepEqual(await faltantes(page), [], "textos sin traducir al publicar");
    await sinEscapes(page, "publicar");
    await page.click(".pz-dialogo [data-pz-cerrar]");

    // La galería. Sin haberse conectado, Talla pregunta antes de salir a internet.
    await page.click("#abrir-galeria");
    await page.waitForSelector(".galeria");
    assert.match(await page.textContent(".galeria"), /Talla baja la lista desde un repositorio público de GitHub\. Bajar no manda nada tuyo/, "antes de bajar, se dice de dónde y que no manda nada");
    assert.equal(await page.locator(".obras .obra").count(), 0, "y no se baja nada sin que la persona lo pida");
    await capturar(page, "23-galeria-pregunta-es");
    await page.click("#galeria-traer");
    await page.waitForSelector(".obras .obra");
    const obras = await page.locator(".obras .obra").count();
    assert.ok(obras >= 4, `la galería muestra los proyectos (${obras})`);
    assert.match(await page.textContent(".galeria"), /En la vista previa, estos proyectos son de ejemplo y no traen foto/, "la vista previa dice que son de ejemplo");
    assert.match(await page.textContent(".obras .obra >> nth=0"), /@(ana-perez|matias-soto)/, "cada tarjeta dice quién lo publicó");
    // Los grupos: se ve una familia y el resto se esconde.
    const chips = await page.locator(".galeria [data-familia]").count();
    assert.ok(chips >= 3, "con proyectos de varias familias, se puede elegir cuál mirar");
    await page.click(".galeria [data-familia]:not([data-familia='']) >> nth=0");
    assert.ok(await page.locator(".obras .obra").count() < obras, "al elegir una familia se ven solo las suyas");
    await page.click(".galeria [data-familia='']");
    // Las fotos llegan después y se ponen en su lugar. Lo que no es una foto en base64 no entra a la página.
    const ids = await page.$$eval(".obras .obra", (bs) => bs.map((b) => b.dataset.obra));
    await page.evaluate(([app, a, b, foto]) => window[app].comunidadFotosTraidas({ ok: true, fotos: { [a]: foto, [b]: '"><img src=x onerror=alert(1)>', "No Es Un Id": foto } }), [APP, ids[0], ids[1], mandado.miniatura]);
    assert.match(await page.getAttribute(`.obras [data-obra="${ids[0]}"] img.foto`, "src"), /^data:image\/jpeg;base64,\/9j\//, "la foto que llega se ve en su tarjeta");
    assert.equal(await page.locator(`.obras [data-obra="${ids[1]}"] img`).count(), 0, "y un texto que no es una foto no se pone");
    assert.equal(await page.locator(".obra-grande img.foto").count(), 1, "la foto del que se mira va también en grande");
    await capturar(page, "24-galeria-es");
    // Bajar uno: queda en la lista, con quién lo hizo, y se abre.
    await page.click(`.obras [data-obra="${ids[1]}"]`);
    assert.equal(await page.getAttribute(`.obras [data-obra="${ids[1]}"]`, "aria-pressed"), "true");
    await page.click("#obra-bajar");
    await page.waitForSelector(".de-quien", { timeout: 15000 });
    assert.match(await page.textContent(".de-quien"), /^Diseño de @(ana-perez|matias-soto), de la comunidad de Talla\.$/, "el proyecto bajado dice de quién es");
    assert.equal(await page.locator(".galeria").count(), 0, "y la galería se cierra: se ve el proyecto");
    assert.match(await page.textContent(`.lista [data-receta="${ids[1]}"]`), /@(ana-perez|matias-soto)/, "en la lista también");
    assert.equal(await page.locator("#publicar").count(), 0, "lo que hizo otra persona no se publica de nuevo");
    assert.match(await page.textContent("#eliminar"), /Quita este proyecto/, "se puede quitar de la lista");
    // De vuelta en la galería, ese ya está: se abre, no se baja de nuevo.
    await page.click("#abrir-galeria");
    await page.waitForSelector(".galeria");
    await page.click("#galeria-traer");
    await page.waitForSelector(".obras .obra");
    await page.click(`.obras [data-obra="${ids[1]}"]`);
    assert.match(await page.textContent(`.obras [data-obra="${ids[1]}"]`), /ya lo tienes/, "la tarjeta dice que ya lo tiene");
    assert.equal(await page.locator("#obra-bajar").count(), 0);
    await page.click("#obra-abrir");
    await page.waitForSelector(".de-quien");
    // Quitarlo: se pregunta, y sale de la lista.
    const habiaAntes = await page.evaluate((app) => window[app]._pruebas.E.recetas.length, APP);
    await page.click("#eliminar");
    await page.waitForSelector("[role=alertdialog]");
    assert.match(await page.textContent("[role=alertdialog]"), /Lo puedes bajar de nuevo/, "la pregunta dice que se puede bajar de nuevo");
    await page.click("[data-pz-confirmar=si]");
    await page.waitForFunction(([app, n]) => window[app]._pruebas.E.recetas.length === n - 1 && !window[app]._pruebas.E.eliminando, [APP, habiaAntes]);
    assert.equal(await page.locator(`.lista [data-receta="${ids[1]}"]`).count(), 0, "quitado, ya no está en la lista");
    // Lo que puede responder la app de verdad: sin conexión y sin lista, sin conexión con la última lista, y una lista rara.
    await page.click("#abrir-galeria");
    await page.waitForSelector(".galeria");
    await page.evaluate((app) => window[app].comunidadProyectosTraidos({ ok: false, codigo: "sin_conexion", proyectos: [], bajados: [] }), APP);
    await page.waitForFunction(() => /No pude conectarme, y todavía no hay una lista bajada/.test(document.querySelector(".galeria").textContent));
    await page.evaluate((app) => window[app].comunidadProyectosTraidos({ ok: false, codigo: "indice", proyectos: [], bajados: [] }), APP);
    await page.waitForFunction(() => /No encontré la lista de proyectos/.test(document.querySelector(".galeria").textContent));
    await page.evaluate((app) => window[app].comunidadProyectosTraidos({ ok: true, conectado: true, proyectos: [], bajados: [] }), APP);
    await page.waitForFunction(() => /Todavía no hay proyectos publicados\. El tuyo puede ser el primero/.test(document.querySelector(".galeria").textContent));
    const uno = { formato: 2, id: "silla-de-ana", categoria: "silla", nombre: { es: "<img src=x onerror=alert(1)> Silla" }, descripcion: { es: "Con <b>respaldo</b>." },
      material: { tipo: "terciado", grueso: 15 }, union: "caja-y-espiga", autor: "ana-perez" };
    await page.evaluate(([app, x]) => window[app].comunidadProyectosTraidos({ ok: true, conectado: false, bajados: ["../x", 7],
      proyectos: [x, { ...x, id: "Con Mayúsculas" }, { ...x, id: "sin-cuenta", autor: "Ana <ana@example.com>" }, "una frase", null] }), [APP, uno]);
    await page.waitForSelector(".obras .obra");
    assert.equal(await page.locator(".obras .obra").count(), 1, "de una lista rara se muestra solo lo que tiene forma de proyecto");
    assert.match(await page.textContent(".galeria"), /No pude conectarme\. Esta es la última lista que se bajó/, "sin conexión se ve la última lista, y se dice");
    assert.ok(await page.locator("#obra-bajar").isDisabled(), "pero sin conexión no se baja");
    assert.ok((await page.textContent(".obra-ficha h3")).includes("<img src=x onerror=alert(1)> Silla"), "un nombre con código se lee como texto");
    assert.equal(await page.locator(".galeria img[src=x], .galeria b").count(), 0, "y no se vuelve parte de la página");
    await page.evaluate((app) => window[app].comunidadBajado({ ok: false, id: "silla-de-ana", codigo: "danado" }), APP);
    await aviso(page, "No pude bajar ese proyecto");
    assert.deepEqual(await faltantes(page), [], "textos sin traducir en la galería");
    await page.click("#cerrar-galeria");
    await page.waitForSelector(".ficha h2");
    // Quien ya se conectó a la comunidad en Ajustes eligió salir a internet: la lista se baja al entrar, sin preguntar.
    await page.evaluate((app) => { window[app]._pruebas.E.config.comunidad = true; }, APP);
    await page.click("#abrir-galeria");
    await page.waitForSelector(".obras .obra");
    assert.equal(await page.locator("#galeria-traer").count(), 0, "conectada, no se pregunta de nuevo");
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// En inglés y en un celular: nada en español y nada que se salga a lo ancho, en el diálogo y en la galería.
for (const ancho of [1280, 390]) {
  page = await abrir("?idioma=en", ancho);
  await page.waitForSelector(".ficha h2");
  await nuevoDeEjemplo(page, "A bench");
  await page.click("#guardar");
  await page.waitForSelector("#publicar");
  assert.match(await page.textContent(".zona-publicar"), /Already built it\?[\s\S]*Publish it/, "la invitación a publicar está en inglés");
  await page.click("#publicar");
  await page.waitForSelector(".pz-dialogo .publicar");
  await page.setInputFiles("#foto", path.join(UI, "..", "pruebas", "foto_de_prueba.jpg"));
  await page.waitForSelector(".foto-vista img", { timeout: 15000 });
  assert.match(await page.textContent(".pz-dialogo"), /What gets published[\s\S]*64 × 64 px[\s\S]*Build the package/, "el diálogo está en inglés");
  await sinDesborde(page, `publicar a ${ancho} px`);
  await page.evaluate((app) => window[app].proyectoPublicado({ ok: true, id: window[app]._pruebas.E.publicar.id, archivo: "a-bench-talla.zip", pesa: 251234 }), APP);
  await page.waitForSelector(".pasos-publicar");
  assert.match(await page.textContent(".pz-dialogo"), /The package is ready: a-bench-talla\.zip \(245 KB\)[\s\S]*Open the form/, "y el paquete listo, también");
  assert.ok(await page.$$eval(".pz-dialogo button, .pz-dialogo .pz-boton", (es) => es.every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; })),
    `ningún botón del diálogo queda fuera de la pantalla a ${ancho} px`);
  await sinEscapes(page, `publicar, en inglés, a ${ancho} px`);
  await sinDesborde(page, `el paquete listo a ${ancho} px`);
  await capturar(page, ancho > 600 ? "25-publicar-en" : "26-publicar-390");
  await page.click(".pz-dialogo [data-pz-cerrar]");
  await page.click("#abrir-galeria");
  await page.waitForSelector(".galeria");
  await page.click("#galeria-traer");
  await page.waitForSelector(".obras .obra");
  assert.match(await page.textContent(".galeria"), /Projects people already built[\s\S]*Download it/, "la galería está en inglés");
  assert.match(await page.textContent(".obras"), / by (Ana|Matías)/, "con el nombre de cada proyecto en inglés");
  await page.locator(".obras .obra").nth(2).click();
  await sinEscapes(page, `la galería, en inglés, a ${ancho} px`);
  await sinDesborde(page, `la galería a ${ancho} px`);
  assert.deepEqual(await faltantes(page), [], `textos sin traducir al publicar y en la galería, en inglés, a ${ancho} px`);
  await capturar(page, ancho > 600 ? "27-galeria-en" : "28-galeria-390");
}

await terminar();
