# DevLog

DevLog es una herramienta personal para organizar mis proyectos de desarrollo y recordar dónde me quedé al trabajar en ellos.

La idea surge de algo que me pasa al alternar entre proyectos: tengo que volver a buscar los enlaces, revisar qué estaba haciendo y recordar cuál era el siguiente paso. Quiero tener esa información en un solo lugar y consultarla mientras uso mi computadora.

## Objetivo

Construir una aplicación que me permita elegir un proyecto, revisar mis últimos avances y continuar trabajando con el contexto que necesito.

También uso este proyecto para profundizar en TypeScript, desarrollo backend con Node.js y bases de datos con PostgreSQL, y para practicar cómo conectar una interfaz en React con una API.

## Estado actual

DevLog cuenta con una primera versión funcional para uso individual y ejecución local. Desde el navegador puedo:

- Crear proyectos con un nombre, ver la lista y seleccionar uno.
- Guardar o actualizar su enlace de GitHub y abrir el repositorio.
- Registrar notas de trabajo con **Qué hice** y **Qué sigue**.
- Consultar la última nota y ver el historial con fechas, de la más reciente a la más antigua.
- Guardar comandos por proyecto y copiarlos al portapapeles.

Los proyectos, enlaces, notas y comandos se guardan en PostgreSQL y vuelven a aparecer al recargar la página.

## Ejemplo de uso

Al terminar de trabajar en DevLog, puedo guardar esta nota:

**Qué hice:** conecté el formulario de comandos con la API y comprobé que el comando sigue guardado después de recargar.

**Qué sigue:** agregar la opción de editar un comando que ya guardé.

Cuando vuelvo al proyecto, puedo leer esa nota, abrir el repositorio y copiar el comando de compilación desde la misma pantalla.

## Tecnologías

| Parte | Tecnología |
| --- | --- |
| Lenguaje | TypeScript |
| Backend | Node.js, Express y `pg` |
| Base de datos | PostgreSQL 17 |
| Frontend | React y Vite |
| Herramientas | pnpm, Docker Compose, Git y ESLint |

## Estructura

```text
devlog/
├── backend/
│   ├── src/           # API y conexión con PostgreSQL
│   ├── sql/           # Archivos para crear las tablas
│   └── compose.yaml   # Configuración de PostgreSQL
├── frontend/
│   └── src/           # Interfaz en React
└── README.md
```

## Instalación inicial

Necesitas Node.js, pnpm y Docker con el comando `docker compose`. Para un entorno nuevo, recomiendo **Node.js 24 LTS**. El backend usa **pnpm 12.10.1**.

Ejecuta los siguientes comandos **desde la raíz de `devlog/`**, donde está este README.

### 1. Instalar las dependencias

```bash
pnpm --dir backend install
pnpm --dir frontend install
```

### 2. Configurar la conexión

Crea `backend/.env` junto a `backend/package.json`. Si usas las credenciales locales de ejemplo, agrega esta línea:

```dotenv
DATABASE_URL=postgresql://devlog:devlog_local@127.0.0.1:55432/devlog
```

Si ya configuraste otra contraseña para el usuario `devlog`, usa esa en la URL. El archivo `.env` queda fuera de Git.

### 3. Levantar PostgreSQL

```bash
docker compose -f backend/compose.yaml up -d --wait db
```

Express se conecta al puerto **`55432`** de la computadora. PostgreSQL usa el puerto **`5432`** dentro del contenedor.

### 4. Crear las tablas en una base nueva

Aplica los archivos SQL en este orden. `projects` va primero porque las notas y los comandos hacen referencia a esa tabla.

```bash
docker compose -f backend/compose.yaml exec -T db \
  psql -U devlog -d devlog -v ON_ERROR_STOP=1 < backend/sql/001_create_project.sql

docker compose -f backend/compose.yaml exec -T db \
  psql -U devlog -d devlog -v ON_ERROR_STOP=1 < backend/sql/002_create_work_session.sql

docker compose -f backend/compose.yaml exec -T db \
  psql -U devlog -d devlog -v ON_ERROR_STOP=1 < backend/sql/003_create_project_commands.sql
```

## Arranque diario

Desde la raíz de `devlog/`, levanta PostgreSQL:

```bash
docker compose -f backend/compose.yaml up -d --wait db
```

Arranca Express en una terminal:

```bash
pnpm --dir backend run dev
```

Arranca Vite en otra terminal:

```bash
pnpm --dir frontend run dev
```

Abre la dirección que muestra Vite, normalmente **`http://localhost:5173`**. Deja ambos procesos corriendo mientras usas la aplicación.

Para comprobar la conexión con la base:

```bash
curl -i http://127.0.0.1:3000/health/db
```

Deberías recibir `200 OK` con `{"status":"ok","database":"connected"}`. Si Express muestra `ECONNREFUSED` en el puerto `55432`, comprueba que PostgreSQL esté activo con `docker compose -f backend/compose.yaml ps`. El volumen de Docker conserva los datos entre reinicios.

## API

Express escucha en `http://127.0.0.1:3000`. Durante el desarrollo, React usa el prefijo `/api` y Vite reenvía las peticiones a Express. Por ejemplo, `/api/projects` en Vite corresponde a `/projects` en Express.

| Método | Ruta en Express | Propósito |
| --- | --- | --- |
| GET | `/health` | Comprobar que Express responde |
| GET | `/health/db` | Comprobar que Express puede consultar PostgreSQL |
| GET | `/projects` | Listar proyectos y sus enlaces |
| POST | `/projects` | Crear un proyecto |
| PATCH | `/projects/:id` | Guardar o actualizar el enlace a GitHub |
| GET | `/projects/:id/sessions` | Listar las notas de un proyecto |
| POST | `/projects/:id/sessions` | Guardar una nota de trabajo |
| GET | `/projects/:id/commands` | Listar los comandos de un proyecto |
| POST | `/projects/:id/commands` | Guardar un comando |

## Comprobaciones

Desde la raíz del repositorio:

```bash
pnpm --dir backend run build
pnpm --dir frontend run build
pnpm --dir frontend run lint
```

Para comprobar el flujo completo, crea un proyecto, guarda una nota y un comando, y recarga el navegador. Al seleccionar el proyecto de nuevo, ambos deben aparecer. Pulsa **Copiar** y pega el comando en un editor de texto para comprobar el resultado.

## Qué quiero seguir aprendiendo

- Diseñar una API y validar los datos que recibe.
- Modelar relaciones y escribir consultas SQL.
- Manejar errores con respuestas claras.
- Escribir pruebas de los comportamientos importantes.
- Documentar y mantener una aplicación que utilice diariamente.

## Próximas mejoras

- Editar comandos y notas que ya guardé.
- Documentar cómo respaldar y restaurar los datos.
- Añadir búsqueda y archivo de proyectos a medida que crezca la lista.