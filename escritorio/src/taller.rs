// La carpeta del taller: dónde deja Talla lo que la persona se lleva (el código para la máquina, el PDF del proyecto y el
// presupuesto), y cómo se abre con un clic. Aquí no se escribe nada: eso lo hacen bin/codigo.py, bin/hojas.py y
// bin/presupuesto.py, después de revisar.
//
// Lo único que llega de la interfaz es el id del proyecto, y pasa por la misma lista blanca que en Python. La ruta la arma
// este archivo: nunca viene de afuera. Y solo se abren cosas de Talla: la carpeta, el PDF del proyecto, su presupuesto y el
// paquete para publicar el proyecto (que se muestra marcado en la carpeta, para arrastrarlo al formulario). La guía del
// modelo 3D y la de los DXF y SVG se muestran igual: marcadas en la carpeta.
use serde_json::{json, Map, Value};
use std::path::{Path, PathBuf};
use std::time::SystemTime;

/// La carpeta dentro de la casa de la persona. La misma de bin/codigo.py (`nucleo.app()["nombre"]`).
pub const CARPETA: &str = "Talla";
/// El presupuesto, en los dos idiomas en que Talla lo escribe. Los mismos nombres de bin/presupuesto.py.
pub const PRESUPUESTOS: [&str; 2] = ["Presupuesto.pdf", "Quote.pdf"];
/// El PDF del proyecto para el taller, sin precios, en los dos idiomas. Los mismos nombres de bin/hojas.py (ARCHIVO).
pub const PROYECTOS: [&str; 2] = ["Proyecto.pdf", "Project.pdf"];
/// Cómo termina el nombre del paquete para publicar un proyecto: «<id>-talla.zip». El mismo de bin/paquete.py (SUFIJO).
pub const PAQUETE: &str = "-talla.zip";
/// El archivo que explica el orden de los programas. Al abrir la carpeta queda marcado: por ahí se empieza.
pub const GUIAS: [&str; 2] = ["LEEME.txt", "README.txt"];
/// La guía del modelo para imprimir en 3D, en español o en inglés. Los mismos nombres de bin/modelo.py (LEEME).
pub const GUIAS_3D: [&str; 2] = ["LEEME-3D.txt", "README-3D.txt"];
/// La guía de los DXF y SVG, en español o en inglés. Los mismos nombres de bin/vectores.py (LEEME).
pub const GUIAS_VECTORES: [&str; 2] = ["LEEME-DXF.txt", "README-DXF.txt"];

/// El id de un proyecto: minúsculas, números y guiones, hasta 80. El mismo patrón de bin/codigo.py.
pub fn es_id(x: &str) -> bool {
    let b = x.as_bytes();
    !b.is_empty()
        && b.len() <= 80
        && (b[0].is_ascii_lowercase() || b[0].is_ascii_digit())
        && b.iter().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || *c == b'-')
}

/// Dónde vive todo: `<casa>/Talla`, o donde diga TALLA_CARPETA (así la mueven las pruebas) si es una ruta absoluta.
pub fn base(casa: &Path, movida: Option<PathBuf>) -> PathBuf {
    movida.filter(|p| p.is_absolute()).unwrap_or_else(|| casa.join(CARPETA))
}

/// La carpeta de un proyecto, o None si el id no es un id.
pub fn carpeta_de(base: &Path, id: &str) -> Option<PathBuf> {
    es_id(id).then(|| base.join(id))
}

fn archivo_de_verdad(p: &Path) -> bool {
    // symlink_metadata no sigue enlaces: un enlace hacia otro lado no cuenta como archivo de Talla.
    std::fs::symlink_metadata(p).is_ok_and(|m| m.is_file())
}

/// Lo que se muestra al abrir la carpeta: su guía si la hay (queda marcada), o lo primero que tenga. None si no hay nada.
pub fn que_mostrar(carpeta: &Path) -> Option<PathBuf> {
    if !carpeta.is_dir() {
        return None;
    }
    for n in GUIAS.iter().chain(PROYECTOS.iter()).chain(PRESUPUESTOS.iter()) {
        let p = carpeta.join(n);
        if archivo_de_verdad(&p) {
            return Some(p);
        }
    }
    let mut otros: Vec<PathBuf> = std::fs::read_dir(carpeta).ok()?.filter_map(|e| e.ok().map(|e| e.path())).filter(|p| archivo_de_verdad(p)).collect();
    otros.sort();
    otros.into_iter().next()
}

/// El presupuesto de esa carpeta: el más nuevo de los dos nombres, si es un archivo de verdad.
pub fn presupuesto(carpeta: &Path) -> Option<PathBuf> {
    let cuando = |p: &PathBuf| std::fs::symlink_metadata(p).and_then(|m| m.modified()).unwrap_or(SystemTime::UNIX_EPOCH);
    PRESUPUESTOS.iter().map(|n| carpeta.join(n)).filter(|p| archivo_de_verdad(p)).max_by_key(cuando)
}

/// La más nueva de esas guías en esa carpeta, si es un archivo de verdad.
fn guia(carpeta: &Path, nombres: &[&str]) -> Option<PathBuf> {
    let cuando = |p: &PathBuf| std::fs::symlink_metadata(p).and_then(|m| m.modified()).unwrap_or(SystemTime::UNIX_EPOCH);
    nombres.iter().map(|n| carpeta.join(n)).filter(|p| archivo_de_verdad(p)).max_by_key(cuando)
}

/// El PDF del proyecto de esa carpeta: el más nuevo de los dos nombres, si es un archivo de verdad.
pub fn proyecto(carpeta: &Path) -> Option<PathBuf> {
    guia(carpeta, &PROYECTOS)
}

/// La guía del modelo 3D de esa carpeta: la más nueva de los dos nombres, si es un archivo de verdad.
pub fn modelo(carpeta: &Path) -> Option<PathBuf> {
    guia(carpeta, &GUIAS_3D)
}

/// La guía de los DXF y SVG de esa carpeta: la más nueva de los dos nombres, si es un archivo de verdad.
pub fn vectores(carpeta: &Path) -> Option<PathBuf> {
    guia(carpeta, &GUIAS_VECTORES)
}

/// El paquete para publicar ese proyecto, si ya se preparó y es un archivo de verdad.
pub fn paquete(carpeta: &Path, id: &str) -> Option<PathBuf> {
    if !es_id(id) {
        return None;
    }
    Some(carpeta.join(format!("{id}{PAQUETE}"))).filter(|p| archivo_de_verdad(p))
}

/// La acción `carpetaAbrir`: muestra la carpeta del proyecto en el explorador de archivos (con su guía marcada, o con el
/// paquete para publicar marcado), o abre el PDF del proyecto o su presupuesto con el programa de la persona. Responde `{ok, que}`; si no hay
/// nada que abrir, `ok` es false y la interfaz lo dice.
pub fn abrir(d: &Map<String, Value>) -> Value {
    let id = d.get("id").and_then(Value::as_str).unwrap_or("");
    let que = match d.get("que").and_then(Value::as_str) {
        Some("presupuesto") => "presupuesto",
        Some("proyecto") => "proyecto",
        Some("paquete") => "paquete",
        Some("modelo") => "modelo",
        Some("vectores") => "vectores",
        _ => "carpeta",
    };
    let raiz = base(&crate::pieza::enchufe::casa(), std::env::var_os("TALLA_CARPETA").map(PathBuf::from));
    let ok = match carpeta_de(&raiz, id) {
        None => false,
        Some(c) if que == "presupuesto" => presupuesto(&c).is_some_and(|p| opener::open(&p).is_ok()),
        Some(c) if que == "proyecto" => proyecto(&c).is_some_and(|p| opener::open(&p).is_ok()),
        Some(c) if que == "paquete" => paquete(&c, id).is_some_and(|p| crate::pieza::sistema::mostrar_en_carpeta(&p)),
        Some(c) if que == "modelo" => modelo(&c).is_some_and(|p| crate::pieza::sistema::mostrar_en_carpeta(&p)),
        Some(c) if que == "vectores" => vectores(&c).is_some_and(|p| crate::pieza::sistema::mostrar_en_carpeta(&p)),
        Some(c) => que_mostrar(&c).is_some_and(|p| crate::pieza::sistema::mostrar_en_carpeta(&p)),
    };
    json!({"ok": ok, "que": que})
}

#[cfg(test)]
mod pruebas {
    use super::*;
    use std::fs;

    fn temporal(nombre: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("talla-prueba-{}-{nombre}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn el_id_pasa_por_la_lista_blanca() {
        for bueno in ["banco-nordico", "a", "9-patas", &"a".repeat(80)] {
            assert!(es_id(bueno), "{bueno}");
        }
        for malo in ["", "..", "../otro", "a/b", "a\\b", "-parte-con-guion", "Con-Mayuscula", "con espacio", "ñandú", &"a".repeat(81)] {
            assert!(!es_id(malo), "{malo}");
        }
        assert_eq!(carpeta_de(Path::new("/casa/ana/Talla"), "banco"), Some(PathBuf::from("/casa/ana/Talla/banco")));
        assert_eq!(carpeta_de(Path::new("/casa/ana/Talla"), "../banco"), None);
    }

    #[test]
    fn la_base_es_la_casa_salvo_que_la_muevan() {
        let casa = Path::new("/casa/ana");
        assert_eq!(base(casa, None), PathBuf::from("/casa/ana/Talla"));
        // Una ruta absoluta en cualquier sistema: en Windows, «/tmp/prueba» no lo es (le falta la unidad).
        let fuera = std::env::temp_dir().join("prueba");
        assert_eq!(base(casa, Some(fuera.clone())), fuera);
        assert_eq!(base(casa, Some(PathBuf::from("relativa"))), PathBuf::from("/casa/ana/Talla"), "una ruta relativa no mueve nada");
    }

    #[test]
    fn al_abrir_la_carpeta_queda_marcada_la_guia() {
        let d = temporal("guia");
        assert_eq!(que_mostrar(&d.join("no-existe")), None);
        assert_eq!(que_mostrar(&d), None, "una carpeta vacía no tiene nada que mostrar");
        fs::write(d.join("banco-p1-1.nc"), "G21").unwrap();
        assert_eq!(que_mostrar(&d), Some(d.join("banco-p1-1.nc")));
        fs::write(d.join("Presupuesto.pdf"), "%PDF").unwrap();
        assert_eq!(que_mostrar(&d), Some(d.join("Presupuesto.pdf")));
        fs::write(d.join("Proyecto.pdf"), "%PDF").unwrap();
        assert_eq!(que_mostrar(&d), Some(d.join("Proyecto.pdf")), "el PDF del taller va antes que el del cliente");
        fs::write(d.join("LEEME.txt"), "orden").unwrap();
        assert_eq!(que_mostrar(&d), Some(d.join("LEEME.txt")));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn el_presupuesto_es_el_mas_nuevo_y_es_un_archivo() {
        let d = temporal("presupuesto");
        assert_eq!(presupuesto(&d), None);
        fs::write(d.join("otro.pdf"), "%PDF").unwrap();
        assert_eq!(presupuesto(&d), None, "solo los dos nombres que escribe Talla");
        fs::create_dir(d.join("Quote.pdf")).unwrap();
        assert_eq!(presupuesto(&d), None, "una carpeta con ese nombre no es el presupuesto");
        fs::remove_dir(d.join("Quote.pdf")).unwrap();
        fs::write(d.join("Presupuesto.pdf"), "%PDF").unwrap();
        assert_eq!(presupuesto(&d), Some(d.join("Presupuesto.pdf")));
        #[cfg(unix)]
        {
            let fuera = temporal("presupuesto-fuera").join("secreto.pdf");
            fs::write(&fuera, "%PDF").unwrap();
            fs::remove_file(d.join("Presupuesto.pdf")).unwrap();
            std::os::unix::fs::symlink(&fuera, d.join("Presupuesto.pdf")).unwrap();
            assert_eq!(presupuesto(&d), None, "un enlace hacia otro lado no se abre");
            let _ = fs::remove_dir_all(fuera.parent().unwrap());
        }
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn el_pdf_del_proyecto_es_el_mas_nuevo_y_es_un_archivo() {
        let d = temporal("proyecto");
        assert_eq!(proyecto(&d), None);
        fs::write(d.join("Presupuesto.pdf"), "%PDF").unwrap();
        assert_eq!(proyecto(&d), None, "el presupuesto no es el PDF del proyecto");
        fs::create_dir(d.join("Project.pdf")).unwrap();
        assert_eq!(proyecto(&d), None, "una carpeta con ese nombre no es el PDF");
        fs::remove_dir(d.join("Project.pdf")).unwrap();
        fs::write(d.join("Proyecto.pdf"), "%PDF").unwrap();
        assert_eq!(proyecto(&d), Some(d.join("Proyecto.pdf")));
        #[cfg(unix)]
        {
            let fuera = temporal("proyecto-fuera").join("secreto.pdf");
            fs::write(&fuera, "%PDF").unwrap();
            fs::remove_file(d.join("Proyecto.pdf")).unwrap();
            std::os::unix::fs::symlink(&fuera, d.join("Proyecto.pdf")).unwrap();
            assert_eq!(proyecto(&d), None, "un enlace hacia otro lado no se abre");
            let _ = fs::remove_dir_all(fuera.parent().unwrap());
        }
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn el_paquete_es_el_de_ese_proyecto_y_es_un_archivo() {
        let c = temporal("paquete");
        assert_eq!(paquete(&c, "banco-de-ana"), None, "sin preparar no hay nada que mostrar");
        fs::write(c.join("otro-talla.zip"), "x").unwrap();
        fs::create_dir(c.join("silla-talla.zip")).unwrap();
        assert_eq!(paquete(&c, "banco-de-ana"), None, "el paquete de otro proyecto no es el de este");
        assert_eq!(paquete(&c, "silla"), None, "una carpeta con ese nombre no es un paquete");
        fs::write(c.join("banco-de-ana-talla.zip"), "x").unwrap();
        assert_eq!(paquete(&c, "banco-de-ana"), Some(c.join("banco-de-ana-talla.zip")));
        assert_eq!(paquete(&c, "../banco-de-ana"), None);
        assert_eq!(paquete(&c, ""), None);
        let _ = fs::remove_dir_all(&c);
    }

    #[test]
    fn la_guia_del_modelo_3d_es_un_archivo_de_esa_carpeta() {
        let c = temporal("modelo");
        assert_eq!(modelo(&c), None, "sin un modelo guardado no hay nada que mostrar");
        fs::write(c.join("LEEME.txt"), "el orden de los programas").unwrap();
        assert_eq!(modelo(&c), None, "la guía del corte no es la del modelo");
        fs::create_dir(c.join("README-3D.txt")).unwrap();
        assert_eq!(modelo(&c), None, "una carpeta con ese nombre no es una guía");
        fs::write(c.join("LEEME-3D.txt"), "los pasos").unwrap();
        assert_eq!(modelo(&c), Some(c.join("LEEME-3D.txt")));
        let _ = fs::remove_dir_all(&c);
    }

    #[test]
    fn la_guia_de_los_dxf_es_un_archivo_de_esa_carpeta() {
        let c = temporal("vectores");
        assert_eq!(vectores(&c), None, "sin archivos guardados no hay nada que mostrar");
        fs::write(c.join("LEEME.txt"), "el orden de los programas").unwrap();
        fs::write(c.join("LEEME-3D.txt"), "los pasos").unwrap();
        assert_eq!(vectores(&c), None, "la guía del corte y la del modelo no son la de los DXF");
        fs::create_dir(c.join("README-DXF.txt")).unwrap();
        assert_eq!(vectores(&c), None, "una carpeta con ese nombre no es una guía");
        fs::write(c.join("LEEME-DXF.txt"), "las capas").unwrap();
        assert_eq!(vectores(&c), Some(c.join("LEEME-DXF.txt")));
        let _ = fs::remove_dir_all(&c);
    }

    #[test]
    fn un_id_raro_no_abre_nada() {
        let mut d = Map::new();
        d.insert("id".into(), json!("../../etc"));
        assert_eq!(abrir(&d)["ok"], false);
        d.insert("que".into(), json!("presupuesto"));
        assert_eq!(abrir(&d), json!({"ok": false, "que": "presupuesto"}));
        d.insert("que".into(), json!("proyecto"));
        assert_eq!(abrir(&d), json!({"ok": false, "que": "proyecto"}));
        d.insert("que".into(), json!("modelo"));
        assert_eq!(abrir(&d), json!({"ok": false, "que": "modelo"}));
        d.insert("que".into(), json!("vectores"));
        assert_eq!(abrir(&d), json!({"ok": false, "que": "vectores"}));
    }
}
