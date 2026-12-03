create table if not exists work_sessions(
    id integer generated always as identity primary key,
    project_id integer not null references projects(id),
    summary text not null check (btrim(summary)<>''),
    next_step text not null check (btrim(next_step)<>''),
    created_at timestamptz not null default now()
);