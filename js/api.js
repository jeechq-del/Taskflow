// =====================================================
//  SERVICIO DE API: todas las llamadas fetch al backend
// =====================================================

const API_BASE_URL = "http://localhost:8080/api";

// Error propio para saber el código HTTP y los errores por campo que mandó el servidor
class ApiError extends Error {
    constructor(mensaje, status, fieldErrors = {}) {
        super(mensaje);
        this.name = "ApiError";
        this.status = status; // 0 = no hubo respuesta (servidor apagado o sin red)
        this.fieldErrors = fieldErrors;
    }
}

// Hace la petición, revisa response.ok y devuelve el JSON (o null si no hay cuerpo)
async function request(ruta, opciones = {}) {
    const headers = { "Content-Type": "application/json", ...opciones.headers };

    let response;
    try {
        response = await fetch(API_BASE_URL + ruta, { ...opciones, headers });
    } catch (error) {
        // fetch solo falla así cuando no llega al servidor
        throw new ApiError(
            "No se pudo conectar con el servidor. Verifica que el backend esté encendido.",
            0
        );
    }

    const texto = await response.text();
    let datos = null;
    if (texto) {
        try {
            datos = JSON.parse(texto);
        } catch (error) {
            datos = null;
        }
    }

    if (!response.ok) {
        const mensaje = datos && datos.message ? datos.message : `Error ${response.status} del servidor.`;
        const fieldErrors = datos && datos.fieldErrors ? datos.fieldErrors : {};
        throw new ApiError(mensaje, response.status, fieldErrors);
    }

    return datos;
}

// ----- Conversión entre el formato del frontend y el del backend -----

function tareaDesdeApi(task) {
    return {
        id: task.id,
        nombre: task.name,
        descripcion: task.description,
        asignadoA: task.assignedTo,
        fechaDeEntrega: task.dueDate,
        estado: task.status,
    };
}

function tareaParaApi(tarea) {
    return {
        name: tarea.nombre,
        description: tarea.descripcion,
        assignedTo: tarea.asignadoA,
        dueDate: tarea.fechaDeEntrega,
        status: tarea.estado,
    };
}

// ----- Funciones que usa la aplicación -----

const api = {
    async getTasks() {
        const tareas = await request("/tasks");
        return tareas.map(tareaDesdeApi);
    },

    async createTask(tarea) {
        const creada = await request("/tasks", {
            method: "POST",
            body: JSON.stringify(tareaParaApi(tarea)),
        });
        return tareaDesdeApi(creada);
    },

    async updateTask(id, tarea) {
        const actualizada = await request(`/tasks/${id}`, {
            method: "PUT",
            body: JSON.stringify(tareaParaApi(tarea)),
        });
        return tareaDesdeApi(actualizada);
    },

    async deleteTask(id) {
        await request(`/tasks/${id}`, { method: "DELETE" });
    },
};
