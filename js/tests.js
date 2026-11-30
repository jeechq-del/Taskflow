//  PRUEBAS UNITARIAS DE TASKFLOW
//  No llaman al backend real: usan una API falsa y un fetch simulado.

let pasaron = 0;
let fallaron = 0;
const pruebas = [];

// Revisa una condición. Si es false, lanza un error con el mensaje.
function esperar(condicion, mensaje) {
    if (!condicion) {
        throw new Error(mensaje);
    }
}

// Registra una prueba (puede ser async)
function probar(nombre, funcionDePrueba) {
    pruebas.push({ nombre, funcionDePrueba });
}

async function ejecutarPruebas() {
    for (const { nombre, funcionDePrueba } of pruebas) {
        const item = document.createElement("li");
        item.className = "list-group-item";
        try {
            await funcionDePrueba();
            item.textContent = `✅ ${nombre}`;
            item.classList.add("list-group-item-success");
            pasaron++;
        } catch (error) {
            item.textContent = `❌ ${nombre} → ${error.message}`;
            item.classList.add("list-group-item-danger");
            fallaron++;
        }
        document.getElementById("resultados").append(item);
    }
    document.getElementById("resumen").textContent = `Pasaron: ${pasaron} ✅   Fallaron: ${fallaron} ❌`;
}

// Una tarea para no repetir lo mismo en cada prueba.
function crearTareaDePrueba() {
    return {
        nombre: "Tarea de prueba",
        descripcion: "Descripción de prueba larga",
        asignadoA: "Jennyfer Prueba",
        fechaDeEntrega: "2026-12-01",
        estado: "TODO",
    };
}

// API falsa: guarda las tareas en un array, como si fuera el backend
function crearApiFalsa() {
    let siguienteId = 1;
    let tareas = [];
    return {
        ultimosFiltros: null,
        async getTasks(filtros = {}) {
            this.ultimosFiltros = filtros;
            return tareas.map((t) => ({ ...t }));
        },
        async createTask(tarea) {
            const creada = { ...tarea, id: siguienteId++ };
            tareas.push(creada);
            return { ...creada };
        },
        async updateTask(id, datos) {
            const index = tareas.findIndex((t) => t.id === id);
            if (index === -1) {
                throw new ApiError(`No existe una tarea con id ${id}.`, 404);
            }
            tareas[index] = { ...datos, id };
            return { ...tareas[index] };
        },
        async deleteTask(id) {
            if (!tareas.some((t) => t.id === id)) {
                throw new ApiError(`No existe una tarea con id ${id}.`, 404);
            }
            tareas = tareas.filter((t) => t.id !== id);
        },
    };
}

// Reemplaza window.fetch por una función que responde lo que le digamos
async function conFetchSimulado(responder, prueba) {
    const fetchOriginal = window.fetch;
    const llamadas = [];
    window.fetch = async (url, opciones) => {
        llamadas.push({ url, opciones });
        return responder(url, opciones);
    };
    try {
        await prueba(llamadas);
    } finally {
        window.fetch = fetchOriginal;
    }
}

function respuestaJson(status, cuerpo) {
    return new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

// Guardamos la sesión real (si la hay) para no perderla con las pruebas
const copiaSesion = sessionStorage.getItem(CLAVE_SESION);

// --- 1. Clase TaskManager (con API falsa) ---

probar("addTask agrega la tarea con el id que devuelve el backend", async () => {
    const manager = new TaskManager(crearApiFalsa());

    const tarea = await manager.addTask(crearTareaDePrueba());

    esperar(manager.tasks.length === 1, "debería haber 1 tarea");
    esperar(tarea.id === 1, "el id debería ser 1");
    esperar(manager.tasks[0].nombre === "Tarea de prueba", "el nombre no coincide");
});

probar("deleteTask elimina la tarea", async () => {
    const manager = new TaskManager(crearApiFalsa());
    const tarea = await manager.addTask(crearTareaDePrueba());

    await manager.deleteTask(tarea.id);

    esperar(manager.tasks.length === 0, "debería quedar 0 tareas");
});

probar("updateTask cambia el estado a DONE", async () => {
    const manager = new TaskManager(crearApiFalsa());
    const tarea = await manager.addTask(crearTareaDePrueba());

    await manager.updateTask(tarea.id, "DONE");

    esperar(manager.getTaskById(tarea.id).estado === "DONE", "el estado debería ser DONE");
});

probar("assignTask cambia la persona asignada", async () => {
    const manager = new TaskManager(crearApiFalsa());
    const tarea = await manager.addTask(crearTareaDePrueba());

    await manager.assignTask(tarea.id, "Maria Lopez");

    esperar(manager.getTaskById(tarea.id).asignadoA === "Maria Lopez", "asignadoA debería ser Maria Lopez");
});

probar("editTask actualiza todos los datos", async () => {
    const manager = new TaskManager(crearApiFalsa());
    const tarea = await manager.addTask(crearTareaDePrueba());

    await manager.editTask(tarea.id, { ...crearTareaDePrueba(), nombre: "Nombre nuevo" });

    esperar(manager.getTaskById(tarea.id).nombre === "Nombre nuevo", "el nombre debería cambiar");
});

probar("loadTasks trae las tareas y envía los filtros", async () => {
    const apiFalsa = crearApiFalsa();
    await apiFalsa.createTask(crearTareaDePrueba());
    const manager = new TaskManager(apiFalsa);

    await manager.loadTasks({ estado: "DONE", busqueda: "x" });

    esperar(manager.tasks.length === 1, "debería cargar 1 tarea");
    esperar(apiFalsa.ultimosFiltros.estado === "DONE", "debería enviar el filtro de estado");
});

probar("si el backend falla, la tarea NO se borra de la lista", async () => {
    const apiFalsa = crearApiFalsa();
    const manager = new TaskManager(apiFalsa);
    const tarea = await manager.addTask(crearTareaDePrueba());
    apiFalsa.deleteTask = async () => {
        throw new ApiError("Servidor caído", 0);
    };

    let huboError = false;
    try {
        await manager.deleteTask(tarea.id);
    } catch (error) {
        huboError = true;
    }

    esperar(huboError, "debería propagar el error");
    esperar(manager.tasks.length === 1, "la tarea debería seguir en la lista");
});

// --- 2. Servicio api.js (con fetch simulado) ---

probar("api.getTasks convierte los campos del backend al formato del frontend", async () => {
    await conFetchSimulado(
        () => respuestaJson(200, [{ id: 7, name: "Informe", description: "Desc", assignedTo: "Ana", dueDate: "2026-12-05", status: "REVIEW" }]),
        async () => {
            const tareas = await api.getTasks();
            esperar(tareas[0].id === 7, "id");
            esperar(tareas[0].nombre === "Informe", "nombre");
            esperar(tareas[0].asignadoA === "Ana", "asignadoA");
            esperar(tareas[0].fechaDeEntrega === "2026-12-05", "fechaDeEntrega");
            esperar(tareas[0].estado === "REVIEW", "estado");
        }
    );
});

probar("api.getTasks arma la URL con los filtros", async () => {
    await conFetchSimulado(
        () => respuestaJson(200, []),
        async (llamadas) => {
            await api.getTasks({ estado: "DONE", busqueda: "informe mensual" });
            esperar(llamadas[0].url.endsWith("/tasks?status=DONE&search=informe+mensual"), `URL inesperada: ${llamadas[0].url}`);
        }
    );
});

probar("api.createTask hace POST con JSON y envía el token", async () => {
    guardarSesion({ token: "token-de-prueba", fullName: "Prueba", email: "p@test.com" });
    await conFetchSimulado(
        (url, opciones) => respuestaJson(201, { id: 1, ...JSON.parse(opciones.body) }),
        async (llamadas) => {
            await api.createTask(crearTareaDePrueba());
            const { opciones } = llamadas[0];
            const cuerpo = JSON.parse(opciones.body);
            esperar(opciones.method === "POST", "debería ser POST");
            esperar(opciones.headers["Content-Type"] === "application/json", "falta Content-Type");
            esperar(opciones.headers.Authorization === "Bearer token-de-prueba", "falta el token");
            esperar(cuerpo.name === "Tarea de prueba" && cuerpo.status === "TODO", "el cuerpo no está en formato del backend");
        }
    );
    borrarSesion();
});

probar("api: un 400 devuelve ApiError con los errores por campo", async () => {
    await conFetchSimulado(
        () => respuestaJson(400, { message: "Hay campos con errores.", fieldErrors: { name: "Muy corto" } }),
        async () => {
            try {
                await api.createTask(crearTareaDePrueba());
                throw new Error("debería haber fallado");
            } catch (error) {
                esperar(error instanceof ApiError, "debería ser ApiError");
                esperar(error.status === 400, "status 400");
                esperar(error.fieldErrors.name === "Muy corto", "falta el error del campo name");
            }
        }
    );
});

probar("api: un 404 devuelve el mensaje del servidor", async () => {
    await conFetchSimulado(
        () => respuestaJson(404, { message: "No existe una tarea con id 99." }),
        async () => {
            try {
                await api.deleteTask(99);
                throw new Error("debería haber fallado");
            } catch (error) {
                esperar(error.status === 404, "status 404");
                esperar(error.message === "No existe una tarea con id 99.", "mensaje del servidor");
            }
        }
    );
});

probar("api: si el servidor está apagado, avisa con status 0", async () => {
    await conFetchSimulado(
        () => {
            throw new TypeError("Failed to fetch");
        },
        async () => {
            try {
                await api.getTasks();
                throw new Error("debería haber fallado");
            } catch (error) {
                esperar(error.status === 0, "status 0");
                esperar(error.message.includes("No se pudo conectar"), "mensaje de conexión");
            }
        }
    );
});

probar("api.deleteTask acepta un 204 sin cuerpo", async () => {
    await conFetchSimulado(
        () => new Response(null, { status: 204 }),
        async () => {
            await api.deleteTask(1);
        }
    );
});

// --- 3. Pantalla ---

probar("UI: render dibuja las 4 columnas de estado", async () => {
    const manager = new TaskManager(crearApiFalsa());

    manager.render();

    const titulos = [...document.querySelectorAll("#listaTareas .board-column h2")].map((h) => h.textContent);
    esperar(titulos.join(",") === "Por hacer,En proceso,Revisión,Hecho", `columnas inesperadas: ${titulos}`);
});

probar("UI: cada tarjeta aparece en la columna de su estado", async () => {
    const manager = new TaskManager(crearApiFalsa());
    const pendiente = await manager.addTask(crearTareaDePrueba());
    const hecha = await manager.addTask({ ...crearTareaDePrueba(), estado: "DONE" });

    manager.render();

    esperar(document.querySelector(`.board-column[data-estado="TODO"] [data-id="${pendiente.id}"]`) !== null,
        "la tarea TODO debería estar en 'Por hacer'");
    esperar(document.querySelector(`.board-column[data-estado="DONE"] [data-id="${hecha.id}"]`) !== null,
        "la tarea DONE debería estar en 'Hecho'");
    esperar(document.querySelector('.board-column[data-estado="TODO"] .column-count').textContent === "1",
        "el contador de 'Por hacer' debería ser 1");
});

probar("UI: el texto del usuario no se interpreta como HTML", async () => {
    const manager = new TaskManager(crearApiFalsa());
    await manager.addTask({ ...crearTareaDePrueba(), nombre: "<img src=x onerror=alert(1)>" });

    manager.render();

    esperar(document.querySelector("#listaTareas img") === null, "no debería crearse una etiqueta <img>");
    esperar(document.querySelector("#listaTareas .task-title").textContent.includes("<img"), "debería verse como texto");
});

probar("UI: una columna sin tareas muestra un mensaje", async () => {
    const manager = new TaskManager(crearApiFalsa());

    manager.render();

    esperar(document.querySelector('.board-column[data-estado="REVIEW"]').textContent.includes("Sin tareas"), "falta el mensaje");
});

probar("UI: una tarea pendiente con fecha pasada se marca como vencida", async () => {
    const manager = new TaskManager(crearApiFalsa());
    await manager.addTask({ ...crearTareaDePrueba(), fechaDeEntrega: "2020-01-01" });

    manager.render();

    esperar(document.querySelector("#listaTareas .task-date").classList.contains("is-overdue"), "debería estar vencida");
});

// --- 4. Validación del formulario ---

probar("validateTaskForm rechaza el formulario vacío", async () => {
    document.getElementById("formTarea").reset();

    esperar(validateTaskForm() === false, "debería ser inválido");
});

probar("validateTaskForm acepta datos correctos", async () => {
    document.getElementById("nombre").value = "Tarea válida";
    document.getElementById("descripcion").value = "Una descripción suficientemente larga";
    document.getElementById("asignadoA").value = "Jennyfer Choque";
    document.getElementById("fechaEntrega").value = "2026-12-01";
    document.getElementById("estado").value = "TODO";

    esperar(validateTaskForm() === true, "debería ser válido");
});

// --- Ejecutar y dejar la sesión como estaba ---
ejecutarPruebas().finally(() => {
    if (copiaSesion === null) {
        sessionStorage.removeItem(CLAVE_SESION);
    } else {
        sessionStorage.setItem(CLAVE_SESION, copiaSesion);
    }
});
