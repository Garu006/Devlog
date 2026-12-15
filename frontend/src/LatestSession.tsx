import { useEffect, useState, type FormEvent } from "react";
import AnimatedDisclosure from "./components/AnimatedDisclosure";

type WorkSession = {
  id: number;
  summary: string;
  next_step: string;
  created_at: string;
};

const sessionDate = new Intl.DateTimeFormat("es-NI", {
  dateStyle: "medium",
  timeStyle: "short",
});

export default function LatestSession({ projectId }: { projectId: number }) {
  const [sessions, setSessions] = useState<WorkSession[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSessions() {
      try {
        const response = await fetch(`/api/projects/${projectId}/sessions`, {
          signal: controller.signal,
        });

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data: WorkSession[] = await response.json();
        setSessions(data);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }

    void loadSessions();
    return () => controller.abort();
  }, [projectId]);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  async function saveSession(
    event: FormEvent<HTMLFormElement>,
    closeEditor: () => void,
  ) {
    event.preventDefault();

    const form = event.currentTarget;
    const fields = new FormData(form);
    const summary = String(fields.get("summary") ?? "").trim();
    const nextStep = String(fields.get("next_step") ?? "").trim();

    if (!summary || !nextStep) {
      setSaveError("Completa ambos campos.");
      return;
    }

    setSaving(true);
    setSaveError("");

    try {
      const response = await fetch(`/api/projects/${projectId}/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ summary, next_step: nextStep }),
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const saved: WorkSession = await response.json();
      setSessions((current) => [saved, ...(current ?? [])]);
      form.reset();
      closeEditor();
    } catch {
      setSaveError("No se pudo guardar la nota. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  if (error) return <p role="alert">No se pudo cargar la última nota.</p>;
  if (sessions === null) return <p>Cargando nota…</p>;

  const latest = sessions[0];

  return (
    <>
      {latest ? (
        <>
          <p>
            <time dateTime={latest.created_at}>
              {sessionDate.format(new Date(latest.created_at))}
            </time>
          </p>

          <p className="latest-next-step">
            <strong>Qué sigue</strong>
            <span>{latest.next_step}</span>
          </p>

          <p>
            <strong>Qué hice</strong> — {latest.summary}
          </p>
        </>
      ) : (
        <p>Este proyecto aún no tiene notas.</p>
      )}

      <AnimatedDisclosure
        label="Nueva nota"
        openLabel="Cerrar nueva nota"
        className="note-editor"
      >
        {(closeEditor) => (
          <form onSubmit={(event) => void saveSession(event, closeEditor)}>
            <fieldset disabled={saving}>
              <legend>Datos de la nota</legend>

              <p>
                <label>
                  Qué hice
                  <textarea name="summary" rows={3} required />
                </label>
              </p>

              <p>
                <label>
                  Qué sigue
                  <textarea name="next_step" rows={3} required />
                </label>
              </p>

              <button type="submit">
                {saving ? "Guardando…" : "Guardar nota"}
              </button>
            </fieldset>

            {saveError && <p role="alert">{saveError}</p>}
          </form>
        )}
      </AnimatedDisclosure>

      {sessions.length > 1 && (
        <section>
          <h3>Notas anteriores</h3>

          <ol>
            {sessions.slice(1).map((session) => (
              <li key={session.id}>
                <time dateTime={session.created_at}>
                  {sessionDate.format(new Date(session.created_at))}
                </time>

                <p>
                  <strong>Qué hice</strong> — {session.summary}
                </p>
                <p>
                  <strong>Qué sigue</strong> — {session.next_step}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
