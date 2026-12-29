-- Campo personalizado em várias localizações: listas, pastas, espaços ou todos os espaços (como no ClickUp).
-- O alcance fica em custom_fields.config -> 'alcance'. Aqui só muda a validação e entram funções e um gatilho:
-- nenhum dado é alterado. Pode ser executada mais de uma vez.

-- Mesma regra de src/dominio/alcance.ts.
create or replace function public.campo_cobre_lista(p_config jsonb, p_list uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select not coalesce((a.x -> 'fora') ? l.id::text, false) and (
      coalesce(a.x ->> 'todos' = 'true', false)
      or coalesce((a.x -> 'listas') ? l.id::text, false)
      or coalesce((a.x -> 'pastas') ? l.folder_id::text, false)
      or coalesce((a.x -> 'espacos') ? l.space_id::text, false)
      or coalesce((a.x -> 'espacos') ? (select s.parent_id::text from spaces s where s.id = l.space_id), false)
    )
    from lists l, (select coalesce(p_config -> 'alcance', '{}'::jsonb) as x) a
    where l.id = p_list
  ), false)
$$;
revoke execute on function public.campo_cobre_lista(jsonb, uuid) from public, anon;
grant execute on function public.campo_cobre_lista(jsonb, uuid) to authenticated, service_role;

-- A tela usa esta função para saber se o campo já pode atravessar espaços.
create or replace function public.campos_alcance_ativo() returns boolean
language sql immutable
as $$ select true $$;
grant execute on function public.campos_alcance_ativo() to authenticated, service_role;

-- Continua valendo o mesmo espaço. Campo sem espaço (só administrador cria) entra onde o alcance dele mandar.
create or replace function public.validar_campo_na_lista() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if not exists (
    select 1
    from lists l
    join custom_fields f on f.id = new.field_id
    where l.id = new.list_id
      and (l.space_id is not distinct from f.space_id or (f.space_id is null and campo_cobre_lista(f.config, l.id)))
  ) then
    raise exception 'O campo personalizado precisa pertencer ao mesmo espaço ou contexto da lista';
  end if;
  return new;
end $$;

-- Lista nova (ou movida) recebe os campos da pasta, do espaço e os de todos os espaços.
create or replace function public.ligar_campos_do_alcance() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into list_custom_fields (list_id, field_id, position)
  select l.id, f.id, f.position
  from lists l
  join custom_fields f on f.archived_at is null and (f.space_id is null or f.space_id = l.space_id)
  where l.id = new.id and l.archived_at is null and campo_cobre_lista(f.config, l.id)
  on conflict (list_id, field_id) do nothing;
  return null;
end $$;

drop trigger if exists ligar_campos_do_alcance on public.lists;
-- No fim da transação: ao duplicar uma lista, as ligações copiadas já estão lá.
create constraint trigger ligar_campos_do_alcance after insert or update of space_id, folder_id on public.lists
deferrable initially deferred for each row execute function public.ligar_campos_do_alcance();
