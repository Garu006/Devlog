import { useEffect, useState } from "react"
import ProjectCommands from "./ProjectsCommands";
import RepositoryEditor from "./RepositoryEditor";

type Project = {
  id: number;
  name: string;
  github_url: string | null;
};

import LatestSession from "./LatestSession";

export default function App() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState("");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [creatingProject, setCreatingProject] = useState(false);
  const [createProjectError, setCreateProjectError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadProjects() {
      try {
        const response = await fetch("/api/projects", {
          signal: controller.signal,
        });

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data: Project[] = await response.json();
        setProjects(data);
      } catch {
        if (!controller.signal.aborted) {
          setError("No se pudieron cargar los proyectos.");
        }
      }
    }

    void loadProjects();
    return () => controller.abort();
  }, []);

  async function createProject(form: HTMLFormElement) {
    const fields = new FormData(form);
    const name = String(fields.get("name") ?? "").trim();

    if (!name) {
      setCreateProjectError("Escribe el nombre del proyecto.");
      return;
    }

    setCreatingProject(true);
    setCreateProjectError("");

    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const created: Project = await response.json();
      setProjects((current) => [created, ...(current ?? [])]);
      setSelectedProject(created);
      form.reset();
    } catch {
      setCreateProjectError("No se pudo crear el proyecto. Inténtalo de nuevo.");
    } finally {
      setCreatingProject(false);
    }
  }

  function updateRepository(projectId: number, githubUrl: string) {
    setProjects((current) =>
      current?.map((project) =>
        project.id === projectId ? { ...project, github_url: githubUrl } : project,
      ) ?? null,
    );

    setSelectedProject((current) =>
      current?.id === projectId ? { ...current, github_url: githubUrl } : current,
    );
  }

  return (
    <div className="devlog-shell">
      <aside className="project-nav">
        <h1>DevLog</h1>
        <h2>Mis proyectos</h2>
  
        {error && <p role="alert">{error}</p>}
        {!error && projects === null && <p>Cargando proyectos…</p>}
        {projects?.length === 0 && <p>Aún no hay proyectos.</p>}
  
        {projects !== null && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void createProject(event.currentTarget);
            }}
          >
            <label>
              Nombre del proyecto
              <input name="name" required disabled={creatingProject} />
            </label>
  
            <button type="submit" disabled={creatingProject}>
              {creatingProject ? "Creando…" : "Crear proyecto"}
            </button>
  
            {createProjectError && <p role="alert">{createProjectError}</p>}
          </form>
        )}
  
        {projects && projects.length > 0 && (
          <ul>
              {projects.map((project) => (
              <li key={project.id}>
                <button
                  type="button"
                  aria-current={selectedProject?.id === project.id}
                  onClick={() => setSelectedProject(project)}
                >
                  {project.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
  
      <main className="workspace">
        {selectedProject ? (
          <section key={selectedProject.id}>
            <header className="project-header">
              <h2>{selectedProject.name}</h2>

              <div className="project-actions">
                {selectedProject.github_url && (
                  <a
                    className="project-link"
                    href={selectedProject.github_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Abrir Repositorio
                  </a>
                )}
                <RepositoryEditor
                  projectId={selectedProject.id}
                  githubUrl={selectedProject.github_url}
                  onSaved={updateRepository}
                />
              </div>
            </header>
  
            <div className="project-columns">
              <div className="panel">
                <h2>Bitácora</h2>
                <LatestSession projectId={selectedProject.id} />
              </div>
  
              <div className="panel">
                <ProjectCommands projectId={selectedProject.id} />
              </div>
            </div>
          </section>
        ) : (
          <p>Selecciona un proyecto para ver su bitácora y sus comandos.</p>
        )}
      </main>
    </div>
  );
}
