-- Respostas parciais: guarda o que a pessoa já preencheu (opcional por formulário) para recuperar quem desistiu no meio.
create table public.form_partials (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.forms(id),
  session_id uuid not null,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  step integer not null default 0,
  score integer not null default 0,
  attribution jsonb not null default '{}'::jsonb check (jsonb_typeof(attribution) = 'object'),
  completed_at timestamptz,
  contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (form_id, session_id)
);
create index form_partials_abertas_idx on public.form_partials(form_id, updated_at desc) where completed_at is null;
alter table public.form_partials enable row level security;
create policy form_partials_admin_read on public.form_partials for select to authenticated using (public.is_admin());
create policy form_partials_admin_update on public.form_partials for update to authenticated using (public.is_admin()) with check (public.is_admin());
