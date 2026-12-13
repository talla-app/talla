// Talla: la interfaz. La misma en Mac, Windows y Linux (host-tauri, con el WebView del sistema) y en el navegador (vista previa con demo.json).
// La app manda el estado con window.Talla.estado(json); la interfaz pide cosas con host.enviar(accion, datos).
// El 3D es nuestro (ui/motor/): geometria.js arma las piezas en milímetros, armable.js dice si de verdad se pueden armar y
// visor.js las dibuja con WebGL, sin librerías.
//
// Dos pantallas. El TALLER: los proyectos, la escena 3D (que se abre en el aire de a poco, con el nombre de cada pieza) y la
// ficha. Y la MESA de diseño, para un proyecto nuevo: una frase («Quiero una repisa de pino de 18 mm, con caja y espiga…»)
// donde cada palabra subrayada se elige entre tarjetas CON SU DIBUJO, y al lado se explica qué es, cómo queda, qué pide y qué
// ojo hay que tener, ANTES de elegir. Nadie tiene que saber qué es un «encaje a presión» para usar la app: lo ve.
// El código vive en ui/app/, un módulo por área (ui/app/indice.js dice cuáles y en qué orden cargan). Este archivo es
// solo la entrada: carga los módulos y parte.
// Las piezas de interfaz (host.js, i18n.js, tema.*, componentes.*, bienvenida.*) no se editan aquí: ver AGENTS.md → «Piezas».
import { iniciar } from "./app/indice.js";

iniciar();
