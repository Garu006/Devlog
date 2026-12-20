import express from "express";
import { pool } from "./db.js";

const app = express();
const port = 3000;

app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok"
  });
});

app.get("/health/db", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Falló la consulta a PostgreSQL:", error);
    res.status(503).json({ status: "error", database: "unavailable" });
  }
});

app.post("/projects", async (req, res) => {
  const name = req.body?.name;

  if (typeof name  !== "string" || name.trim() === "") {
    res.status(400).json({ error: "El nombre del proyecto es obligatorio" });
    return;
  }

  try {
    const result = await pool.query(
      `INSERT INTO projects (name)
       VALUES ($1)
       RETURNING id, name, github_url, created_at`,
      [name.trim()],
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("No se pudo guardar el proyecto", error);
    res.status(500).json({ error: "No se pudo guardar el proyecto" });
  }
});

app.get("/projects", async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, github_url, created_at
       FROM projects
       ORDER BY created_at DESC, id DESC`,
    );

    res.json(result.rows);
  } catch (error) {
    console.error("No se pudieron listar los proyectos", error);
    res.status(500).json({ error: "No se pudieron listar los proyectos" });
  }
});

app.post("/projects/:id/sessions", async (req, res) => {
  const projectId = Number(req.params.id);
  const summary = req.body?.summary;
  const nextStep = req.body?.next_step;

  if (!/^[1-9]\d*$/.test(req.params.id) || projectId > 2_147_483_647) {
    res.status(400).json({ error: "El ID del proyecto no es válido" });
    return;
  }

  if (
    typeof summary !== "string" ||
    !summary.trim() ||
    typeof nextStep !== "string" ||
    !nextStep.trim()
  ) {
    res.status(400).json({ error: "Indica qué hiciste y qué sigue" });
    return;
  }

  try {
    const result = await pool.query(
      `INSERT INTO work_sessions (project_id, summary, next_step)
       SELECT id, $2, $3
       FROM projects
       WHERE id = $1
       RETURNING id, project_id, summary, next_step, created_at`,
      [projectId, summary.trim(), nextStep.trim()],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: "Proyecto no encontrado" });
      return;
    }

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("No se pudo guardar la sesión", error);
    res.status(500).json({ error: "No se pudo guardar la sesión" });
  }
});

app.get("/projects/:id/sessions", async (req, res) => {
  const id = req.params.id;
  const projectId = Number(id);

  if (!/^[1-9]\d*$/.test(id) || projectId > 2_147_483_647) {
    res.status(400).json({ error: "El ID del proyecto no es válido" });
    return;
  }

  try {
    const result = await pool.query(
      `SELECT s.id, s.project_id, s.summary, s.next_step, s.created_at
       FROM projects AS p
       LEFT JOIN work_sessions AS s ON s.project_id = p.id
       WHERE p.id = $1
       ORDER BY s.created_at DESC, s.id DESC`,
      [projectId],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: "Proyecto no encontrado" });
      return;
    }

    res.json(result.rows.filter((session) => session.id !== null));
  } catch (error) {
    console.error("No se pudieron listar las sesiones", error);
    res.status(500).json({ error: "No se pudieron listar las sesiones" });
  }
});

app.patch("/projects/:id", async (req, res) => {
  const id = req.params.id;
  const projectId = Number(id);

  if (!/^[1-9]\d*$/.test(id) || projectId > 2_147_483_647) {
    res.status(400).json({ error: "El ID del proyecto no es válido" });
    return;
  }

  const value = req.body?.github_url;
  const url = typeof value === "string" ? URL.parse(value.trim()) : null;

  if (!url || url.protocol !== "https:" ||
    url.hostname !== "github.com" ||
    url.port ||
    !/^\/[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+\/?$/.test(url.pathname) ||
    url.username ||
    url.password) { 
    res.status(400).json({
      error: "Escribe un enlace de repositorio que tenga este orde: https://github.com/usuario/repositorio",
    });
    return;
  }

  try {
    const result = await pool.query(
      `UPDATE projects
       SET github_url = $1
       WHERE id = $2
       RETURNING id, name, github_url, created_at`,
      [url.href, projectId],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: "Proyecto no encontrado" });
      return;
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("No se pudo actualizar el proyecto", error);
    res.status(500).json({ error: "No se pudo actualizar el proyecto" });
  }
});

app.post("/projects/:id/commands", async (req, res) => {
  const id = req.params.id;
  const projectId = Number(id);
  const label = req.body?.label;
  const commandText = req.body?.command_text;

  if (!/^[1-9]\d*$/.test(id) || projectId > 2_147_483_647) {
    res.status(400).json({ error: "El ID del proyecto no es válido" });
    return;
  }

  if (
    typeof label !== "string" || !label.trim() ||
    typeof commandText !== "string" || !commandText.trim()
  ) {
    res.status(400).json({ error: "Escribe un nombre y un comando" });
    return;
  }

  try {
    const result = await pool.query(
      `INSERT INTO project_commands (project_id, label, command_text)
       SELECT id, $2, $3
       FROM projects
       WHERE id = $1
       RETURNING id, project_id, label, command_text, created_at`,
      [projectId, label.trim(), commandText],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: "Proyecto no encontrado" });
      return;
    }

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("No se pudo guardar el comando", error);
    res.status(500).json({ error: "No se pudo guardar el comando" });
  }
});

app.get("/projects/:id/commands", async (req, res) => {
  const id = req.params.id;
  const projectId = Number(id);

  if (!/^[1-9]\d*$/.test(id) || projectId > 2_147_483_647) {
    res.status(400).json({ error: "El ID del proyecto no es válido" });
    return;
  }

  try {
    const result = await pool.query(
      `SELECT c.id, c.project_id, c.label, c.command_text, c.created_at
       FROM projects AS p
       LEFT JOIN project_commands AS c ON c.project_id = p.id
       WHERE p.id = $1
       ORDER BY c.created_at DESC, c.id DESC`,
      [projectId],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: "Proyecto no encontrado" });
      return;
    }

    res.json(result.rows.filter((command) => command.id !== null));
  } catch (error) {
    console.error("No se pudieron listar los comandos", error);
    res.status(500).json({ error: "No se pudieron listar los comandos" });
  }
});

export { app };

if (import.meta.main) { 
  app.listen(port, "127.0.0.1", () => {
    console.log(`Devlog disponible em http://127.0.0.1:${port}`);
  });
}
