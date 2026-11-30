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

    // Dibuja el tablero: una columna por estado con sus tarjetas
    render() {
        const contenedor = document.getElementById("listaTareas");
        // Si se filtra por un estado, solo mostramos esa columna
        const estadosVisibles = filtros.estado ? [filtros.estado] : Object.keys(ESTADOS);

        contenedor.classList.toggle("board--single", estadosVisibles.length === 1);
        contenedor.innerHTML = "";
        for (const estado of estadosVisibles) {
            contenedor.append(crearColumna(estado, this.getTasksWithStatus(estado)));
        }
        actualizarResumen(this.tasks);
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


// =====================================================
//  AYUDAS VISUALES (fechas, iniciales, colores)
// =====================================================

const COLORES_AVATAR = ["#7c3aed", "#2563eb", "#0e7490", "#047857", "#b45309", "#be185d", "#4338ca"];

// "Jennyfer Choque" → "JC"
function obtenerIniciales(nombre) {
    const palabras = (nombre || "").trim().split(/\s+/).filter(Boolean);
    const iniciales = palabras.slice(0, 2).map((palabra) => palabra[0].toUpperCase());
    return iniciales.join("") || "?";
}

// El mismo nombre siempre tiene el mismo color
function colorAvatar(nombre) {
    let suma = 0;
    for (const letra of nombre || "") {
        suma += letra.charCodeAt(0);
    }
    return COLORES_AVATAR[suma % COLORES_AVATAR.length];
}

function hoyIso() {
    const hoy = new Date();
    const mes = String(hoy.getMonth() + 1).padStart(2, "0");
    const dia = String(hoy.getDate()).padStart(2, "0");
    return `${hoy.getFullYear()}-${mes}-${dia}`;
}

// "2026-12-05" → "5 dic" (o "5 dic 2027" si es de otro año)
function formatearFecha(fechaIso) {
    if (!fechaIso) {
        return "";
    }
    const [anio, mes, dia] = fechaIso.split("-").map(Number);
    const fecha = new Date(anio, mes - 1, dia);
    const opciones = { day: "numeric", month: "short" };
    if (anio !== new Date().getFullYear()) {
        opciones.year = "numeric";
    }
    return fecha.toLocaleDateString("es-PE", opciones).replace(".", "");
}

// Devuelve "is-overdue" (vencida), "is-today" (vence hoy) o "" según la fecha
function claseFecha(task) {
    if (task.estado === "DONE" || !task.fechaDeEntrega) {
        return "";
    }
    const hoy = hoyIso();
    if (task.fechaDeEntrega < hoy) {
        return "is-overdue";
    }
    return task.fechaDeEntrega === hoy ? "is-today" : "";
}

// =====================================================
//  DIBUJO DEL TABLERO
// =====================================================

function crearColumna(estado, tareas) {
    const columna = document.createElement("section");
    columna.className = "board-column";
    columna.dataset.estado = estado;
    columna.setAttribute("aria-label", `Columna ${ESTADOS[estado]}`);

    const vacio = hayFiltros()
        ? `<div class="column-empty"><i class="bi bi-search"></i>Sin resultados</div>`
        : `<div class="column-empty"><i class="bi bi-inbox"></i>Sin tareas<small>Arrastra una tarjeta aquí o usa +</small></div>`;

    columna.innerHTML = `
        <header class="column-header">
          <span class="status-dot"></span>
          <h2>${ESTADOS[estado]}</h2>
          <span class="column-count">${tareas.length}</span>
          <button class="column-add" type="button" data-estado="${estado}" aria-label="Agregar tarea en ${ESTADOS[estado]}">
            <i class="bi bi-plus-lg"></i>
          </button>
        </header>
        <div class="column-body" data-estado="${estado}"></div>
    `;

    const cuerpo = columna.querySelector(".column-body");
    if (tareas.length === 0) {
        cuerpo.innerHTML = vacio;
    }
    for (const task of tareas) {
        cuerpo.append(crearTarjeta(task));
    }
    return columna;
}

function crearTarjeta(task) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "task-card";
    tarjeta.dataset.id = task.id;
    tarjeta.dataset.estado = task.estado;
    tarjeta.draggable = true;
    tarjeta.tabIndex = 0;
    tarjeta.setAttribute("aria-label", `Tarea: ${task.nombre}. Enter para editar.`);

    const hecha = task.estado === "DONE";
    const claseDeFecha = claseFecha(task);
    const textoFecha = claseDeFecha === "is-overdue" ? "Vencida · " : claseDeFecha === "is-today" ? "Hoy · " : "";

    // Opciones del menú "Mover a": todos los estados menos el actual
    const opcionesMover = Object.keys(ESTADOS)
        .filter((estado) => estado !== task.estado)
        .map((estado) => `
            <li><button class="dropdown-item btn-mover" type="button" data-estado="${estado}">
              <span class="status-dot" data-estado="${estado}"></span>${ESTADOS[estado]}
            </button></li>`)
        .join("");

    tarjeta.innerHTML = `
        <div class="task-card-top">
          <button class="task-check btn-completar ${hecha ? "is-done" : ""}" type="button"
            aria-label="${hecha ? "Reabrir tarea" : "Marcar como hecha"}" title="${hecha ? "Reabrir tarea" : "Marcar como hecha"}">
            <i class="bi bi-check-lg"></i>
          </button>
          <h3 class="task-title">${escaparHtml(task.nombre)}</h3>
          <div class="dropdown">
            <button class="task-menu-btn" type="button" data-bs-toggle="dropdown" aria-expanded="false"
              aria-label="Opciones de la tarea" data-bs-popper-config='{"strategy":"fixed"}'>
              <i class="bi bi-three-dots"></i>
            </button>
            <ul class="dropdown-menu dropdown-menu-end shadow-sm">
              <li><button class="dropdown-item btn-editar" type="button"><i class="bi bi-pencil"></i>Editar</button></li>
              <li><hr class="dropdown-divider"></li>
              <li><h6 class="dropdown-header">Mover a</h6></li>
              ${opcionesMover}
              <li><hr class="dropdown-divider"></li>
              <li><button class="dropdown-item text-danger btn-eliminar" type="button"><i class="bi bi-trash3"></i>Eliminar</button></li>
            </ul>
          </div>
        </div>
        <p class="task-desc">${escaparHtml(task.descripcion)}</p>
        <div class="task-meta">
          <span class="task-date ${claseDeFecha}" title="Fecha de entrega: ${escaparHtml(task.fechaDeEntrega)}">
            <i class="bi bi-calendar3"></i>${textoFecha}${escaparHtml(formatearFecha(task.fechaDeEntrega))}
          </span>
          <span class="task-assignee" title="Asignado a: ${escaparHtml(task.asignadoA)}">
            <span class="avatar" style="background:${colorAvatar(task.asignadoA)}">${escaparHtml(obtenerIniciales(task.asignadoA))}</span>
            <span class="task-assignee-name">${escaparHtml(task.asignadoA)}</span>
          </span>
        </div>
    `;
    return tarjeta;
}

// Texto bajo el título: "6 tareas · 2 hechas" o "3 resultados"
function actualizarResumen(tareas) {
    const resumen = document.getElementById("resumenTareas");
    if (!resumen) {
        return;
    }
    const total = tareas.length;
    if (hayFiltros()) {
        resumen.textContent = `${total} ${total === 1 ? "resultado" : "resultados"} con los filtros aplicados`;
        return;
    }
    const hechas = tareas.filter((task) => task.estado === "DONE").length;
    resumen.textContent = `${total} ${total === 1 ? "tarea" : "tareas"} · ${hechas} ${hechas === 1 ? "hecha" : "hechas"}`;
}

// =====================================================
//  MODAL DE CREAR / EDITAR
// =====================================================

// null = estamos creando; un número = estamos editando la tarea con ese id
let idEditando = null;
let idPorEliminar = null;

function modalTarea() {
    return bootstrap.Modal.getOrCreateInstance(document.getElementById("modalTarea"));
}

function modalConfirmar() {
    return bootstrap.Modal.getOrCreateInstance(document.getElementById("modalConfirmar"));
}

function limpiarFormulario() {
    document.getElementById("formTarea").reset();
    mostrarErrores([]);
    limpiarCamposInvalidos();
}

function abrirModalCrear(estadoInicial = "TODO") {
    idEditando = null;
    limpiarFormulario();
    document.getElementById("estado").value = estadoInicial;
    document.getElementById("tituloModalTarea").textContent = "Nueva tarea";
    document.getElementById("btnGuardar").textContent = "Crear tarea";
    document.getElementById("btnEliminarDesdeModal").classList.add("d-none");
    modalTarea().show();
}

function abrirModalEditar(id) {
    const tarea = taskManager.getTaskById(id);
    if (!tarea) {
        return;
    }
    idEditando = id;
    limpiarFormulario();
    document.getElementById("nombre").value = tarea.nombre;
    document.getElementById("descripcion").value = tarea.descripcion;
    document.getElementById("asignadoA").value = tarea.asignadoA;
    document.getElementById("fechaEntrega").value = tarea.fechaDeEntrega;
    document.getElementById("estado").value = tarea.estado;
    document.getElementById("tituloModalTarea").textContent = "Editar tarea";
    document.getElementById("btnGuardar").textContent = "Guardar cambios";
    document.getElementById("btnEliminarDesdeModal").classList.remove("d-none");
    modalTarea().show();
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
        modalTarea().hide();
        await refrescarLista();
        mostrarToast(creando ? "Tarea creada correctamente." : "Tarea actualizada correctamente.");
    } catch (error) {
        ponerCargando(btnGuardar, false);
        mostrarErrorApi(error);
    }
}

// =====================================================
//  ACCIONES SOBRE LAS TARJETAS
// =====================================================

// Cambia el estado de una tarea (PUT) y redibuja el tablero
async function moverTarea(id, nuevoEstado) {
    const tarea = taskManager.getTaskById(id);
    if (!tarea || tarea.estado === nuevoEstado) {
        return;
    }
    const tarjeta = document.querySelector(`.task-card[data-id="${id}"]`);
    if (tarjeta) {
        tarjeta.classList.add("saving");
    }

    try {
        await taskManager.updateTask(id, nuevoEstado);
        await refrescarLista();
        if (nuevoEstado === "DONE") {
            mostrarToast("Tarea marcada como hecha.");
        } else if (tarea.estado === "DONE") {
            mostrarToast(`Tarea reabierta en "${ESTADOS[nuevoEstado]}".`);
        } else {
            mostrarToast(`Tarea movida a "${ESTADOS[nuevoEstado]}".`);
        }
    } catch (error) {
        taskManager.render();
        mostrarErrorApi(error);
    }
}

function pedirConfirmacionEliminar(id) {
    const tarea = taskManager.getTaskById(id);
    if (!tarea) {
        return;
    }
    idPorEliminar = id;
    document.getElementById("textoConfirmar").textContent =
        `Se eliminará "${tarea.nombre}". Esta acción no se puede deshacer.`;

    // Bootstrap no permite dos modales a la vez: cerramos el de edición primero
    const elementoModalTarea = document.getElementById("modalTarea");
    if (elementoModalTarea.classList.contains("show")) {
        elementoModalTarea.addEventListener("hidden.bs.modal", () => modalConfirmar().show(), { once: true });
        modalTarea().hide();
    } else {
        modalConfirmar().show();
    }
}

async function confirmarEliminar() {
    const boton = document.getElementById("btnConfirmarEliminar");
    const id = idPorEliminar;
    ponerCargando(boton, true, "Eliminando...");

    try {
        await taskManager.deleteTask(id); // DELETE
        ponerCargando(boton, false);
        modalConfirmar().hide();
        taskManager.render();
        mostrarToast("Tarea eliminada.");
    } catch (error) {
        ponerCargando(boton, false);
        modalConfirmar().hide();
        mostrarErrorApi(error);
    }
}

// Un solo listener de clics para todo el tablero
function clicEnTablero(event) {
    // Botón "+" de una columna
    const botonAgregar = event.target.closest(".column-add");
    if (botonAgregar) {
        abrirModalCrear(botonAgregar.dataset.estado);
        return;
    }

    const tarjeta = event.target.closest(".task-card");
    if (!tarjeta) {
        return;
    }
    const id = Number(tarjeta.dataset.id); // id que viene de la base de datos

    // Opciones del menú "..."
    if (event.target.closest(".btn-editar")) {
        abrirModalEditar(id);
        return;
    }
    const botonMover = event.target.closest(".btn-mover");
    if (botonMover) {
        moverTarea(id, botonMover.dataset.estado);
        return;
    }
    if (event.target.closest(".btn-eliminar")) {
        pedirConfirmacionEliminar(id);
        return;
    }
    if (event.target.closest(".dropdown")) {
        return; // clic en el botón "..." que abre el menú
    }

    // Casilla: marcar como hecha o reabrir
    if (event.target.closest(".btn-completar")) {
        const tarea = taskManager.getTaskById(id);
        moverTarea(id, tarea.estado === "DONE" ? "TODO" : "DONE");
        return;
    }

    // Clic en cualquier otra parte de la tarjeta → editar
    abrirModalEditar(id);
}

// Con el teclado: Enter o espacio sobre una tarjeta la abre para editar
function teclaEnTablero(event) {
    const tarjeta = event.target;
    if (tarjeta.classList && tarjeta.classList.contains("task-card") && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        abrirModalEditar(Number(tarjeta.dataset.id));
    }
}

// ----- Arrastrar y soltar (drag & drop) entre columnas -----

function activarArrastre(tablero) {
    tablero.addEventListener("dragstart", (event) => {
        const tarjeta = event.target.closest(".task-card");
        if (!tarjeta) {
            return;
        }
        event.dataTransfer.setData("text/plain", tarjeta.dataset.id);
        event.dataTransfer.effectAllowed = "move";
        tarjeta.classList.add("dragging");
    });

    tablero.addEventListener("dragend", (event) => {
        const tarjeta = event.target.closest(".task-card");
        if (tarjeta) {
            tarjeta.classList.remove("dragging");
        }
        tablero.querySelectorAll(".drag-over").forEach((columna) => columna.classList.remove("drag-over"));
    });

    tablero.addEventListener("dragover", (event) => {
        const columna = event.target.closest(".column-body");
        if (!columna) {
            return;
        }
        event.preventDefault(); // permite soltar aquí
        event.dataTransfer.dropEffect = "move";
        columna.classList.add("drag-over");
    });

    tablero.addEventListener("dragleave", (event) => {
        const columna = event.target.closest(".column-body");
        if (columna && !columna.contains(event.relatedTarget)) {
            columna.classList.remove("drag-over");
        }
    });

    tablero.addEventListener("drop", (event) => {
        const columna = event.target.closest(".column-body");
        if (!columna) {
            return;
        }
        event.preventDefault();
        columna.classList.remove("drag-over");
        const id = Number(event.dataTransfer.getData("text/plain"));
        moverTarea(id, columna.dataset.estado);
    });
}

// =====================================================
//  CARGA Y FILTROS
// =====================================================

async function cargarTareas() {
    const contenedor = document.getElementById("listaTareas");
    contenedor.classList.remove("board--single");
    contenedor.innerHTML = `
        <div class="board-message">
          <span class="spinner-border spinner-border-sm me-2"></span>Cargando tareas...
        </div>`;

    try {
        await taskManager.loadTasks(filtros); // GET
        taskManager.render();
    } catch (error) {
        // Por ejemplo, el backend está apagado: lo mostramos en lugar del tablero
        contenedor.innerHTML = `
            <div class="board-message">
              <div class="alert alert-warning d-inline-flex flex-wrap align-items-center gap-3 mb-0 text-start">
                <i class="bi bi-wifi-off fs-4"></i>
                <span>${escaparHtml(error.message)}</span>
                <button id="btnReintentar" class="btn btn-sm btn-outline-dark">Reintentar</button>
              </div>
            </div>`;
        document.getElementById("btnReintentar").addEventListener("click", cargarTareas);
        const resumen = document.getElementById("resumenTareas");
        if (resumen) {
            resumen.textContent = "Sin conexión con el servidor";
        }
        mostrarToast(error.message, "danger");
    }
}

function actualizarFiltrosVisuales() {
    document.querySelectorAll("#filtroEstado .chip").forEach((chip) => {
        const activo = chip.dataset.estado === filtros.estado;
        chip.classList.toggle("active", activo);
        chip.setAttribute("aria-pressed", String(activo));
    });
    document.getElementById("btnLimpiarFiltros").classList.toggle("d-none", !hayFiltros());
}

function activarFiltros() {
    // Chips de estado
    document.getElementById("filtroEstado").addEventListener("click", (event) => {
        const chip = event.target.closest(".chip");
        if (!chip) {
            return;
        }
        filtros.estado = chip.dataset.estado;
        actualizarFiltrosVisuales();
        cargarTareas();
    });

    // Búsqueda: espera a que dejes de escribir
    let temporizadorBusqueda = null;
    document.getElementById("filtroBusqueda").addEventListener("input", (event) => {
        clearTimeout(temporizadorBusqueda);
        temporizadorBusqueda = setTimeout(() => {
            filtros.busqueda = event.target.value.trim();
            actualizarFiltrosVisuales();
            cargarTareas();
        }, 400);
    });

    document.getElementById("btnLimpiarFiltros").addEventListener("click", () => {
        clearTimeout(temporizadorBusqueda);
        document.getElementById("filtroBusqueda").value = "";
        filtros.estado = "";
        filtros.busqueda = "";
        actualizarFiltrosVisuales();
        cargarTareas();
    });
}

// =====================================================
//  INICIO
// =====================================================

function iniciarApp() {
    // Sin sesión no se puede ver el tablero: vamos al login
    const sesion = obtenerSesion();
    if (!sesion) {
        window.location.href = "login.html";
        return;
    }
    const avatar = document.getElementById("avatarUsuario");
    avatar.textContent = obtenerIniciales(sesion.fullName);
    avatar.style.background = colorAvatar(sesion.fullName);
    document.getElementById("nombreUsuario").textContent = sesion.fullName;
    document.getElementById("emailUsuario").textContent = sesion.email;
    document.getElementById("btnCerrarSesion").addEventListener("click", cerrarSesion);

    // Modal de tarea
    document.getElementById("btnNuevaTarea").addEventListener("click", () => abrirModalCrear());
    document.getElementById("formTarea").addEventListener("submit", guardarTarea);
    document.getElementById("formTarea").addEventListener("input", () => {
        mostrarErrores([]);
        limpiarCamposInvalidos();
    });
    const elementoModal = document.getElementById("modalTarea");
    elementoModal.addEventListener("shown.bs.modal", () => document.getElementById("nombre").focus());
    elementoModal.addEventListener("hidden.bs.modal", () => {
        idEditando = null;
        limpiarFormulario();
    });
    document.getElementById("btnEliminarDesdeModal").addEventListener("click", () => {
        pedirConfirmacionEliminar(idEditando);
    });
    document.getElementById("btnConfirmarEliminar").addEventListener("click", confirmarEliminar);

    // Tablero: un solo listener para todas las columnas y tarjetas
    const tablero = document.getElementById("listaTareas");
    tablero.addEventListener("click", clicEnTablero);
    tablero.addEventListener("keydown", teclaEnTablero);
    activarArrastre(tablero);

    activarFiltros();
    cargarTareas();
}

// Solo arranca en la página principal (tests.html carga este archivo sin iniciar la app)
document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page === "tareas") {
        iniciarApp();
    }
});
