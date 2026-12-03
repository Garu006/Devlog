import { useState } from "react";

type Props = {
  projectId: number;
  githubUrl: string | null;
  onSaved: (projectId: number, githubUrl: string) => void;
};

export default function RepositoryForm({ projectId, githubUrl, onSaved }: Props) {
  const [url, setUrl] = useState(githubUrl ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function saveRepository() {
    setSaving(true);
    setError("");

    try {
      const response = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ github_url: url.trim() }),
      });

      const data: { github_url?: string; error?: string } = await response.json();

      if (!response.ok || typeof data.github_url !== "string") {
        setError(data.error ?? "No se pudo guardar el enlace.");
        return;
      }

      setUrl(data.github_url);
      onSaved(projectId, data.github_url);
    } catch {
      setError("No se pudo guardar el enlace. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => {
      event.preventDefault();
      void saveRepository();
    }}>
      <label>
        Repositorio de GitHub
        <input
          type="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://github.com/usuario/repositorio"
          required
          disabled={saving}
        />
      </label>

      <button type="submit" disabled={saving}>
        {saving ? "Guardando…" : "Guardar enlace"}
      </button>

      {error && <p role="alert">{error}</p>}
    </form>
  );
}