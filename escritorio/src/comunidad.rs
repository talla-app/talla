// El aprendizaje de la comunidad: en qué reglas fallan los diseños de todos (bin/aprendizaje_formato.py). Dos acciones:
//
//   · comunidadTraer: baja el archivo del catálogo público con la pieza «catalogo» (solo raw.githubusercontent.com, sin
//     redirecciones, con huella) y devuelve lo que quedó guardado. Bajar no manda nada de la persona.
//   · comunidadCompartir: abre en el navegador de la persona un formulario de GitHub ya lleno con su aporte. Talla no manda
//     nada sola: lo envía la persona, con su cuenta, después de leerlo.
//
// Las dos corren solo si la persona se conectó en Ajustes (config «comunidad»): eso lo decide la interfaz, y aquí no se
// guarda nada propio. Lo único que sale es «tipo.regla:veces»: el tipo de objeto, la regla y un número.
//
// Y los proyectos de la comunidad (bin/proyecto_formato.py, bin/foto_formato.py), que corren cuando la persona abre la
// galería o publica uno suyo:
//
//   · comunidadProyectos: baja la lista de proyectos publicados (un resumen de cada uno, no la receta entera).
//   · comunidadFotos: la foto chica de hasta 12 proyectos: la guardada si ya se bajó, o la baja.
//   · comunidadBajar: baja un proyecto entero. Queda en la carpeta de datos, donde lo lee bin/receta.py.
//   · comunidadPublicar: abre en el navegador el formulario de GitHub para publicar un proyecto. No lleva nada escrito: el
//     paquete (bin/publicar.py) lo arrastra la persona y lo envía ella, con su cuenta.
//
// Todo lo que se baja pasa por la pieza «catalogo»: solo raw.githubusercontent.com, sin redirecciones, con su huella, y
// validado por Python antes de guardarse. Aquí no hay ningún pedido a la red escrito a mano.
use crate::catalogo::Catalogo;
use crate::pieza::host::Host;
use crate::pieza::procesador::Opciones;
use serde_json::{json, Map, Value};

/// El tipo del catálogo y el único archivo que tiene. Los mismos de app.json → catalogo.tipos y de aprendizaje_formato.ID.
pub const TIPO: &str = "aprendizaje";
pub const ID: &str = "reglas";
/// El repo público del catálogo. El mismo de app.json → catalogo.repo (pruebas/test_app.py los compara).
pub const REPO: &str = "talla-app/talla-catalogo";
/// El formulario de GitHub que recibe un aporte, y el campo que se llena. Los mismos del repo del catálogo.
pub const FORMULARIO: &str = "aprendizaje.yml";
pub const CAMPO: &str = "cuentas";
/// Los proyectos publicados y sus fotos: los tipos del catálogo (app.json → catalogo.tipos) y el formulario para publicar.
pub const PROYECTOS: &str = "proyectos";
pub const FOTOS: &str = "fotos";
pub const FORMULARIO_PROYECTO: &str = "proyecto.yml";
/// Cuántas fotos se piden de una vez, a lo más. El mismo tope de bin/comunidad.py (MAX_IDS).
pub const MAX_FOTOS: usize = 12;
/// Topes de un aporte. Los mismos de bin/aprendizaje_formato.py (MAX_PARES, MAX_TEXTO).
pub const MAX_PARES: usize = 80;
pub const MAX_TEXTO: usize = 4400;

fn es_nombre(x: &str) -> bool {
    let b = x.as_bytes();
    !b.is_empty()
        && b.len() <= 24
        && b[0].is_ascii_lowercase()
        && b[b.len() - 1].is_ascii_lowercase()
        && b.iter().all(|c| c.is_ascii_lowercase() || *c == b'-')
}

fn es_par(x: &str) -> bool {
    let Some((nombres, veces)) = x.split_once(':') else { return false };
    let Some((tipo, regla)) = nombres.split_once('.') else { return false };
    es_nombre(tipo) && es_nombre(regla) && !veces.is_empty() && veces.len() <= 4 && veces.bytes().all(|c| c.is_ascii_digit()) && veces.bytes().any(|c| c != b'0')
}

/// ¿Es un aporte? «tipo.regla:veces» separados por comas, sin espacios ni nada más. La misma forma que revisa el host con
/// el patrón de app.json; aquí se revisa de nuevo, porque de esto sale una dirección.
pub fn es_aporte(x: &str) -> bool {
    !x.is_empty() && x.len() <= MAX_TEXTO && x.split(',').count() <= MAX_PARES && x.split(',').all(es_par)
}

/// La dirección del formulario, ya lleno. None si el aporte no es un aporte. Se escribe letra por letra: lo único que un
/// aporte puede traer son minúsculas, números, guiones, puntos, dos puntos y comas.
pub fn enlace(cuentas: &str) -> Option<String> {
    if !es_aporte(cuentas) {
        return None;
    }
    let mut q = String::with_capacity(cuentas.len() + 16);
    for c in cuentas.chars() {
        match c {
            ':' => q.push_str("%3A"),
            ',' => q.push_str("%2C"),
            _ => q.push(c),
        }
    }
    Some(format!("https://github.com/{REPO}/issues/new?template={FORMULARIO}&title=Aprendizaje&{CAMPO}={q}"))
}

/// La acción `comunidadCompartir`: abre el formulario en el navegador. Responde `{ok}`; lo que se abrió lo envía la persona.
pub fn compartir(d: &Map<String, Value>) -> Value {
    let cuentas = d.get("cuentas").and_then(Value::as_str).unwrap_or("");
    json!({"ok": enlace(cuentas).is_some_and(|u| crate::pieza::sistema::abrir_enlace(&u))})
}

/// El id de algo del catálogo: minúsculas y números, en palabras separadas por un guion, hasta 60. El mismo patrón de la
/// pieza «catalogo» y de bin/foto_formato.py (ID).
pub fn es_id(x: &str) -> bool {
    !x.is_empty() && x.len() <= 60 && x.split('-').all(|p| !p.is_empty() && p.bytes().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit()))
}

/// La dirección del formulario para publicar un proyecto. Es fija: no lleva nada de la persona.
pub fn enlace_proyecto() -> String {
    format!("https://github.com/{REPO}/issues/new?template={FORMULARIO_PROYECTO}")
}

/// La acción `comunidadPublicar`: abre ese formulario en el navegador. Responde `{ok}`.
pub fn publicar() -> Value {
    json!({"ok": crate::pieza::sistema::abrir_enlace(&enlace_proyecto())})
}

fn python(h: &Host, script: &str, orden: &str, entrada: Value) -> Value {
    h.procesador.con_entrada(script, &[orden.to_string()], entrada, Opciones { limite: Some(30), ..Default::default() })
}

fn ids_de(lista: Option<&Value>) -> Vec<String> {
    lista.and_then(Value::as_array).map(|l| l.iter().filter_map(|e| e.get("id").and_then(Value::as_str)).filter(|x| es_id(x)).map(String::from).collect()).unwrap_or_default()
}

/// La acción `comunidadProyectos`: la lista de lo publicado. `{ok, conectado, proyectos, bajados}`: sin conexión,
/// `proyectos` es la última lista que se bajó (o `ok` es false si nunca se bajó ninguna). `bajados` son los que ya están en
/// el computador de la persona.
pub fn proyectos(cat: &Catalogo, h: &Host) -> Value {
    let l = cat.listar(h, PROYECTOS);
    let ok = l.get("ok") == Some(&Value::Bool(true));
    let conectado = ok && l.get("sin_conexion") != Some(&Value::Bool(true));
    if conectado {
        // El índice de las fotos queda listo: de ahí salen la ruta y la huella de cada foto que se baje después.
        let _ = cat.listar(h, FOTOS);
    }
    let g = python(h, "catalogo.py", "listar", json!({"tipo": PROYECTOS}));
    // Sin lista, la interfaz distingue «no hay conexión» de «la lista no está» por el código de la pieza.
    let codigo = if ok { Value::Null } else { l.get("codigo").cloned().unwrap_or(Value::Null) };
    json!({"ok": ok, "conectado": conectado, "codigo": codigo, "proyectos": l.get(PROYECTOS).cloned().unwrap_or_else(|| json!([])), "bajados": ids_de(g.get(PROYECTOS))})
}

/// La acción `comunidadFotos`: las fotos chicas de esos proyectos, `{ok, fotos: {id: jpeg en base64}}`. Primero las que ya
/// están guardadas; las que faltan se bajan (con su huella) y Python las valida antes de guardarlas. La que no se pudo
/// bajar no viene, y la interfaz muestra el dibujo del proyecto en su lugar.
pub fn fotos(cat: &Catalogo, h: &Host, d: &Value) -> Value {
    let ids: Vec<String> = d.get("ids").and_then(Value::as_array).map(|l| l.iter().filter_map(Value::as_str).filter(|x| es_id(x)).take(MAX_FOTOS).map(String::from).collect()).unwrap_or_default();
    let mut r = python(h, "comunidad.py", "fotos", json!({"ids": ids})).get("fotos").and_then(Value::as_object).cloned().unwrap_or_default();
    for id in &ids {
        if r.contains_key(id) {
            continue;
        }
        let b = cat.descargar(h, FOTOS, id);
        if let Some(jpeg) = b.get("item").and_then(|i| i.get("jpeg")).and_then(Value::as_str) {
            r.insert(id.clone(), json!(jpeg));
        }
    }
    json!({"ok": true, "fotos": r})
}

/// La acción `comunidadBajar`: baja un proyecto de la lista. `{ok, id}`, y si no se pudo, `codigo` dice por qué
/// (`sin_conexion`, `danado`, `no_esta`, `no_valido`).
pub fn bajar(cat: &Catalogo, h: &Host, d: &Value) -> Value {
    let id = d.get("id").and_then(Value::as_str).unwrap_or("");
    if !es_id(id) {
        return json!({"ok": false, "id": "", "codigo": "no_valido"});
    }
    let b = cat.descargar(h, PROYECTOS, id);
    let ok = b.get("ok") == Some(&Value::Bool(true));
    if ok {
        // La foto queda en el disco junto con el proyecto: se ve también sin conexión. Si no baja, el proyecto sirve igual.
        let _ = fotos(cat, h, &json!({"ids": [id]}));
    }
    json!({"ok": ok, "id": id, "codigo": b.get("codigo").cloned().unwrap_or(Value::Null)})
}

fn el_de_reglas(lista: Option<&Value>) -> Option<Value> {
    lista?.as_array()?.iter().find(|e| e.get("id").and_then(Value::as_str) == Some(ID)).cloned()
}

/// La acción `comunidadTraer`: baja lo de la comunidad y devuelve lo guardado, que es lo que usa el pedido a la IA.
/// `{ok, conectado, datos}`: sin conexión, `datos` es lo de la última vez (o null si nunca se bajó nada).
pub fn traer(cat: &Catalogo, h: &Host) -> Value {
    let l = cat.listar(h, TIPO);
    let conectado = l.get("ok") == Some(&Value::Bool(true)) && l.get("sin_conexion") != Some(&Value::Bool(true));
    if conectado && el_de_reglas(l.get(TIPO)).is_some() {
        let _ = cat.descargar(h, TIPO, ID);
    }
    // Lo que quedó en el disco (lo de recién o lo de la última vez), leído y validado por Python: nunca lo que llegó por la red.
    let g = h.procesador.con_entrada("catalogo.py", &["listar".to_string()], json!({"tipo": TIPO}), Opciones { limite: Some(30), ..Default::default() });
    json!({"ok": true, "conectado": conectado, "datos": el_de_reglas(g.get(TIPO))})
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn el_formulario_para_publicar_no_lleva_nada_de_la_persona() {
        assert_eq!(enlace_proyecto(), "https://github.com/talla-app/talla-catalogo/issues/new?template=proyecto.yml");
    }

    #[test]
    fn el_id_de_algo_del_catalogo() {
        for bueno in ["silla", "silla-de-ana", "banco-2", "a1-b2"] {
            assert!(es_id(bueno), "{bueno}");
        }
        let largo = "a".repeat(61);
        for malo in ["", "-silla", "silla-", "silla--de", "Silla", "silla de ana", "../silla", "silla.json", "sílla", "silla/x", largo.as_str()] {
            assert!(!es_id(malo), "{malo}");
        }
    }

    #[test]
    fn un_aporte_es_tipo_regla_y_veces_y_nada_mas() {
        for bueno in ["banco.no-aguanta:1", "lampara-techo.fresa-no-entra:3,banco.no-aguanta:12", "a.b:9999"] {
            assert!(es_aporte(bueno), "{bueno}");
        }
        for malo in [
            "", "banco", "banco.no-aguanta", "banco.no-aguanta:", "banco.no-aguanta:0", "banco.no-aguanta:12345", "Banco.no-aguanta:1",
            "banco.no aguanta:1", "banco.no-aguanta:1,", ",banco.no-aguanta:1", "banco.no-aguanta:1 ", "-banco.x:1", "banco-.x:1",
            "banco.x:1&title=otro", "banco.x:1#a", "banco.x:1/../..", "banco.x:1\n", "bañco.x:1", "banco..x:1", "banco.x.y:1",
        ] {
            assert!(!es_aporte(malo), "{malo:?}");
        }
        assert!(!es_aporte(&"a.b:1,".repeat(MAX_PARES + 1).trim_end_matches(',').to_string()), "más pares de los que caben");
        assert!(es_aporte(&"a.b:1,".repeat(MAX_PARES).trim_end_matches(',').to_string()));
    }

    #[test]
    fn el_enlace_va_al_formulario_del_catalogo_y_no_a_otro_lado() {
        let u = enlace("lampara-techo.fresa-no-entra:3,banco.no-aguanta:1").unwrap();
        assert_eq!(u, "https://github.com/talla-app/talla-catalogo/issues/new?template=aprendizaje.yml&title=Aprendizaje&cuentas=lampara-techo.fresa-no-entra%3A3%2Cbanco.no-aguanta%3A1");
        let leida = url::Url::parse(&u).unwrap();
        assert_eq!(leida.host_str(), Some("github.com"));
        assert_eq!(leida.path(), "/talla-app/talla-catalogo/issues/new");
        let campo = leida.query_pairs().find(|(k, _)| k == CAMPO).map(|(_, v)| v.into_owned());
        assert_eq!(campo.as_deref(), Some("lampara-techo.fresa-no-entra:3,banco.no-aguanta:1"), "lo que se lee es lo que se mandó");
        assert_eq!(leida.query_pairs().count(), 3, "plantilla, título y cuentas: nada más");
        assert_eq!(enlace("banco.x:1&body=hola"), None);
        assert_eq!(enlace(""), None);
    }

    #[test]
    fn sin_un_aporte_no_se_abre_nada() {
        let mut d = Map::new();
        assert_eq!(compartir(&d), json!({"ok": false}));
        d.insert("cuentas".into(), json!("https://ejemplo.cl"));
        assert_eq!(compartir(&d), json!({"ok": false}));
        d.insert("cuentas".into(), json!(42));
        assert_eq!(compartir(&d), json!({"ok": false}));
    }

    #[test]
    fn de_la_lista_sale_solo_el_archivo_de_reglas() {
        let l = json!([{"id": "otro", "aportes": 1}, {"id": "reglas", "aportes": 7}]);
        assert_eq!(el_de_reglas(Some(&l)).unwrap()["aportes"], 7);
        assert_eq!(el_de_reglas(Some(&json!([{"id": "otro"}]))), None);
        assert_eq!(el_de_reglas(Some(&json!("reglas"))), None);
        assert_eq!(el_de_reglas(None), None);
    }
}
