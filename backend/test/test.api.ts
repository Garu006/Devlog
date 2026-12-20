import "dotenv/config";
import assert, { rejects } from "node:assert/strict";
import { error } from "node:console";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import type { Server } from "node:http";
import { after, before, test } from "node:test";
import pg from "pg";

const connectionString = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL; 
if (!connectionString) { 
  throw new Error("Configura TEST_DATABASE_URL o DATABASE_URL para las pruebas de PostgreSQL");
}

const schema = `devlog_test_${randomUUID().replaceAll("-", "")}`;
const database = new pg.Pool({ connectionString, connectionTimeoutMillis: 3000 });
const migrations = [
  "001_create_project.sql",
  "002_create_work_session.sql",
  "003_create_project_commands.sql",
];

let schemaCreated = false;
let server: Server | undefined;
let appPool: pg.Pool | undefined;
let origin: string;

before(async () => {
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET LOCAL search_path TO ${schema}`);
    for (const file of migrations) {
      const sql = await readFile(new URL(`../sql/${file}`, import.meta.url), "utf8");
      await client.query(sql);
    }
    await client.query("COMMIT");
    schemaCreated = true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  const testUrl = new URL(connectionString);
  testUrl.searchParams.set("options", `-c search_path=${schema}`);
  process.env.DATABASE_URL = testUrl.href;

  ({ pool: appPool } = await import("../src/db.js"));
  const { app } = await import("../src/server.js");
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");

  const address = server.address();
  assert(address && typeof address !== "string");
  origin = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  try {
    const runningServer = server;
    if (runningServer?.listening) {
      await new Promise<void>((resolve, reject) => {
        runningServer.close((error) => (error ? reject(error) : resolve()));
      });
    }
  } finally {
    try {
      await appPool?.end();
      if (schemaCreated) await database.query(`DROP SCHEMA ${schema} CASCADE`);
    } finally {
      await database.end();
    }
  }
});

async function request(
  path: string,
  status: number,
  method = "GET",
  body?: Record<string, unknown>,
) {
  const response = await fetch(origin + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(result)}`);
  return result;
}

async function createProject(name: string) {
  const project = await request("/projects", 201, "POST", { name });
  return `/projects/${project.id}`;
}

test("guarda una nota y un comando y los vuelve a leer por proyecto", async () => {
  const project = await createProject("DevLog");
  const otherProject = await createProject("Otro proyecto");
  const note = { summary: "Revisé la bitácora", next_step: "Actualizar las pruebas" };
  const command = { label: "Comprobar", command_text: "pnpm run build\npnpm run lint" };

  const savedNote = await request(`${project}/sessions`, 201, "POST", note);
  const savedCommand = await request(`${project}/commands`, 201, "POST", command);

  assert.equal(savedNote.summary, note.summary);
  assert.equal(savedNote.next_step, note.next_step);
  assert.equal(savedCommand.label, command.label);
  assert.equal(savedCommand.command_text, command.command_text);
  assert.deepEqual(await request(`${project}/sessions`, 200), [savedNote]);
  assert.deepEqual(await request(`${project}/commands`, 200), [savedCommand]);
  assert.deepEqual(await request(`${otherProject}/sessions`, 200), []);
  assert.deepEqual(await request(`${otherProject}/commands`, 200), []);
});

test("responde 400 a campos vacíos y valores de tipo incorrecto", async () => {
  const project = await createProject("Validaciones");
  await request("/projects", 400, "POST", { name: "   " });
  await request("/projects", 400, "POST", { name: 42 });
  await request(`${project}/sessions`, 400, "POST", { summary: "Resumen", next_step: "  " });
  await request(`${project}/sessions`, 400, "POST", { summary: 42, next_step: "Siguiente" });
  await request(`${project}/commands`, 400, "POST", { label: "Compilar", command_text: "  " });
  await request(`${project}/commands`, 400, "POST", { label: "Compilar", command_text: 42 });
  assert.deepEqual(await request(`${project}/sessions`, 200), []);
  assert.deepEqual(await request(`${project}/commands`, 200), []);
});

test("responde 404 cuando el ID es válido y el proyecto no existe", async () => {
  const project = "/projects/2147483647";
  await request(`${project}/sessions`, 404);
  await request(`${project}/commands`, 404);
  await request(`${project}/sessions`, 404, "POST", { summary: "Resumen", next_step: "Siguiente" });
  await request(`${project}/commands`, 404, "POST", { label: "Compilar", command_text: "pnpm run build" });
  await request(project, 404, "PATCH", { github_url: "https://github.com/octocat/hello-world" });
});

test("valida que el enlace tenga el formato de un repositorio de GitHub", async () => {
  const project = await createProject("Enlace a GitHub");

  for (const github_url of [
    "https://github.com/",
    "https://github.com/octocat",
    "http://github.com/octocat/hello-world",
    "https://example.com/octocat/hello-world",
    "https://github.com:444/octocat/hello-world",
  ]) {
    const error = await request(project, 400, "PATCH", { github_url });
    assert.match(error.error, /enlace de repositorio/);
  }

  const github_url = "https://github.com/example-org/.github/?tab=readme-ov-file";
  const updated = await request(project, 200, "PATCH", { github_url });
  assert.equal(updated.github_url, github_url);
  const projects = await request("/projects", 200);
  assert.equal(projects.find(({ id }: { id: number }) => id === updated.id)?.github_url, github_url);
});
