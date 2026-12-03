import { useEffect, useState } from "react";

type ProjectCommand = {
  id: number;
  label: string;
  command_text: string;
};

export default function ProjectCommands({ projectId }: { projectId: number }) {
  const [commands, setCommands] = useState<ProjectCommand[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadCommands() {
      try {
        const response = await fetch(`/api/projects/${projectId}/commands`, {
          signal: controller.signal,
        });

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data: ProjectCommand[] = await response.json();
        setCommands(data);
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      }
    }

    void loadCommands();
    return () => controller.abort();
  }, [projectId]);

  async function copyCommand(command: ProjectCommand) {
    try {
      await navigator.clipboard.writeText(command.command_text);
      setCopyMessage(`Copiado: ${command.label}`);
    } catch {
      setCopyMessage("No se pudo copiar. Puedes seleccionar el texto y copiarlo manualmente.");
    }
  }

  async function saveCommand(form: HTMLFormElement) {
    const fields = new FormData(form);
    const label = String(fields.get("label") ?? "").trim();
    const commandText = String(fields.get("command_text") ?? "");
  
    if (!label || !commandText.trim()) {
      setSaveError("Escribe un nombre y un comando.");
      return;
    }
  
    setSaving(true);
    setSaveError("");
  
    try {
      const response = await fetch(`/api/projects/${projectId}/commands`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, command_text: commandText }),
      });
  
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
  
      const saved: ProjectCommand = await response.json();
      setCommands((current) => [saved, ...(current ?? [])]);
      form.reset();
    } catch {
      setSaveError("No se pudo guardar el comando. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h2>Comandos guardados</h2>

      {commands !== null && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void saveCommand(event.currentTarget);
          }}
        >
          <fieldset disabled={saving}>
            <legend>Nuevo comando</legend>
      
            <p>
              <label>
                Nombre
                <input name="label" required />
              </label>
            </p>
      
            <p>
              <label>
                Comando
                <textarea name="command_text" rows={3} required />
              </label>
            </p>
      
            <button type="submit">
              {saving ? "Guardando…" : "Guardar comando"}
            </button>
          </fieldset>
      
          {saveError && <p role="alert">{saveError}</p>}
        </form>
      )}

      {loadError && <p role="alert">No se pudieron cargar los comandos.</p>}
      {!loadError && commands === null && <p>Cargando comandos…</p>}
      {commands?.length === 0 && <p>Este proyecto aún no tiene comandos.</p>}

      {commands && commands.length > 0 && (
        <ul>
          {commands.map((command) => (
            <li key={command.id}>
              <strong>{command.label}</strong>
              <pre><code>{command.command_text}</code></pre>
              <button type="button" onClick={() => void copyCommand(command)}>
                Copiar
              </button>
            </li>
          ))}
        </ul>
      )}

      <p role="status">{copyMessage}</p>
    </section>
  );
}