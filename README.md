# TaskFlow – Planificador de Tareas (Frontend)

Proyecto individual, **Sprint 4**: construcción del backend con Spring Boot e integración full-stack.

Interfaz en **JavaScript Vanilla** que se comunica mediante `fetch` con una **API REST en Spring Boot**, que guarda los datos en **MySQL**. Cada usuario se registra, inicia sesión (JWT) y ve **solo sus propias tareas**.

👉 El backend (Spring Boot + MySQL) está en su propio repositorio: [Taskflow-backend](https://github.com/jeechq-del/Taskflow-backend).

## Tecnologías

| Qué | Tecnología |
|---|---|
| Estructura y estilos | HTML, CSS, Bootstrap 5.3 + Bootstrap Icons, fuente Plus Jakarta Sans |
| Lógica | JavaScript Vanilla (`fetch` + `async/await`) |
| Sesión | Token JWT guardado en `sessionStorage` |
| Pruebas | Pruebas en el navegador (`tests.html`) |

## Estructura

```
Taskflow/
├── index.html          ← tablero Kanban (requiere sesión)
├── login.html          ← iniciar sesión / crear cuenta
├── tests.html          ← pruebas unitarias del frontend
├── css/styles.css
└── js/
    ├── auth.js         ← guarda el token de la sesión (sessionStorage)
    ├── api.js          ← TODAS las llamadas fetch al backend
    ├── app.js          ← clase TaskManager, tablero, modal, drag & drop, filtros, toasts
    ├── login.js        ← lógica de login y registro
    └── tests.js
```

La dirección del backend está en una sola línea de `js/api.js`:

```js
const API_BASE_URL = "http://localhost:8080/api";
```

---

## Cómo ejecutarlo

1. **Levanta el backend** siguiendo el README de [Taskflow-backend](https://github.com/jeechq-del/Taskflow-backend) (debe quedar en `http://localhost:8080`).
2. **Abre el frontend en el puerto 5500:**
   - **Live Server:** clic derecho en `login.html` → *Open with Live Server*.
   - **Python:** `python -m http.server 5500`, y luego abre `http://localhost:5500/login.html`.

> ⚠️ No abras el HTML con doble clic (`file://`). El navegador bloquea las peticiones por CORS. El backend solo acepta `http://localhost:5500` y `http://127.0.0.1:5500`; si usas otro puerto, agrégalo en la variable `CORS_ORIGINS` del backend.

---

## Interfaz (tablero tipo Trello / ClickUp)

- **Login y registro** en una pantalla dividida: la marca a la izquierda y el formulario con pestañas a la derecha. Incluye un botón para mostrar u ocultar la contraseña.
- **Tablero Kanban** con una columna por estado: *Por hacer*, *En proceso*, *Revisión* y *Hecho*. Cada columna muestra su contador.
- **Crear tarea** con el botón *Nueva tarea* o con el **+** de cada columna (el estado de esa columna viene preseleccionado). El formulario se abre en un modal.
- **Cambiar de estado** de tres formas:
  - arrastrando la tarjeta a otra columna (drag & drop);
  - con el menú **…** → *Mover a* (sirve en celular y con teclado);
  - con la casilla, que marca la tarea como hecha o la reabre.
- **Editar** con un clic en la tarjeta (o Enter si la tarjeta tiene el foco). **Eliminar** desde el menú o desde el modal, siempre con confirmación.
- **Tarjetas** con borde de color por estado, iniciales de la persona asignada y fecha resaltada si vence *Hoy* o ya está *Vencida*.
- **Filtros** desde el backend: buscador en la barra superior y chips de estado. Al elegir un estado, solo se muestra esa columna.
- **Responsive:** en celular las columnas se deslizan de lado.

Cada cambio se hace con `PUT`, `POST` o `DELETE` contra la API, y la pantalla se actualiza solo cuando el backend responde con éxito.

## Manejo de errores

- Validación del formulario antes de enviar, con mensajes debajo de cada campo.
- Los errores **400 del servidor** se muestran debajo del campo correspondiente.
- **Toasts** de Bootstrap para éxito y error.
- **Backend apagado:** aviso "No se pudo conectar con el servidor" y botón *Reintentar*.
- **404:** aviso y la lista se vuelve a cargar desde el servidor.
- **401** (token inválido o vencido): vuelve al login con el aviso "Tu sesión expiró".

## Pruebas

Abre `tests.html` con Live Server: deben pasar las **21 pruebas** (no necesitan el backend, usan una API simulada).

Prueba manual completa (con el backend encendido): crear tarea → marcar como hecha → eliminar → F5.
