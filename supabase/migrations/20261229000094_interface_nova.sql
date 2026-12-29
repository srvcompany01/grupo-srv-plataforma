-- Dados da interface nova que ainda não tinham onde ficar. Só cria tabela, colunas e gatilhos: nada é apagado nem renomeado.
--
-- interface_dados: um valor JSON por (escopo, alvo, chave).
--   tarefa → checklist, ligações, tipo, formato, canal, departamento, seguidores
--   lista  → automações, visualizações novas, planilha, mapa, coleção, arquivos
--   equipe → modelos de visualização, agentes (alvo = zeros)
--   pessoa → o que é só de quem está logado (alvo = o próprio usuário)

create table public.interface_dados (
  escopo text not null check (escopo in ('tarefa', 'lista', 'equipe', 'pessoa')),
  alvo uuid not null,
  chave text not null check (chave ~ '^[A-Za-z0-9_:.-]{1,60}$'),
  valor jsonb not null check (pg_column_size(valor) <= 524288),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.profiles (id) on delete set null default auth.uid(),
  primary key (escopo, alvo, chave)
);

alter table public.interface_dados enable row level security;

create function public.pode_interface_dados(p_escopo text, p_alvo uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select is_team() and case p_escopo
    when 'tarefa' then can_read_task(p_alvo)
    when 'lista' then can_read_list(p_alvo)
    when 'pessoa' then p_alvo = auth.uid()
    when 'equipe' then true
    else false
  end
$$;
revoke execute on function public.pode_interface_dados(text, uuid) from public, anon;
grant execute on function public.pode_interface_dados(text, uuid) to authenticated, service_role;

create policy interface_dados_ler on public.interface_dados for select to authenticated
  using (pode_interface_dados(escopo, alvo));
create policy interface_dados_criar on public.interface_dados for insert to authenticated
  with check (pode_interface_dados(escopo, alvo));
create policy interface_dados_editar on public.interface_dados for update to authenticated
  using (pode_interface_dados(escopo, alvo)) with check (pode_interface_dados(escopo, alvo));
create policy interface_dados_excluir on public.interface_dados for delete to authenticated
  using (pode_interface_dados(escopo, alvo));

-- ============================================================ avisos

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('mention', 'chat_mention', 'alerta', 'seguindo', 'atribuido', 'automacao'));

-- ============================================================ comentário com responsável

alter table public.comments add column assigned_to uuid references public.profiles (id) on delete set null;

-- Quem pode atribuir é quem escreveu o comentário; a pessoa escolhida precisa enxergar a tarefa.
create function public.atribuir_comentario(p_comentario uuid, p_pessoa uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  c record;
begin
  select id, task_id, author_id into c from comments where id = p_comentario;
  if not found or c.author_id is distinct from auth.uid() or not can_read_task(c.task_id) then
    raise exception 'Só quem escreveu o comentário pode atribuir' using errcode = '42501';
  end if;
  if not usuario_le_tarefa(p_pessoa, c.task_id) then
    raise exception 'Essa pessoa não tem acesso à tarefa';
  end if;
  update comments set assigned_to = p_pessoa where id = c.id;
  if p_pessoa <> auth.uid() then
    insert into notifications (user_id, kind, task_id, comment_id, actor_id, message)
    values (p_pessoa, 'atribuido', c.task_id, c.id, auth.uid(), 'atribuiu um comentário a você');
  end if;
end $$;
revoke execute on function public.atribuir_comentario(uuid, uuid) from public, anon;
grant execute on function public.atribuir_comentario(uuid, uuid) to authenticated, service_role;

-- ============================================================ seguir a tarefa

create function public.seguir_tarefa(p_task uuid, p_seguir boolean) returns void
language plpgsql security definer set search_path = public
as $$
declare
  eu jsonb := to_jsonb(auth.uid()::text);
begin
  if not (is_team() and can_read_task(p_task)) then
    raise exception 'Sem acesso à tarefa' using errcode = '42501';
  end if;
  insert into interface_dados (escopo, alvo, chave, valor) values ('tarefa', p_task, 'seguidores', '[]')
  on conflict (escopo, alvo, chave) do nothing;
  update interface_dados set valor = case
      when p_seguir then case when valor @> jsonb_build_array(eu) then valor else valor || jsonb_build_array(eu) end
      else coalesce((select jsonb_agg(x) from jsonb_array_elements(valor) x where x <> eu), '[]'::jsonb)
    end, atualizado_em = now(), atualizado_por = auth.uid()
  where escopo = 'tarefa' and alvo = p_task and chave = 'seguidores';
end $$;
revoke execute on function public.seguir_tarefa(uuid, boolean) from public, anon;
grant execute on function public.seguir_tarefa(uuid, boolean) to authenticated, service_role;

create function public.avisar_seguidores() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into notifications (user_id, kind, task_id, comment_id, actor_id, message)
  select p.id, 'seguindo', new.task_id, new.id, new.author_id, 'comentou numa tarefa que você segue'
  from interface_dados d
  cross join lateral jsonb_array_elements_text(d.valor) s(id)
  join profiles p on p.id::text = s.id and p.active
  where d.escopo = 'tarefa' and d.alvo = new.task_id and d.chave = 'seguidores'
    and jsonb_typeof(d.valor) = 'array'
    and p.id is distinct from new.author_id
    and usuario_le_tarefa(p.id, new.task_id);
  return new;
end $$;
create trigger avisar_seguidores after insert on public.comments
for each row execute function public.avisar_seguidores();

-- ============================================================ automações

-- Regra: {"id","ligada":true,"quando":"criada|status|concluida|aprovada|vence_hoje","statusId"?,
--         "entao":"avisar|status|atribuir|subtarefa|canal","paraStatusId"?,"pessoaId"?,"texto"?,"canalId"?}
create function public.executar_regra(p_task uuid, p_regra jsonb) returns void
language plpgsql security definer set search_path = public
as $$
declare
  t record;
  pessoa uuid;
  destino uuid;
  nova uuid;
  ultima text;
  frase text := nullif(btrim(coalesce(p_regra ->> 'texto', '')), '');
begin
  select id, title, list_id, status_id, client_id into t from tasks where id = p_task and archived_at is null;
  if not found then return; end if;

  case p_regra ->> 'entao'
    when 'avisar' then
      insert into notifications (user_id, kind, task_id, actor_id, message)
      select a.user_id, 'automacao', t.id, auth.uid(), left('Automação da lista: ' || coalesce(frase, t.title), 500)
      from task_assignees a where a.task_id = t.id;
    when 'status' then
      select id into destino from list_statuses where id::text = p_regra ->> 'paraStatusId' and list_id = t.list_id;
      if destino is not null and destino <> t.status_id then
        update tasks set status_id = destino where id = t.id;
      end if;
    when 'atribuir' then
      select id into pessoa from profiles where id::text = p_regra ->> 'pessoaId' and active;
      if pessoa is not null and usuario_le_tarefa(pessoa, t.id) then
        insert into task_assignees (task_id, user_id) values (t.id, pessoa) on conflict do nothing;
      end if;
    when 'subtarefa' then
      -- A posição vai depois da última irmã (chave fracionária com um dígito a mais continua válida).
      select max(position) into ultima from tasks where parent_task_id = t.id;
      insert into tasks (list_id, parent_task_id, title, position)
      values (t.list_id, t.id, coalesce(left(frase, 200), 'Subtarefa de ' || left(t.title, 180)), coalesce(ultima || 'V', 'a0'))
      returning id into nova;
      insert into task_assignees (task_id, user_id) select nova, user_id from task_assignees where task_id = t.id;
    when 'canal' then
      if auth.uid() is not null then
        insert into chat_messages (channel_id, author_id, body)
        select c.id, auth.uid(), 'Automação: ' || coalesce(frase, t.title)
        from chat_channels c where c.id::text = p_regra ->> 'canalId' and c.archived_at is null;
      end if;
    else null;
  end case;
end $$;
revoke execute on function public.executar_regra(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.executar_regra(uuid, jsonb) to service_role;

create function public.disparar_automacoes(p_task uuid, p_list uuid, p_quando text, p_status uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  regra jsonb;
begin
  -- Uma regra pode mudar o status e acionar outra: a cadeia para no terceiro nível.
  if pg_trigger_depth() > 3 then return; end if;
  for regra in
    select r from interface_dados d cross join lateral jsonb_array_elements(d.valor) r
    where d.escopo = 'lista' and d.alvo = p_list and d.chave = 'automacoes' and jsonb_typeof(d.valor) = 'array'
      and r ->> 'quando' = p_quando and coalesce((r ->> 'ligada')::boolean, false)
      and (p_quando <> 'status' or r ->> 'statusId' = p_status::text)
  loop
    begin
      perform executar_regra(p_task, regra);
    exception when others then
      -- Uma regra com problema nunca impede de salvar a tarefa.
      raise warning 'Automação % falhou: %', regra ->> 'id', sqlerrm;
    end;
  end loop;
end $$;
revoke execute on function public.disparar_automacoes(uuid, uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.disparar_automacoes(uuid, uuid, text, uuid) to service_role;

create function public.automacoes_da_tarefa() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform disparar_automacoes(new.id, new.list_id, 'criada', new.status_id);
  elsif new.status_id is distinct from old.status_id then
    perform disparar_automacoes(new.id, new.list_id, 'status', new.status_id);
    if new.completed_at is not null and old.completed_at is null then
      perform disparar_automacoes(new.id, new.list_id, 'concluida', new.status_id);
    end if;
  end if;
  return null;
end $$;
-- Adiado para o fim da transação: a tarefa nova já tem os responsáveis.
create constraint trigger automacoes_da_tarefa after insert or update on public.tasks
deferrable initially deferred for each row execute function public.automacoes_da_tarefa();

create function public.automacoes_do_post() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.approval = 'aprovado' and old.approval is distinct from 'aprovado' then
    perform disparar_automacoes(t.id, t.list_id, 'aprovada', t.status_id) from tasks t where t.id = new.task_id;
  end if;
  return null;
end $$;
create trigger automacoes_do_post after update of approval on public.content_posts
for each row execute function public.automacoes_do_post();

-- Chamada uma vez por dia pela rotina agendada.
create function public.automacoes_do_dia(p_hoje date) returns integer
language plpgsql security definer set search_path = public
as $$
declare
  t record;
  n integer := 0;
begin
  for t in
    select tasks.id, tasks.list_id, tasks.status_id from tasks
    join interface_dados d on d.escopo = 'lista' and d.alvo = tasks.list_id and d.chave = 'automacoes'
    where tasks.due_date = p_hoje and tasks.completed_at is null and tasks.archived_at is null
  loop
    perform disparar_automacoes(t.id, t.list_id, 'vence_hoje', t.status_id);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.automacoes_do_dia(date) from public, anon, authenticated;
grant execute on function public.automacoes_do_dia(date) to service_role;
