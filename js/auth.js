// =====================================================
//  SESIÓN DEL USUARIO (token JWT)
//  Se guarda en sessionStorage: dura mientras la pestaña esté abierta.
//  Las tareas NO se guardan aquí, siempre vienen del backend.
// =====================================================

const CLAVE_SESION = "taskflow_sesion";

function guardarSesion(respuestaAuth) {
    const sesion = {
        token: respuestaAuth.token,
        fullName: respuestaAuth.fullName,
        email: respuestaAuth.email,
    };
    sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
}

function obtenerSesion() {
    const texto = sessionStorage.getItem(CLAVE_SESION);
    if (texto === null) {
        return null;
    }
    try {
        return JSON.parse(texto);
    } catch (error) {
        return null;
    }
}

function obtenerToken() {
    const sesion = obtenerSesion();
    return sesion ? sesion.token : null;
}

function borrarSesion() {
    sessionStorage.removeItem(CLAVE_SESION);
}

function cerrarSesion() {
    borrarSesion();
    window.location.href = "login.html";
}
