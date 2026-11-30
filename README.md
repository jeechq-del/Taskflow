# TaskFlow – Planificador de Tareas (Full-Stack)

Proyecto individual, **Sprint 4**: construcción del backend con Spring Boot e integración full-stack.

El frontend en **JavaScript Vanilla** se comunica mediante `fetch` con una **API REST en Spring Boot**, que guarda los datos en **MySQL**. Cada usuario se registra, inicia sesión (JWT) y ve **solo sus propias tareas**.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | HTML, CSS (Bootstrap 5.3 + Bootstrap Icons, fuente Plus Jakarta Sans), JavaScript Vanilla (`fetch` + `async/await`) |
| Backend | Java 21, Spring Boot 4.2 (Web MVC, Data JPA, Validation, Security), JJWT 0.13 |
| Base de datos | MySQL 8.4 |
| Pruebas | JUnit 5 + Mockito (backend), pruebas en el navegador (`tests.html`), colección de Postman |

## Estructura

```
Taskflow/
├── frontend/
│   ├── index.html          ← tablero Kanban (requiere sesión)
│   ├── login.html          ← iniciar sesión / crear cuenta
│   ├── tests.html          ← pruebas unitarias del frontend
│   ├── css/styles.css
│   └── js/
│       ├── auth.js         ← guarda el token de la sesión (sessionStorage)
│       ├── api.js          ← TODAS las llamadas fetch al backend
│       ├── app.js          ← clase TaskManager, tablero, modal, drag & drop, filtros, toasts
│       ├── login.js        ← lógica de login y registro
│       └── tests.js
├── backend/
│   ├── pom.xml, mvnw, mvnw.cmd
│   ├── postman/TaskFlow.postman_collection.json
│   └── src/main/java/com/taskflow/
│       ├── controller/     ← capa de presentación (HTTP)
│       ├── service/        ← capa de negocio (interfaces + impl/)
│       ├── repository/     ← capa de acceso a datos (Spring Data JPA)
│       ├── entity/         ← entidades JPA (User, Task, TaskStatus)
│       ├── dto/            ← objetos de entrada/salida de la API
│       ├── mapper/         ← entidad ↔ DTO
│       ├── exception/      ← excepciones + GlobalExceptionHandler
│       ├── security/       ← JWT, filtro y usuario autenticado
│       └── config/         ← Spring Security y CORS
└── docs/
    └── base-de-datos.md    ← modelo entidad-relación y diseño de la BD
```

### Arquitectura en capas del backend

```
Petición HTTP → [JwtAuthenticationFilter] → Controller → Service → Repository → MySQL
                                                ↑            ↑
                                              DTOs      Entidades (mapper)
Errores en cualquier capa → GlobalExceptionHandler → JSON con 400 / 401 / 404 / 409 / 500
```

- El **controller** recibe y valida los DTOs (`@Valid`) y nunca usa el repositorio directamente.
- El **service** tiene la lógica: que cada usuario solo vea, edite o borre sus tareas, el 404 si la tarea no existe, el cifrado de la contraseña, etc.
- El **repository** extiende `JpaRepository`. Las consultas de filtros se generan a partir del nombre del método.

---

## Cómo ejecutarlo

### 1. Requisitos

- **JDK 21** (`java -version` debe mostrar 21)
- **MySQL 8.x** en `localhost:3306`
- Un servidor estático para el frontend: la extensión **Live Server** de VS Code (puerto 5500), o Python.

### 2. Crear la base de datos (una sola vez)

En MySQL Workbench, DBeaver o la consola `mysql -u root -p`:

```sql
CREATE DATABASE task_planner_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'taskflow'@'localhost' IDENTIFIED BY 'taskflow123';
GRANT ALL PRIVILEGES ON task_planner_db.* TO 'taskflow'@'localhost';
FLUSH PRIVILEGES;
```

Las tablas `users` y `tasks` **se crean solas** al arrancar el backend (`spring.jpa.hibernate.ddl-auto=update`).

### 3. Levantar el backend (puerto 8080)

```bash
cd backend
./mvnw spring-boot:run        # macOS / Linux
mvnw.cmd spring-boot:run      # Windows
```

Cuando arranque bien, verás `Tomcat started on port 8080`.

Si tu usuario o contraseña de MySQL son otros, cámbialos en `backend/src/main/resources/application.properties` o usa variables de entorno:

| Variable | Valor por defecto |
|---|---|
| `DB_URL` | `jdbc:mysql://localhost:3306/task_planner_db?...` |
| `DB_USER` | `taskflow` |
| `DB_PASSWORD` | `taskflow123` |
| `JWT_SECRET` | clave de desarrollo (cámbiala en producción, mínimo 32 caracteres) |
| `CORS_ORIGINS` | `http://localhost:5500,http://127.0.0.1:5500` |

### 4. Abrir el frontend

- **Live Server:** clic derecho en `frontend/login.html` → *Open with Live Server*.
- **Python:** `cd frontend && python3 -m http.server 5500`, y luego abre `http://localhost:5500/login.html`.

> ⚠️ No abras el HTML con doble clic (`file://`). El navegador bloquea las peticiones por CORS. Si usas otro puerto, agrégalo en `CORS_ORIGINS`.

---

## API REST

Todas las rutas `/api/tasks` requieren el header `Authorization: Bearer <token>`.

| Método | Ruta | Descripción | Respuestas |
|---|---|---|---|
| POST | `/api/auth/register` | Crear cuenta → devuelve token | 201, 400, 409 |
| POST | `/api/auth/login` | Iniciar sesión → devuelve token | 200, 400, 401 |
| GET | `/api/tasks` | Tareas del usuario | 200, 401 |
| GET | `/api/tasks?status=DONE` | Filtrar por estado (`TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`) | 200, 400 |
| GET | `/api/tasks?search=texto` | Buscar por nombre (no distingue mayúsculas) | 200 |
| GET | `/api/tasks/{id}` | Una tarea | 200, 404 |
| POST | `/api/tasks` | Crear tarea | 201, 400 |
| PUT | `/api/tasks/{id}` | Editar tarea o marcarla como `DONE` | 200, 400, 404 |
| DELETE | `/api/tasks/{id}` | Eliminar tarea | 204, 404 |

Ejemplo de cuerpo para POST/PUT:

```json
{
  "name": "Preparar informe mensual",
  "description": "Redactar el informe mensual del área de ventas",
  "assignedTo": "María López",
  "dueDate": "2026-12-05",
  "status": "TODO"
}
```

Formato de error (por ejemplo, un 400):

```json
{
  "timestamp": "2026-11-29T22:23:55.973",
  "status": 400,
  "error": "Bad Request",
  "message": "Hay campos con errores. Revisa el formulario.",
  "path": "/api/tasks",
  "fieldErrors": { "name": "El nombre de la tarea es obligatorio." }
}
```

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

## Manejo de errores en el frontend

- Validación del formulario antes de enviar, con mensajes debajo de cada campo.
- Los errores **400 del servidor** se muestran debajo del campo correspondiente.
- **Toasts** de Bootstrap para éxito y error.
- **Backend apagado:** aviso "No se pudo conectar con el servidor" y botón *Reintentar*.
- **404:** aviso y la lista se vuelve a cargar desde el servidor.
- **401** (token inválido o vencido): vuelve al login con el aviso "Tu sesión expiró".

## Pruebas

| Qué | Cómo |
|---|---|
| Backend (16 pruebas JUnit + Mockito) | `cd backend && ./mvnw test` |
| Frontend (21 pruebas, no necesitan backend) | Abrir `frontend/tests.html` con Live Server |
| API (18 peticiones, 27 asserts de códigos HTTP) | Postman → *Import* → `backend/postman/TaskFlow.postman_collection.json` → *Run collection* |

Prueba manual completa: crear tarea → marcar como hecha → eliminar → F5. Después revisa la tabla con las consultas de `docs/base-de-datos.md`.

## Base de datos

Ver [`docs/base-de-datos.md`](docs/base-de-datos.md): modelo entidad-relación, diagrama, tablas, DDL y consultas de verificación.
