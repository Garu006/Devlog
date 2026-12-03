CREATE TABLE IF NOT EXISTS project_commands (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id integer NOT NULL REFERENCES projects(id),
  label text NOT NULL CHECK (btrim(label) <> ''),
  command_text text NOT NULL CHECK (btrim(command_text) <> ''),
  created_at timestamptz NOT NULL DEFAULT now()
);