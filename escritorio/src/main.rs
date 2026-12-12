// Talla: la app nativa (pieza «host-tauri»). Desde aquí es de la app: registra lo propio (acciones que no son un
// script, medios, menús) y deja lo demás al host. Lo que solo corre un script se declara en app.json → acciones.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod pieza;
#[path = "pieza/progreso.rs"]
mod progreso;
#[path = "pieza/catalogo.rs"]
mod catalogo;
#[path = "pieza/actualizaciones.rs"]
mod actualizaciones;
mod comunidad;
mod taller;

use pieza::host::{arrancar, Opciones};
#[allow(unused_imports)]
use std::sync::Arc;

fn main() {
    let op = Opciones {
        global: Some("Talla".into()),
        sitio: Some("https://talla-app.github.io/talla/".into()),
        codigo: Some("https://github.com/talla-app/talla".into()),
        lector_progreso: Some(Arc::new(progreso::Lector)),
        actualizaciones: actualizaciones::Actualizaciones::nuevas("talla-app/talla", "Talla").ok().map(|a| Arc::new(a) as _),
        ..Default::default()
    };
    arrancar(tauri::generate_context!(), op, |host| {
        // Abrir la carpeta del proyecto (el código, su LEEME) o su presupuesto. El id llega validado por el host (app.json)
        // y de nuevo aquí; la ruta la arma taller.rs.
        host.funcion("carpetaAbrir", |d, _| taller::abrir(&d));
        // El aprendizaje de la comunidad, solo si la persona se conectó en Ajustes. Bajarlo no manda nada suyo; compartir
        // abre un formulario de GitHub en su navegador y lo envía ella. Lo que sale lo arma y lo revisa comunidad.rs.
        host.funcion("comunidadCompartir", |d, _| comunidad::compartir(&d));
        // Publicar un proyecto: abre el formulario de GitHub, sin nada escrito. El paquete lo arrastra y lo envía la persona.
        host.funcion("comunidadPublicar", |_d, _| comunidad::publicar());
        if let Ok(cat) = catalogo::Catalogo::nuevo(&host.app.crudo, &format!("Talla/{}", host.version())) {
            let cat = Arc::new(cat);
            let c = cat.clone();
            host.registrar("comunidadTraer", move |_d, h, ctx| {
                h.llamar("comunidadTraida", comunidad::traer(&c, h), ctx.destino());
            });
            // Los proyectos de la comunidad: la lista, las fotos chicas y bajar uno. Corren cuando la persona abre la
            // galería; ninguna manda nada suyo. Lo que llega de la interfaz lo valida comunidad.rs.
            let c = cat.clone();
            host.registrar("comunidadProyectos", move |_d, h, ctx| {
                h.llamar("comunidadProyectosTraidos", comunidad::proyectos(&c, h), ctx.destino());
            });
            let c = cat.clone();
            host.registrar("comunidadFotos", move |d, h, ctx| {
                h.llamar("comunidadFotosTraidas", comunidad::fotos(&c, h, &d), ctx.destino());
            });
            host.registrar("comunidadBajar", move |d, h, ctx| {
                h.llamar("comunidadBajado", comunidad::bajar(&cat, h, &d), ctx.destino());
            });
        }
    });
}
