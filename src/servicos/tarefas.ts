import { idsDaArvore } from '@/dominio/arvore-tarefa'
import { passaPeloOu, prazoEm, type Filtros } from '@/dominio/filtros'
import { posicaoEntre } from '@/dominio/posicao'
import type { Prioridade, TarefaResumo } from '@/dominio/tarefas'
import type { Supabase } from '@/infra/supabase/servidor'
import type { Json } from '@/infra/supabase/tipos'
import { dados } from './resultado'

/** `todas`: toda a operação (Painel de Gestão); a RLS ainda limita ao que a pessoa pode ver. */
export type Escopo = { listaId: string } | { espacoId: string } | { responsavelId: string } | { todas: true }

const CAMPOS_RESUMO = `id, title, parent_task_id, status_id, priority, due_date, due_time, position, completed_at, list_id, created_at, updated_at, start_date, estimate_minutes,
  criador:profiles!tasks_created_by_fkey(full_name),
  time_entries(duration_seconds),
  clients(id, name, color),
  lists!inner(name, space_id, reference_month, archived_at),
  task_assignees(profiles(id, full_name, avatar_url)),
  task_tags(tags(id, name, color)),
  comments(count)`

/** Tarefas não arquivadas do escopo, com os filtros aplicados no banco. A RLS esconde o resto. */
export async function listarTarefas(sb: Supabase, escopo: Escopo, filtrosPedidos: Filtros, hoje: string): Promise<TarefaResumo[]> {
  // Lógica "ou": o banco só aplica escopo, mês e busca; os demais filtros viram "basta um" aqui em memória.
  const ou = filtrosPedidos.logica === 'ou'
  const filtros: Filtros = ou ? { ...filtrosPedidos, responsaveis: [], status: [], prioridades: [], tags: [], clientes: [], prazo: null } : filtrosPedidos
  // Aliases extras (!inner) filtram sem cortar a lista completa de responsáveis/etiquetas exibida.
  let campos = CAMPOS_RESUMO
  if (filtros.responsaveis.length || 'responsavelId' in escopo) campos += ', filtro_resp:task_assignees!inner(user_id)'
  if (filtros.tags.length) campos += ', filtro_tag:task_tags!inner(tag_id)'

  // Lista arquivada (ou de pasta/departamento arquivado, que arquivam as listas) some das telas.
  let q = sb.from('tasks').select(campos).is('archived_at', null).is('lists.archived_at', null)

  if ('listaId' in escopo) q = q.eq('list_id', escopo.listaId)
  if ('espacoId' in escopo) {
    const filhos = dados(await sb.from('spaces').select('id').eq('parent_id', escopo.espacoId))
    q = q.in('lists.space_id', [escopo.espacoId, ...filhos.map((f) => f.id)])
  }
  if ('responsavelId' in escopo) q = q.eq('filtro_resp.user_id', escopo.responsavelId)
  if (filtros.responsaveis.length) q = q.in('filtro_resp.user_id', filtros.responsaveis)
  if (filtros.tags.length) q = q.in('filtro_tag.tag_id', filtros.tags)
  if (filtros.status.length) q = q.in('status_id', filtros.status)
  if (filtros.prioridades.length) q = q.in('priority', filtros.prioridades)
  if (filtros.clientes.length) q = q.in('client_id', filtros.clientes)
  if (filtros.mes) q = q.eq('lists.reference_month', filtros.mes)
  if (filtros.busca) q = q.ilike('title', `%${filtros.busca}%`)

  const prazo = prazoEm(filtros.prazo, hoje)
  if (prazo.semPrazo) q = q.is('due_date', null)
  if (prazo.de) q = q.gte('due_date', prazo.de)
  if (prazo.ate) q = q.lte('due_date', prazo.ate)
  // "Atrasadas" = prazo vencido e ainda não concluída.
  if (filtros.prazo === 'atrasadas') q = q.is('completed_at', null)

  const linhas = dados(await q.order('position').limit(2000)) as unknown as LinhaResumo[]
  const tarefas = linhas.map(paraResumo)
  return ou ? tarefas.filter((t) => passaPeloOu(t, filtrosPedidos, hoje)) : tarefas
}

type LinhaResumo = {
  id: string
  title: string
  parent_task_id: string | null
  status_id: string
  priority: string
  due_date: string | null
  due_time?: string | null
  position: string
  completed_at: string | null
  list_id: string
  /** Tag de cliente da própria tarefa (não da lista). */
  clients: { id: string; name: string; color: string } | null
  lists: { name: string } | null
  task_assignees: { profiles: { id: string; full_name: string; avatar_url: string | null } | null }[]
  task_tags: { tags: { id: string; name: string; color: string } | null }[]
  comments: { count: number }[]
  created_at: string
  updated_at: string
  start_date: string | null
  estimate_minutes: number | null
  criador: { full_name: string } | null
  time_entries: { duration_seconds: number | null }[]
}

function paraResumo(t: LinhaResumo): TarefaResumo {
  return {
    id: t.id,
    titulo: t.title,
    paiId: t.parent_task_id,
    statusId: t.status_id,
    prioridade: t.priority as Prioridade,
    prazo: t.due_date,
    horario: t.due_time?.slice(0, 5) ?? null,
    posicao: t.position,
    concluidaEm: t.completed_at,
    comentarios: t.comments?.[0]?.count ?? 0,
    criadaEm: t.created_at,
    atualizadaEm: t.updated_at,
    inicio: t.start_date,
    estimativaMin: t.estimate_minutes,
    criadoPorNome: t.criador?.full_name ?? '',
    tempoSeg: (t.time_entries ?? []).reduce((s, x) => s + (x.duration_seconds ?? 0), 0),
    listaId: t.list_id,
    listaNome: t.lists?.name ?? '',
    clienteId: t.clients?.id ?? '',
    clienteNome: t.clients?.name ?? '',
    clienteCor: t.clients?.color ?? '#64748b',
    camposPersonalizados: {},
    responsaveis: t.task_assignees.flatMap((a) => (a.profiles ? [{ id: a.profiles.id, nome: a.profiles.full_name, avatar: a.profiles.avatar_url }] : [])),
    tags: t.task_tags.flatMap((x) => (x.tags ? [{ id: x.tags.id, nome: x.tags.name, cor: x.tags.color }] : [])),
  }
}

export async function criarTarefa(
  sb: Supabase,
  d: { listaId: string; titulo: string; responsaveis: string[]; paiId?: string | null; statusId?: string | null },
): Promise<string> {
  const { data: ultima, error: e1 } = await sb
    .from('tasks')
    .select('position')
    .eq('list_id', d.listaId)
    .order('position', { ascending: false })
    .limit(1)
  if (e1) throw e1
  const { data, error } = await sb.rpc('criar_tarefa', {
    p_list: d.listaId,
    p_title: d.titulo,
    p_assignees: d.responsaveis,
    p_parent: d.paiId ?? undefined,
    p_status: d.statusId ?? undefined,
    p_position: posicaoEntre(ultima[0]?.position ?? null, null),
  })
  if (error) throw error
  return data
}

export type CamposTarefa = Partial<{
  titulo: string
  descricao: unknown
  statusId: string
  prioridade: Prioridade
  inicio: string | null
  prazo: string | null
  /** HH:MM (Belém). Limpar o prazo limpa também o horário. */
  horario: string | null
  estimativaMin: number | null
  visivelCliente: boolean
}>

export async function atualizarTarefa(sb: Supabase, id: string, c: CamposTarefa) {
  const campos = {
    title: c.titulo,
    description: c.descricao as Json | undefined,
    status_id: c.statusId,
    priority: c.prioridade,
    start_date: c.inicio,
    due_date: c.prazo,
    // Sem data não há horário.
    due_time: c.prazo === null ? null : c.horario === undefined ? undefined : c.horario,
    estimate_minutes: c.estimativaMin,
    visible_to_client: c.visivelCliente,
  }
  // Nada a gravar (ex.: só a tag de cliente ou só os responsáveis mudaram): um UPDATE vazio não casa nenhuma linha e daria "sem permissão".
  if (Object.values(campos).every((v) => v === undefined)) return
  // Campos undefined não vão na requisição.
  const { error, count } = await sb.from('tasks').update(campos, { count: 'exact' }).eq('id', id)
  if (error) throw error
  if (!count) throw { code: '42501' }
}

export async function definirResponsaveis(sb: Supabase, id: string, ids: string[]) {
  const { error } = await sb.rpc('definir_responsaveis', { p_task: id, p_assignees: ids })
  if (error) throw error
}

export async function moverTarefa(sb: Supabase, id: string, statusId: string, posicao: string) {
  const { error } = await sb.rpc('mover_tarefa', { p_task: id, p_status: statusId, p_position: posicao })
  if (error) throw error
}

export async function moverParaLista(sb: Supabase, id: string, listaId: string) {
  const { error, count } = await sb.from('tasks').update({ list_id: listaId, parent_task_id: null }, { count: 'exact' }).eq('id', id)
  if (error) throw error
  if (!count) throw { code: '42501' }
}

export async function arquivarTarefa(sb: Supabase, id: string) {
  const { error, count } = await sb.from('tasks').update({ archived_at: new Date().toISOString() }, { count: 'exact' }).eq('id', id)
  if (error) throw error
  if (!count) throw { code: '42501' }
}

/** Desarquiva a tarefa e as subtarefas arquivadas junto com ela. Devolve quantas voltaram. */
export async function desarquivarTarefa(sb: Supabase, id: string): Promise<number> {
  const { data, error } = await sb.rpc('desarquivar_tarefa', { p_id: id })
  if (error) throw error
  return data
}

/** Arquiva várias tarefas-raiz; o gatilho do banco inclui todas as subtarefas. */
export async function arquivarTarefas(sb: Supabase, ids: string[]) {
  const { error, count } = await sb
    .from('tasks')
    .update({ archived_at: new Date().toISOString() }, { count: 'exact' })
    .in('id', ids)
    .is('archived_at', null)
  if (error) throw error
  if (!count) throw { code: '42501' }
}

/**
 * Duplica a tarefa com tudo (responsáveis, etiquetas, cliente, datas, descrição, valores dos campos) e as subtarefas.
 * A cópia entra no fim da lista, no mesmo status; só a tarefa-raiz ganha " (cópia)" no título.
 * Devolve o id da cópia.
 */
export async function duplicarTarefa(sb: Supabase, id: string): Promise<string> {
  const copiar = async (origemId: string, paiId: string | null, sufixo: string): Promise<string> => {
    const [{ data: t, error }, { data: resp, error: e2 }, { data: tags, error: e3 }, { data: valores, error: e4 }] = await Promise.all([
      sb.from('tasks').select('list_id, title, description, status_id, priority, start_date, due_date, due_time, estimate_minutes, visible_to_client, client_id').eq('id', origemId).is('archived_at', null).single(),
      sb.from('task_assignees').select('user_id').eq('task_id', origemId),
      sb.from('task_tags').select('tag_id').eq('task_id', origemId),
      sb.from('task_custom_field_values').select('field_id, value').eq('task_id', origemId),
    ])
    if (error) throw error
    if (e2) throw e2
    if (e3) throw e3
    if (e4) throw e4
    const novaId = await criarTarefa(sb, { listaId: t.list_id, titulo: `${t.title}${sufixo}`, responsaveis: resp.map((r) => r.user_id), paiId, statusId: t.status_id })
    await atualizarTarefa(sb, novaId, {
      descricao: t.description ?? undefined,
      prioridade: t.priority as Prioridade,
      inicio: t.start_date,
      prazo: t.due_date,
      horario: t.due_time?.slice(0, 5) ?? null,
      estimativaMin: t.estimate_minutes,
      visivelCliente: t.visible_to_client,
    })
    if (t.client_id) {
      const { error: ec } = await sb.from('tasks').update({ client_id: t.client_id }).eq('id', novaId)
      if (ec) throw ec
    }
    if (tags.length) {
      const { error: et } = await sb.from('task_tags').insert(tags.map((x) => ({ task_id: novaId, tag_id: x.tag_id })))
      if (et) throw et
    }
    if (valores.length) {
      const { error: ev } = await sb.from('task_custom_field_values').insert(valores.map((v) => ({ task_id: novaId, field_id: v.field_id, value: v.value })))
      if (ev) throw ev
    }
    const { data: filhas, error: ef } = await sb.from('tasks').select('id').eq('parent_task_id', origemId).is('archived_at', null).order('position')
    if (ef) throw ef
    for (const f of filhas) await copiar(f.id, novaId, '')
    return novaId
  }
  return copiar(id, (await sb.from('tasks').select('parent_task_id').eq('id', id).single()).data?.parent_task_id ?? null, ' (cópia)')
}

export type TarefaCompleta = {
  id: string
  titulo: string
  descricao: unknown
  statusId: string
  prioridade: Prioridade
  inicio: string | null
  prazo: string | null
  horario: string | null
  estimativaMin: number | null
  visivelCliente: boolean
  concluidaEm: string | null
  paiId: string | null
  pai: { id: string; titulo: string } | null
  lista: { id: string; nome: string; espacoId: string | null; mes: string | null; clienteId: string; clienteNome: string; clienteCor: string }
  responsaveis: { id: string; nome: string; avatar: string | null }[]
  tags: { id: string; nome: string; cor: string }[]
  subtarefas: TarefaResumo[]
}

/** null se a RLS esconder (a página responde 404). */
export async function buscarTarefa(sb: Supabase, id: string): Promise<TarefaCompleta | null> {
  const { data: t, error } = await sb
    .from('tasks')
    .select(
      `id, title, description, status_id, priority, start_date, due_date, due_time, estimate_minutes, visible_to_client, completed_at, parent_task_id,
       client_id, clients(name, color),
       lists(id, name, space_id, reference_month),
       task_assignees(profiles(id, full_name, avatar_url)),
       task_tags(tags(id, name, color))`,
    )
    .eq('id', id)
    .is('archived_at', null)
    .maybeSingle()
  if (error) throw error
  if (!t) return null
  // A RLS pode esconder a tarefa-mãe: nesse caso `pai` fica null.
  const { data: pai, error: erroPai } = t.parent_task_id
    ? await sb.from('tasks').select('id, title').eq('id', t.parent_task_id).maybeSingle()
    : { data: null, error: null }
  if (erroPai) throw erroPai
  const filhas = dados(await sb.from('tasks').select(CAMPOS_RESUMO).eq('parent_task_id', id).is('archived_at', null).order('position'))
  return {
    id: t.id,
    titulo: t.title,
    descricao: t.description,
    statusId: t.status_id,
    prioridade: t.priority as Prioridade,
    inicio: t.start_date,
    prazo: t.due_date,
    horario: t.due_time?.slice(0, 5) ?? null,
    estimativaMin: t.estimate_minutes,
    visivelCliente: t.visible_to_client,
    concluidaEm: t.completed_at,
    paiId: t.parent_task_id,
    pai: pai ? { id: pai.id, titulo: pai.title } : null,
    lista: {
      id: t.lists?.id ?? '',
      nome: t.lists?.name ?? '',
      espacoId: t.lists?.space_id ?? null,
      mes: t.lists?.reference_month ?? null,
      // Cliente da própria tarefa (o campo mora em `lista` por compatibilidade com quem já lê daí).
      clienteId: t.client_id ?? '',
      clienteNome: t.clients?.name ?? '',
      clienteCor: t.clients?.color ?? '#64748b',
    },
    responsaveis: t.task_assignees.flatMap((a) => (a.profiles ? [{ id: a.profiles.id, nome: a.profiles.full_name, avatar: a.profiles.avatar_url }] : [])),
    tags: t.task_tags.flatMap((x) => (x.tags ? [{ id: x.tags.id, nome: x.tags.name, cor: x.tags.color }] : [])),
    subtarefas: (filhas as unknown as LinhaResumo[]).map(paraResumo),
  }
}

export async function definirEtiqueta(sb: Supabase, tarefaId: string, tagId: string, ligada: boolean) {
  const { error } = ligada
    ? await sb.from('task_tags').insert({ task_id: tarefaId, tag_id: tagId })
    : await sb.from('task_tags').delete().eq('task_id', tarefaId).eq('tag_id', tagId)
  if (error) throw error
}

export async function criarEtiqueta(sb: Supabase, espacoId: string, nome: string, cor: string): Promise<string> {
  const { data, error } = await sb.from('tags').insert({ space_id: espacoId, name: nome, color: cor }).select('id').single()
  if (error) throw error
  return data.id
}

export type ItemAtividade = {
  id: number
  action: string
  field: string | null
  old_value: unknown
  new_value: unknown
  ator: string | null
  criadoEm: string
}

export async function listarAtividade(sb: Supabase, tarefaId: string): Promise<ItemAtividade[]> {
  const linhas = dados(
    await sb
      .from('task_activity')
      .select('id, action, field, old_value, new_value, created_at, profiles(full_name)')
      .eq('task_id', tarefaId)
      .order('id', { ascending: false })
      .limit(200),
  )
  return linhas.map((a) => ({
    id: a.id,
    action: a.action,
    field: a.field,
    old_value: a.old_value,
    new_value: a.new_value,
    ator: a.profiles?.full_name ?? null,
    criadoEm: a.created_at,
  }))
}

export type ItemAtividadeLista = ItemAtividade & { tarefaId: string; tarefaTitulo: string }

/** Últimos eventos de todas as tarefas da lista (visão Atividade). A RLS esconde o que a pessoa não pode ver. */
export async function listarAtividadeDaLista(sb: Supabase, listaId: string): Promise<ItemAtividadeLista[]> {
  const linhas = dados(
    await sb
      .from('task_activity')
      .select('id, task_id, action, field, old_value, new_value, created_at, profiles(full_name), tasks!inner(title, list_id)')
      .eq('tasks.list_id', listaId)
      .order('id', { ascending: false })
      .limit(200),
  )
  return linhas.map((a) => ({
    id: a.id,
    action: a.action,
    field: a.field,
    old_value: a.old_value,
    new_value: a.new_value,
    ator: a.profiles?.full_name ?? null,
    criadoEm: a.created_at,
    tarefaId: a.task_id,
    tarefaTitulo: a.tasks?.title ?? '',
  }))
}

/**
 * Troca a tag de cliente de UMA tarefa e de toda a sua árvore (a mãe de origem e todas as subtarefas),
 * sem mexer nas outras tarefas da lista. `null` remove a tag.
 */
export async function definirTagCliente(sb: Supabase, tarefaId: string, clienteId: string | null): Promise<void> {
  const { data: tarefa, error } = await sb.from('tasks').select('id, list_id').eq('id', tarefaId).single()
  if (error) throw error
  const { data: todas, error: erroLista } = await sb.from('tasks').select('id, parent_task_id').eq('list_id', tarefa.list_id).is('archived_at', null)
  if (erroLista) throw erroLista
  const ids = idsDaArvore(new Map(todas.map((t) => [t.id, t.parent_task_id])), tarefa.id)
  const { error: erroUpdate, count } = await sb.from('tasks').update({ client_id: clienteId }, { count: 'exact' }).in('id', ids)
  if (erroUpdate) throw erroUpdate
  if (!count) throw { code: '42501' }
}
