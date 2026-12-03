CREATE TABLE IF NOT EXISTS projects (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL CHECK (btrim(name) <> ''),
  description text,
  local_path text,
  github_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);