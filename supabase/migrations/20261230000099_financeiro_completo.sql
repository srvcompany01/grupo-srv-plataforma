-- Financeiro completo.
-- Parte do banco (o que o bot do Mercado Pago envia): quem está logado SÓ LÊ; só o servidor grava.
-- Parte de cadastro (lançamentos, CRM, orçamentos, metas): o dono cria e edita.
-- Só o dono enxerga. Ele é definido no fim deste arquivo, pelo e-mail.

create table if not exists public.finance_owner (
  user_id uuid primary key references public.profiles (id) on delete cascade
);
alter table public.finance_owner enable row level security; -- sem regras: ninguém lê nem grava direto

create or replace function public.is_finance_owner() returns boolean
language sql stable security definer set search_path = public
as $$ select is_admin() and exists (select 1 from finance_owner where user_id = auth.uid()) $$;

-- Enquanto nenhum dono for definido, os lançamentos continuam como hoje (todos os admins).
create or replace function public.can_see_finance() returns boolean
language sql stable security definer set search_path = public
as $$ select is_admin() and (not exists (select 1 from finance_owner) or exists (select 1 from finance_owner where user_id = auth.uid())) $$;

-- ============================================================ banco (somente leitura na plataforma)
create table if not exists public.bank_transactions (
  id uuid primary key default gen_random_uuid(),
  external_id text not null unique check (length(external_id) between 1 and 120),
  occurred_at timestamptz not null,
  description text not null default '' check (length(description) <= 300),
  merchant text not null default '' check (length(merchant) <= 160),
  amount_cents bigint not null check (amount_cents > 0 and amount_cents < 100000000000),
  kind text not null check (kind in ('receita', 'despesa', 'transferencia', 'guardado', 'resgate', 'fatura')),
  category text not null default '' check (length(category) <= 60),
  subcategory text not null default '' check (length(subcategory) <= 60),
  scope text check (scope in ('pessoal', 'empresarial')),
  method text not null default '' check (length(method) <= 40),
  institution text not null default 'Mercado Pago' check (length(institution) <= 60),
  status text not null default 'confirmada' check (status in ('confirmada', 'pendente', 'estornada')),
  confidence int check (confidence between 0 and 100),
  reason text not null default '' check (length(reason) <= 300),
  pocket text not null default '' check (length(pocket) <= 80),
  received_at timestamptz not null default now()
);
create index if not exists bank_transactions_data_idx on public.bank_transactions (occurred_at desc);

-- Retrato do momento: saldos, cofrinhos e cartão. Guarda o histórico.
create table if not exists public.bank_snapshots (
  id uuid primary key default gen_random_uuid(),
  taken_at timestamptz not null unique,
  available_cents bigint,
  reserved_cents bigint,
  pockets jsonb check (pockets is null or jsonb_typeof(pockets) = 'array'),
  card jsonb check (card is null or jsonb_typeof(card) = 'object'),
  received_at timestamptz not null default now()
);

create table if not exists public.bank_insights (
  id uuid primary key default gen_random_uuid(),
  external_id text not null unique check (length(external_id) between 1 and 120),
  created_at timestamptz not null default now(),
  title text not null check (length(title) between 1 and 160),
  body text not null default '' check (length(body) <= 1500),
  impact_cents bigint,
  priority text not null default 'media' check (priority in ('alta', 'media', 'baixa')),
  evidence text not null default '' check (length(evidence) <= 600),
  period text not null default '' check (length(period) <= 60)
);

create table if not exists public.bank_sync (
  id uuid primary key default gen_random_uuid(),
  received_at timestamptz not null default now(),
  transactions int not null default 0,
  insights int not null default 0,
  snapshot boolean not null default false
);
create index if not exists bank_sync_data_idx on public.bank_sync (received_at desc);

do $$
declare t text;
begin
  foreach t in array array['bank_transactions', 'bank_snapshots', 'bank_insights', 'bank_sync'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_dono_le', t);
    execute format('create policy %I on public.%I for select to authenticated using (is_finance_owner())', t || '_dono_le', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated, anon', t);
  end loop;
end $$;

-- ============================================================ cadastro e planejamento
alter table public.finance_entries add column if not exists bank_tx_id uuid unique references public.bank_transactions (id) on delete set null;

drop policy if exists finance_entries_admin on public.finance_entries;
drop policy if exists finance_entries_dono on public.finance_entries;
create policy finance_entries_dono on public.finance_entries for all to authenticated
  using (can_see_finance()) with check (can_see_finance());

create table if not exists public.finance_pipeline (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  client_id uuid references public.clients (id) on delete set null,
  amount_cents bigint not null check (amount_cents > 0 and amount_cents < 100000000000),
  probability int not null default 50 check (probability between 0 and 100),
  expected_on date not null,
  months int not null default 1 check (months between 1 and 36),
  status text not null default 'aberta' check (status in ('aberta', 'ganha', 'perdida')),
  created_at timestamptz not null default now()
);

create table if not exists public.finance_budgets (
  id uuid primary key default gen_random_uuid(),
  category text not null check (length(btrim(category)) between 1 and 60),
  scope text not null default 'empresarial' check (scope in ('pessoal', 'empresarial')),
  limit_cents bigint not null check (limit_cents > 0),
  unique (category, scope)
);

create table if not exists public.finance_goals (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  target_cents bigint not null check (target_cents > 0),
  saved_cents bigint not null default 0 check (saved_cents >= 0),
  due_on date,
  created_at timestamptz not null default now()
);

-- Tráfego e funil por mês, quando a plataforma não tiver o número ou ele precisar de correção.
create table if not exists public.finance_marketing (
  month text primary key check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  spend_cents bigint check (spend_cents >= 0),
  leads int check (leads >= 0),
  sales int check (sales >= 0)
);

create table if not exists public.finance_settings (
  id boolean primary key default true check (id),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object')
);

do $$
declare t text;
begin
  foreach t in array array['finance_pipeline', 'finance_budgets', 'finance_goals', 'finance_marketing', 'finance_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_dono', t);
    execute format('create policy %I on public.%I for all to authenticated using (is_finance_owner()) with check (is_finance_owner())', t || '_dono', t);
  end loop;
end $$;

-- ============================================================ dono do financeiro
-- >>> TROQUE o texto SEU-EMAIL pelo e-mail com que você entra na plataforma, antes de rodar <<<
insert into public.finance_owner (user_id)
select p.id from public.profiles p join auth.users u on u.id = p.id
where lower(u.email) = lower('SEU-EMAIL') and p.role = 'admin'
on conflict do nothing;

-- Deve listar o seu nome. Se vier vazio, o e-mail está diferente: corrija e rode de novo.
select p.full_name as dono_do_financeiro from public.finance_owner o join public.profiles p on p.id = o.user_id;
