// Talla, la interfaz: los topes y las listas que la interfaz comparte con bin/ y con app.json.
// Este archivo lo escribe herramientas/limites.py desde las constantes de Python y de app.json, que son la fuente.
// No se edita a mano: cambia el número en su fuente y corre `python3 herramientas/limites.py`. La batería revisa que esté al día.

//: Conversar con la IA: lo que la interfaz recorta antes de mandar (bin/receta_charla.py, y recetaConversar en app.json).
export const CHARLA = { texto: 2000, turnos: 12, largo: 40000, receta: 400000, piezas: 20, tengo: 4000 };
//: Las preguntas de la IA antes de diseñar (bin/receta_charla.py y MAX_PEDIDO de bin/receta.py).
export const PREGUNTAS = { cuantas: 3, largo: 200, opciones: 4, opcion: 80, pedido: 2000, respuesta: 300 };
//: La mirada al dibujo: los topes de lo que responde la IA y cuántas fotos de referencia van con la hoja.
export const VISTAZO = { cambios: 5, veo: 600, dice: 200, porque: 300, fotos: 3, largo: 16000 };
//: Las etapas que miran las fotos de referencia (ETAPAS_CON_FOTO de bin/receta.py).
export const FOTO_ETAPAS = ["idea", "formas"];
//: Cuántas fotos de referencia van, a lo más (MAX_FOTOS de bin/receta.py).
export const FOTOS_MAX = 4;
//: Cuántos materiales de más lleva un proyecto, aparte del principal (MAX_MATERIALES de bin/receta_formato.py).
export const MATERIALES_MAX = 3;
//: Lo más que se escribe de para qué es cada material (LARGO_PARA de bin/receta.py).
export const PARA_MATERIAL = 60;
//: La foto de un proyecto que se publica: lado en puntos y peso en bytes (bin/foto_formato.py).
export const FOTO_GRANDE = { lado: 1600, peso: 460800 };
//: Y su foto chica.
export const FOTO_CHICA = { lado: 640, peso: 122880 };
//: Una foto más chica que esto, de lado, no sirve.
export const FOTO_LADO_MIN = 64;
//: El id de un proyecto (bin/foto_formato.py).
export const ID_OBRA = new RegExp("^[a-z0-9]+(?:-[a-z0-9]+)*$");
//: La cuenta de GitHub de quien publicó (bin/proyecto_formato.py).
export const AUTOR = new RegExp("^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$");
//: Una foto como texto: lo que deja pasar el host (proyectoPublicar en app.json).
export const BASE64 = new RegExp("^[A-Za-z0-9+/]+={0,2}$");
//: Cuántas fotos de la galería se piden de una vez (MAX_IDS de bin/comunidad.py; MAX_FOTOS en comunidad.rs).
export const FOTOS_POR_VEZ = 12;
//: Una réplica: el largo de lo que se copia, las medidas que se anotan y entre cuánto y cuánto, en mm (bin/receta_formato.py).
export const REPLICA = { de: 80, medidas: ["alto", "ancho", "fondo", "largo", "diametro", "asiento", "cubierta"], rango: [10, 3000] };
//: El aviso de una réplica publicada: el mismo de la app y del catálogo (bin/proyecto_formato.py).
export const BASADO_EN = "Basado en «{de}». No es el original.";
//: La regla de los repuestos, letra por letra la del pedido a la IA (bin/receta_formato.py).
export const REGLA_REPUESTO = "Nada de lo que dependa la seguridad: frenos, dirección, suspensión, cinturones, anclajes de asiento, ruedas, piezas del motor, gas, electricidad de red, sillas de niños, cascos. De un auto, solo interior y soportes de accesorios, y nada cerca del motor (el acrílico y el PVC se ablandan con el calor).";
//: Un repuesto, para qué es: el largo de cada dato.
export const PARA = { marca: 40, modelo: 60, anio: 12, pieza: 80 };
//: Cómo calza un repuesto: la holgura que sugiere cada ajuste, en mm.
export const AJUSTE = { apretado: 0, justo: 0.2, suelto: 0.5 };
//: Y entre cuánto y cuánto va la holgura, en mm.
export const HOLGURA = [0, 3];
