/**
 * Atalhos do topo. Lembretes, notas, organograma e fotos ficam em `interface_dados` (migração 94):
 * lembrete próprio e notas em "pessoa" (só o dono lê), lembrete delegado, organograma e foto em "equipe".
 * Clipes não usam o banco: a lista é a própria pasta `clipes/` do armazenamento.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { descreverAtividade } from '@/dominio/atividade'
import { horaDoAviso, lerChaveClipe, lerLembrete, lerNotas, mudarLembrete, type Clipe, type Lembrete, type Nota, type Organograma } from '@/dominio/atalhos'
import { arquivosAntigos } from '@/infra/r2'
import type { Supabase } from '@/infra/supabase/servidor'
import { EQUIPE } from './interface-extras'
import { listarEquipe } from './usuarios'

// A tabela interface_dados ainda não está nos tipos gerados.
const banco = (sb: Supabase) => sb as unknown as SupabaseClient
const chaveDe = (id: string) => `lembrete:${id}`
const onde = (l: Pick<Lembrete, 'para' | 'de'>) => (l.para === l.de ? { escopo: 'pessoa', alvo: l.de } : { escopo: 'equipe', alvo: EQUIPE })

/** Lembretes que são meus ou que eu criei para alguém. */
export async function listarLembretes(sb: Supabase, eu: string): Promise<Lembrete[]> {
  const { data, error } = await banco(sb).from('interface_dados').select('valor').like('chave', 'lembrete:%').in('escopo', ['pessoa', 'equipe']).limit(2000)
  if (error) throw error
  return (data ?? []).flatMap((x) => { const l = lerLembrete(x.valor); return l && (l.para === eu || l.de === eu) ? [l] : [] })
    .sort((a, b) => a.quando.localeCompare(b.quando))
}

async function gravar(sb: Supabase, eu: string, l: Lembrete): Promise<void> {
  const { error } = await banco(sb).from('interface_dados').upsert({ ...onde(l), chave: chaveDe(l.id), valor: l, atualizado_em: new Date().toISOString(), atualizado_por: eu })
  if (error) throw error
}

export async function criarLembrete(sb: Supabase, eu: string, d: { id?: string; titulo: string; descricao?: string; quando: string; antes?: number; para?: string; anexos?: Lembrete['anexos'] }): Promise<Lembrete> {
  const l = lerLembrete({ ...d, id: d.id ?? crypto.randomUUID(), para: d.para || eu, de: eu, criadoEm: new Date().toISOString() })
  if (!l) throw Object.assign(new Error('Dê um nome e uma data ao lembrete.'), { code: 'P0001' })
  await gravar(sb, eu, l)
  return l
}

export async function alterarLembrete(sb: Supabase, eu: string, id: string, m: Partial<Lembrete>): Promise<void> {
  const atual = (await listarLembretes(sb, eu)).find((l) => l.id === id)
  if (!atual) throw Object.assign(new Error('Lembrete não encontrado.'), { code: 'P0001' })
  const novo = lerLembrete(mudarLembrete(atual, m))
  if (!novo) throw Object.assign(new Error('Dê um nome e uma data ao lembrete.'), { code: 'P0001' })
  await gravar(sb, eu, novo)
  if (onde(atual).escopo !== onde(novo).escopo) await apagar(sb, atual)
}

async function apagar(sb: Supabase, l: Lembrete): Promise<void> {
  const { error } = await banco(sb).from('interface_dados').delete().match({ ...onde(l), chave: chaveDe(l.id) })
  if (error) throw error
}

export async function excluirLembrete(sb: Supabase, eu: string, id: string): Promise<void> {
  const atual = (await listarLembretes(sb, eu)).find((l) => l.id === id)
  if (atual) await apagar(sb, atual)
}

/**
 * Coloca no sino os lembretes que chegaram na hora. Precisa do cliente de serviço (só ele cria avisos).
 * Cada lembrete é marcado antes do aviso, então duas chamadas ao mesmo tempo não avisam duas vezes.
 */
export async function dispararLembretes(admin: Supabase, agora = Date.now()): Promise<number> {
  const { data, error } = await banco(admin).from('interface_dados').select('escopo, alvo, chave, valor')
    .like('chave', 'lembrete:%').is('valor->>avisadoEm', null).is('valor->>feitoEm', null).limit(2000)
  if (error) throw error
  let avisados = 0
  for (const linha of data ?? []) {
    const l = lerLembrete(linha.valor)
    if (!l || horaDoAviso(l) > agora) continue
    const id = { escopo: linha.escopo, alvo: linha.alvo, chave: linha.chave }
    const marcado = await banco(admin).from('interface_dados').update({ valor: { ...(linha.valor as object), avisadoEm: new Date(agora).toISOString() } })
      .match(id).is('valor->>avisadoEm', null).select('chave')
    if (marcado.error || !marcado.data?.length) continue
    const aviso = await banco(admin).from('notifications').insert({ user_id: l.para, actor_id: l.de, kind: 'alerta', link: '/agenda', message: `Lembrete: ${l.titulo}`.slice(0, 300) })
    if (aviso.error) {
      console.error(aviso.error)
      await banco(admin).from('interface_dados').update({ valor: linha.valor }).match(id)
    } else avisados++
  }
  return avisados
}

export async function listarClipes(): Promise<Clipe[]> {
  const arquivos = await arquivosAntigos('clipes/', new Date(Date.now() + 86_400_000))
  return arquivos.flatMap((a) => lerChaveClipe(a.chave, a.bytes) ?? []).sort((a, b) => b.em - a.em)
}

export async function lerMinhasNotas(sb: Supabase, eu: string): Promise<Nota[]> {
  const { data, error } = await banco(sb).from('interface_dados').select('valor').match({ escopo: 'pessoa', alvo: eu, chave: 'notas' }).maybeSingle()
  if (error) throw error
  return lerNotas(data?.valor)
}

export async function gravarMinhasNotas(sb: Supabase, eu: string, notas: Nota[]): Promise<void> {
  const { error } = await banco(sb).from('interface_dados').upsert({ escopo: 'pessoa', alvo: eu, chave: 'notas', valor: lerNotas(notas), atualizado_em: new Date().toISOString(), atualizado_por: eu })
  if (error) throw error
}

export type Perfis = { pessoas: { id: string; nome: string; foto: string }[]; organograma: Organograma }

/** Equipe ativa com foto, cargo e a quem responde. Sem a migração 94, vem só a equipe. */
export async function lerPerfis(sb: Supabase): Promise<Perfis> {
  const daEquipe = () => banco(sb).from('interface_dados').select('chave, valor').eq('escopo', 'equipe')
  const [equipe, organograma, fotografias] = await Promise.all([listarEquipe(sb), daEquipe().eq('chave', 'organograma'), daEquipe().like('chave', 'foto:%')])
  const linhas = [...(organograma.data ?? []), ...(fotografias.data ?? [])] as { chave: string; valor: unknown }[]
  const fotos = new Map(linhas.filter((l) => l.chave.startsWith('foto:')).map((l) => [l.chave.slice(5), typeof l.valor === 'string' ? l.valor : '']))
  return {
    pessoas: equipe.map((p) => ({ id: p.id, nome: p.nome, foto: fotos.get(p.id) || p.avatar || '' })),
    organograma: (linhas.find((l) => l.chave === 'organograma')?.valor ?? {}) as Organograma,
  }
}

export type ItemMinhaAtividade = { id: string; tarefaId: string; tarefa: string; texto: string; em: string }

/** O que eu fiz nas tarefas (histórico) e o que comentei, do mais novo para o mais antigo. */
export async function minhaAtividade(sb: Supabase, eu: string): Promise<ItemMinhaAtividade[]> {
  const [historico, comentarios] = await Promise.all([
    sb.from('task_activity').select('id, task_id, action, field, old_value, new_value, created_at, tasks(title)').eq('actor_id', eu).order('id', { ascending: false }).limit(60),
    sb.from('comments').select('id, task_id, body, created_at, tasks(title)').eq('author_id', eu).order('created_at', { ascending: false }).limit(30),
  ])
  if (historico.error) throw historico.error
  if (comentarios.error) throw comentarios.error
  const temStatus = historico.data.some((h) => h.field === 'status_id')
  const [status, equipe, tags] = await Promise.all([
    temStatus ? sb.from('list_statuses').select('id, name') : null,
    listarEquipe(sb),
    sb.from('tags').select('id, name'),
  ])
  const nomes = {
    status: Object.fromEntries((status?.data ?? []).map((s) => [s.id, s.name])),
    usuarios: Object.fromEntries(equipe.map((p) => [p.id, p.nome])),
    tags: Object.fromEntries((tags.data ?? []).map((t) => [t.id, t.name])),
  }
  const titulo = (t: unknown) => (t as { title?: string } | null)?.title ?? 'Tarefa'
  return [
    ...historico.data.map((h) => ({ id: `h${h.id}`, tarefaId: h.task_id, tarefa: titulo(h.tasks), em: h.created_at, texto: descreverAtividade({ ...h, ator: 'Você' }, nomes) })),
    ...comentarios.data.map((c) => ({ id: `c${c.id}`, tarefaId: c.task_id, tarefa: titulo(c.tasks), em: c.created_at, texto: c.body.trim() ? `Você comentou: ${c.body.replace(/@\[([^\]]+)\]\([^)]*\)/g, '@$1').slice(0, 160)}` : 'Você anexou um arquivo' })),
  ].sort((a, b) => b.em.localeCompare(a.em)).slice(0, 60)
}
