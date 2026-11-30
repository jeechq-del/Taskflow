// Nombres que se muestran en pantalla para cada estado que maneja el backend
const ESTADOS = {
    TODO: "Por hacer",
    IN_PROGRESS: "En proceso",
    REVIEW: "Revisión",
    DONE: "Hecho",
};

class TaskManager {
    // apiClient se puede reemplazar en las pruebas por uno falso
    constructor(apiClient = api) {
        this.api = apiClient;
        this.tasks = []; // copia en memoria de lo que devolvió el backend
    }

    getAllTasks() {
        return this.tasks;
    }

    getTasksWithStatus(status) {
        return this.tasks.filter((task) => task.estado === status);
    }

    // Busca en el array la tarea que tenga ese id
    getTaskById(taskId) {
        return this.tasks.find((task) => task.id === taskId);
    }

    // Trae las tareas desde la base de datos (GET), con filtros opcionales
    async loadTasks(filtros = {}) {
        this.tasks = await this.api.getTasks(filtros);
        return this.tasks;
    }

    // Crea la tarea en el backend (POST); el id lo genera la base de datos
    async addTask(task) {
        const nuevaTarea = await this.api.createTask(task);
        this.tasks.push(nuevaTarea);
        return nuevaTarea;
    }

    // Edita todos los datos de una tarea (PUT)
    async editTask(taskId, datos) {
        const actualizada = await this.api.updateTask(taskId, datos);
        this.tasks = this.tasks.map((task) => (task.id === taskId ? actualizada : task));
        return actualizada;
    }

    // Cambia solo el estado de una tarea (PUT con el resto de datos igual)
    async updateTask(taskId, status) {
        const task = this.getTaskById(taskId);
        return this.editTask(taskId, { ...task, estado: status });
    }

    // Cambia la persona asignada de una tarea
    async assignTask(taskId, assignee) {
        const task = this.getTaskById(taskId);
        return this.editTask(taskId, { ...task, asignadoA: assignee });
    }

    // Elimina la tarea en el backend (DELETE) y luego del array
    async deleteTask(taskId) {
        await this.api.deleteTask(taskId);
        this.tasks = this.tasks.filter((task) => task.id !== taskId);
    }

    // Dibuja todas las tarjetas a partir de this.tasks
    render() {
        const contenedor = document.getElementById("listaTareas");
        contenedor.innerHTML = "";

        if (this.tasks.length === 0) {
            const mensaje = hayFiltros() ? "No hay tareas que coincidan con los filtros." : "No hay tareas todavía.";
            contenedor.innerHTML = `<p class="text-center text-muted">${mensaje}</p>`;
            return;
        }

        for (const task of this.tasks) {
            contenedor.append(crearTarjeta(task));
        }
    }
}

const taskManager = new TaskManager();

// Filtros activos de la lista (vacíos = mostrar todo)
const filtros = { estado: "", busqueda: "" };

function hayFiltros() {
    return filtros.estado !== "" || filtros.busqueda !== "";
}

// Después de crear/editar: si hay filtros, pedimos la lista otra vez al backend
// para mostrar solo las tareas que cumplen el filtro
async function refrescarLista() {
    if (hayFiltros()) {
        await cargarTareas();
    } else {
        taskManager.render();
    }
}

// Evita que el texto escrito por el usuario se interprete como HTML
function escaparHtml(texto) {
    const div = document.createElement("div");
    div.textContent = texto ?? "";
    return div.innerHTML;
}

// Campo del backend → id del input en el formulario
const CAMPOS_API = {
    name: "nombre",
    description: "descripcion",
    assignedTo: "asignadoA",
    dueDate: "fechaEntrega",
    status: "estado",
};

function validateTaskForm() {
    const nombre = document.getElementById("nombre").value.trim();
    const descripcion = document.getElementById("descripcion").value.trim();
    const asignadoA = document.getElementById("asignadoA").value.trim();
    const fechaEntrega = document.getElementById("fechaEntrega").value.trim();
    const estado = document.getElementById("estado").value;

    // clave = id del input, valor = mensaje de error
    const errores = {};

    if (nombre.length <= 4) {
        errores.nombre = "El nombre de la tarea debe tener más de 4 caracteres.";
    }

    if (descripcion.length <= 15) {
        errores.descripcion = "La descripción debe tener más de 15 caracteres.";
    }

    if (asignadoA.length <= 8) {
        errores.asignadoA = "El campo 'Asignado a' debe tener más de 8 caracteres.";
    }

    if (fechaEntrega === "") {
        errores.fechaEntrega = "Debes elegir una fecha de entrega.";
    }

    if (estado === "") {
        errores.estado = "Debes seleccionar un estado.";
    }

    mostrarErrores(Object.values(errores));
    marcarCamposInvalidos(errores);

    return Object.keys(errores).length === 0;
}

// Pinta en rojo cada input con error y escribe el mensaje debajo
function marcarCamposInvalidos(erroresPorCampo) {
    limpiarCamposInvalidos();
    for (const [idCampo, mensaje] of Object.entries(erroresPorCampo)) {
        const input = document.getElementById(idCampo);
        const mensajeDebajo = document.getElementById(`error-${idCampo}`);
        if (input) {
            input.classList.add("is-invalid");
        }
        if (mensajeDebajo) {
            mensajeDebajo.textContent = mensaje;
        }
    }
}

function limpiarCamposInvalidos() {
    document.querySelectorAll("#formTarea .is-invalid").forEach((input) => {
        input.classList.remove("is-invalid");
    });
}

// Notificación flotante. tipo: "success" (verde) o "danger" (rojo)
function mostrarToast(mensaje, tipo = "success") {
    const contenedor = document.getElementById("contenedorToasts");
    if (!contenedor) {
        return;
    }
    const toast = document.createElement("div");
    toast.className = `toast align-items-center text-bg-${tipo} border-0`;
    toast.setAttribute("role", "alert");
    toast.setAttribute("aria-live", "assertive");
    toast.innerHTML = `
        <div class="d-flex">
          <div class="toast-body">${escaparHtml(mensaje)}</div>
          <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button>
        </div>
    `;
    contenedor.append(toast);
    toast.addEventListener("hidden.bs.toast", () => toast.remove());
    new bootstrap.Toast(toast, { delay: 4000 }).show();
}

// Desactiva un botón mientras esperamos al servidor
function ponerCargando(boton, cargando, textoCargando = "Guardando...") {
    if (!boton) {
        return;
    }
    if (cargando) {
        boton.dataset.textoOriginal = boton.textContent;
        boton.disabled = true;
        boton.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span>${textoCargando}`;
    } else {
        boton.disabled = false;
        boton.textContent = boton.dataset.textoOriginal;
    }
}

function mostrarErrores(errores) {
    const cajaErrores = document.getElementById("errores");

    if (errores.length === 0) {
        cajaErrores.classList.add("d-none");
        cajaErrores.innerHTML = "";
        return;
    }

    cajaErrores.innerHTML =
        "<ul class='mb-0'>" +
        errores.map((error) => `<li>${escaparHtml(error)}</li>`).join("") +
        "</ul>";

    cajaErrores.classList.remove("d-none");
}

// Muestra el error que devolvió la API (o la falta de conexión)
function mostrarErrorApi(error) {
    const fieldErrors = error.fieldErrors || {};

    // 400 con errores por campo: los mostramos debajo de cada input y en la caja roja
    if (Object.keys(fieldErrors).length > 0) {
        const erroresPorCampo = {};
        for (const [campoApi, mensaje] of Object.entries(fieldErrors)) {
            erroresPorCampo[CAMPOS_API[campoApi] || campoApi] = mensaje;
        }
        marcarCamposInvalidos(erroresPorCampo);
        mostrarErrores(Object.values(fieldErrors));
    }

    mostrarToast(error.message, "danger");

    // 404: la tarea ya no existe en el servidor, volvemos a traer la lista real
    if (error.status === 404) {
        cargarTareas();
    }
}

function crearTarjeta(task) {
    const tarjeta = document.createElement("div");
    tarjeta.className = "col-md-4";
    let botonCompletar = "";
    if (task.estado !== "DONE") {
        botonCompletar = `<button class="btn btn-success btn-sm btn-completar">Marcar como hecha</button>`;
    }
    tarjeta.innerHTML = `
        <div class="card h-100 shadow-sm" data-estado="${escaparHtml(task.estado)}" data-id="${task.id}">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-start mb-2">
              <h5 class="card-title mb-0">${escaparHtml(task.nombre)}</h5>
              <span class="badge bg-dark">${escaparHtml(ESTADOS[task.estado] || task.estado)}</span>
            </div>
            <p class="card-text text-secondary">${escaparHtml(task.descripcion)}</p>
            <p class="mb-1">👤 <strong>Asignado a:</strong> ${escaparHtml(task.asignadoA)}</p>
            <p class="mb-0">📅 <strong>Entrega:</strong> ${escaparHtml(task.fechaDeEntrega)}</p>
          </div>
          <div class="card-footer bg-transparent d-flex justify-content-between align-items-center">
            <small class="text-muted">ID: ${task.id}</small>
            ${botonCompletar}
            <button class="btn btn-outline-danger btn-sm btn-eliminar">Eliminar</button>
          </div>
        </div>
    `;
    return tarjeta;
}

// null = estamos creando; un número = estamos editando la tarea con ese id
let idEditando = null;

// Pone el formulario otra vez en modo "Guardar"
function salirModoEdicion() {
    idEditando = null;
    document.getElementById("btnGuardar").textContent = "Guardar tarea";
    document.getElementById("formTarea").reset();
}

function leerFormulario() {
    return {
        nombre: document.getElementById("nombre").value.trim(),
        descripcion: document.getElementById("descripcion").value.trim(),
        asignadoA: document.getElementById("asignadoA").value.trim(),
        fechaDeEntrega: document.getElementById("fechaEntrega").value,
        estado: document.getElementById("estado").value,
    };
}

async function guardarTarea(event) {
    event.preventDefault();
    if (!validateTaskForm()) {
        return;
    }

    const btnGuardar = document.getElementById("btnGuardar");
    const creando = idEditando === null;
    ponerCargando(btnGuardar, true);

    try {
        if (creando) {
            await taskManager.addTask(leerFormulario()); // POST
        } else {
            await taskManager.editTask(idEditando, leerFormulario()); // PUT
        }
        // Solo llegamos aquí si el backend respondió con éxito
        ponerCargando(btnGuardar, false);
        salirModoEdicion();
        await refrescarLista();
        mostrarToast(creando ? "Tarea creada correctamente." : "Tarea actualizada correctamente.");
    } catch (error) {
        ponerCargando(btnGuardar, false);
        mostrarErrorApi(error);
    }
}

async function clicEnLista(event) {
    const card = event.target.closest(".card");
    if (!card) {
        return;
    }
    const id = Number(card.dataset.id); // id que viene de la base de datos
    const boton = event.target.closest("button");

    try {
        // Botón verde: marcar como hecha (PUT)
        if (boton && boton.classList.contains("btn-completar")) {
            ponerCargando(boton, true, "Guardando...");
            await taskManager.updateTask(id, "DONE");
            await refrescarLista();
            mostrarToast("Tarea marcada como hecha.");
            return;
        }

        // Botón rojo: eliminar (DELETE)
        if (boton && boton.classList.contains("btn-eliminar")) {
            ponerCargando(boton, true, "Eliminando...");
            await taskManager.deleteTask(id);
            taskManager.render();
            // Si borramos la tarea que estábamos editando, limpiamos el formulario
            if (idEditando === id) {
                salirModoEdicion();
            }
            mostrarToast("Tarea eliminada.");
            return;
        }
    } catch (error) {
        ponerCargando(boton, false);
        mostrarErrorApi(error);
        return;
    }

    // Clic en la tarjeta → cargar sus datos en el formulario
    const tarea = taskManager.getTaskById(id);
    document.getElementById("nombre").value = tarea.nombre;
    document.getElementById("descripcion").value = tarea.descripcion;
    document.getElementById("asignadoA").value = tarea.asignadoA;
    document.getElementById("fechaEntrega").value = tarea.fechaDeEntrega;
    document.getElementById("estado").value = tarea.estado;

    idEditando = id;
    document.getElementById("btnGuardar").textContent = "Actualizar";
    mostrarErrores([]);
    limpiarCamposInvalidos();
    window.scrollTo({ top: 0, behavior: "smooth" }); // subir al formulario
}

async function cargarTareas() {
    const contenedor = document.getElementById("listaTareas");
    contenedor.innerHTML = `
        <div class="text-center text-muted">
          <span class="spinner-border spinner-border-sm me-2"></span>Cargando tareas...
        </div>`;

    try {
        await taskManager.loadTasks(filtros); // GET
        taskManager.render();
    } catch (error) {
        // Por ejemplo, el backend está apagado: lo mostramos en lugar de la lista
        contenedor.innerHTML = `
            <div class="col-12">
              <div class="alert alert-warning d-flex justify-content-between align-items-center mb-0">
                <span>⚠️ ${escaparHtml(error.message)}</span>
                <button id="btnReintentar" class="btn btn-sm btn-outline-dark">Reintentar</button>
              </div>
            </div>`;
        document.getElementById("btnReintentar").addEventListener("click", cargarTareas);
        mostrarToast(error.message, "danger");
    }
}

function iniciarApp() {
    // Sin sesión no se puede ver la lista: vamos al login
    const sesion = obtenerSesion();
    if (!sesion) {
        window.location.href = "login.html";
        return;
    }
    document.getElementById("nombreUsuario").textContent = sesion.fullName;
    document.getElementById("btnCerrarSesion").addEventListener("click", cerrarSesion);

    document.getElementById("formTarea").addEventListener("submit", guardarTarea);
    // ocultamos los errores al escribir
    document.getElementById("formTarea").addEventListener("input", () => {
        mostrarErrores([]);
        limpiarCamposInvalidos();
    });
    // Filtros: el estado se aplica al cambiar; la búsqueda espera a que dejes de escribir
    let temporizadorBusqueda = null;
    document.getElementById("filtroEstado").addEventListener("change", (event) => {
        filtros.estado = event.target.value;
        cargarTareas();
    });
    document.getElementById("filtroBusqueda").addEventListener("input", (event) => {
        clearTimeout(temporizadorBusqueda);
        temporizadorBusqueda = setTimeout(() => {
            filtros.busqueda = event.target.value.trim();
            cargarTareas();
        }, 400);
    });
    document.getElementById("btnLimpiarFiltros").addEventListener("click", () => {
        clearTimeout(temporizadorBusqueda);
        document.getElementById("filtroEstado").value = "";
        document.getElementById("filtroBusqueda").value = "";
        filtros.estado = "";
        filtros.busqueda = "";
        cargarTareas();
    });

    // un solo addEventListener en #listaTareas para todas las tarjetas
    document.getElementById("listaTareas").addEventListener("click", clicEnLista);
    cargarTareas();
}

// Solo arranca en la página principal (tests.html carga este archivo sin iniciar la app)
document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page === "tareas") {
        iniciarApp();
    }
});
