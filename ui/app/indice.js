// Talla, la interfaz: el orden en que cargan sus módulos. Cada módulo de esta carpeta importa de aquí lo que usa de los
// demás (`import { E, T } from "./indice.js"`) y nunca de otro módulo directo: así cargan en este orden, uno después de
// otro, aunque se usen entre sí. Lo que un módulo calcula al cargar (un `const` fuera de toda función) puede usar solo lo
// de los módulos de más arriba; dentro de una función se usa lo de cualquiera. Un módulo nuevo se suma aquí.
// pruebas/modulos.mjs revisa que nadie use un nombre de otro módulo sin importarlo, y este orden.
// limites.js va primero y no se edita a mano: lo escribe herramientas/limites.py desde las constantes de bin/ y de app.json.
export * from "./limites.js";
export * from "./base.js";
export * from "./palabras.js";
export * from "./visor.js";
export * from "./pantalla.js";
export * from "./mesa-elegido.js";
export * from "./repuesto-replica.js";
export * from "./mesa.js";
export * from "./referencias.js";
export * from "./taller.js";
export * from "./conversar.js";
export * from "./diseno.js";
export * from "./planos-y-lista.js";
export * from "./creativa.js";
export * from "./comunidad.js";
export * from "./etapas.js";
export * from "./mirada.js";
export * from "./encajes.js";
export * from "./corte.js";
export * from "./precio.js";
export * from "./pdf.js";
export * from "./imprimir3d.js";
export * from "./fotos.js";
export * from "./ficha.js";
export * from "./ajustes.js";
export * from "./pedido.js";
export * from "./eventos.js";
export * from "./respuestas.js";
export * from "./vista-previa.js";
