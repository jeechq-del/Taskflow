// =====================================================
//  PÁGINA DE LOGIN Y REGISTRO
// =====================================================

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Campo del backend → id del input, según el formulario
const CAMPOS_LOGIN = { email: "loginEmail", password: "loginPassword" };
const CAMPOS_REGISTRO = { fullName: "regNombre", email: "regEmail", password: "regPassword" };

function mostrarAlerta(mensaje, tipo = "danger") {
    const alerta = document.getElementById("alertaAuth");
    alerta.className = `alert alert-${tipo}`;
    alerta.textContent = mensaje;
}

function ocultarAlerta() {
    document.getElementById("alertaAuth").className = "alert d-none";
}

function marcarErrores(formulario, erroresPorCampo) {
    formulario.querySelectorAll(".is-invalid").forEach((input) => input.classList.remove("is-invalid"));
    for (const [idCampo, mensaje] of Object.entries(erroresPorCampo)) {
        document.getElementById(idCampo).classList.add("is-invalid");
        document.getElementById(`error-${idCampo}`).textContent = mensaje;
    }
}

// Convierte los errores del backend (email, password...) a ids de inputs
function erroresDelServidor(fieldErrors, mapaCampos) {
    const resultado = {};
    for (const [campo, mensaje] of Object.entries(fieldErrors || {})) {
        if (mapaCampos[campo]) {
            resultado[mapaCampos[campo]] = mensaje;
        }
    }
    return resultado;
}

function cargando(boton, activo, texto) {
    if (activo) {
        boton.dataset.textoOriginal = boton.textContent;
        boton.disabled = true;
        boton.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span>${texto}`;
    } else {
        boton.disabled = false;
        boton.textContent = boton.dataset.textoOriginal;
    }
}

async function enviarLogin(event) {
    event.preventDefault();
    ocultarAlerta();
    const formulario = event.target;
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    const errores = {};
    if (!EMAIL_VALIDO.test(email)) {
        errores.loginEmail = "Escribe un correo válido.";
    }
    if (password === "") {
        errores.loginPassword = "Escribe tu contraseña.";
    }
    marcarErrores(formulario, errores);
    if (Object.keys(errores).length > 0) {
        return;
    }

    const boton = document.getElementById("btnLogin");
    cargando(boton, true, "Ingresando...");
    try {
        await api.login(email, password);
        window.location.href = "index.html";
    } catch (error) {
        cargando(boton, false);
        marcarErrores(formulario, erroresDelServidor(error.fieldErrors, CAMPOS_LOGIN));
        mostrarAlerta(error.message);
    }
}

async function enviarRegistro(event) {
    event.preventDefault();
    ocultarAlerta();
    const formulario = event.target;
    const nombre = document.getElementById("regNombre").value.trim();
    const email = document.getElementById("regEmail").value.trim();
    const password = document.getElementById("regPassword").value;

    const errores = {};
    if (nombre.length < 3) {
        errores.regNombre = "El nombre debe tener al menos 3 caracteres.";
    }
    if (!EMAIL_VALIDO.test(email)) {
        errores.regEmail = "Escribe un correo válido.";
    }
    if (password.length < 6) {
        errores.regPassword = "La contraseña debe tener al menos 6 caracteres.";
    }
    marcarErrores(formulario, errores);
    if (Object.keys(errores).length > 0) {
        return;
    }

    const boton = document.getElementById("btnRegistro");
    cargando(boton, true, "Creando cuenta...");
    try {
        await api.register(nombre, email, password);
        window.location.href = "index.html";
    } catch (error) {
        cargando(boton, false);
        marcarErrores(formulario, erroresDelServidor(error.fieldErrors, CAMPOS_REGISTRO));
        mostrarAlerta(error.message);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    // Si ya hay sesión, no tiene sentido mostrar el login
    if (obtenerToken()) {
        window.location.href = "index.html";
        return;
    }

    if (new URLSearchParams(window.location.search).has("expirada")) {
        mostrarAlerta("Tu sesión expiró. Vuelve a iniciar sesión.", "warning");
    }

    document.getElementById("formLogin").addEventListener("submit", enviarLogin);
    document.getElementById("formRegistro").addEventListener("submit", enviarRegistro);

    // Al cambiar de pestaña, ocultamos el mensaje anterior
    document.querySelectorAll(".auth-tabs [data-bs-toggle='tab']").forEach((tab) => {
        tab.addEventListener("shown.bs.tab", ocultarAlerta);
    });

    // Botón del ojo: mostrar u ocultar la contraseña
    document.querySelectorAll(".btn-ver-password").forEach((boton) => {
        boton.addEventListener("click", () => {
            const input = document.getElementById(boton.dataset.target);
            const mostrar = input.type === "password";
            input.type = mostrar ? "text" : "password";
            boton.querySelector("i").className = mostrar ? "bi bi-eye-slash" : "bi bi-eye";
            boton.setAttribute("aria-label", mostrar ? "Ocultar contraseña" : "Mostrar contraseña");
        });
    });
});
