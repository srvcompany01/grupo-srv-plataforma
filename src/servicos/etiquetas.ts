import { corDaEtiquetaNova } from '@/dominio/etiquetas'
import { listarTags } from '@/servicos/listas'
import * as tarefas from '@/servicos/tarefas'

type Supabase = Parameters<typeof tarefas.buscarTarefa>[0]

const chave = (n: string) => n.toLocaleLowerCase('pt-BR')

/** Deixa a tarefa com exatamente estas etiquetas, criando no espaço as que ainda não existem. */
export async function definirPorNome(sb: Supabase, tarefaId: string, nomes: string[]) {
  const tarefa = await tarefas.buscarTarefa(sb, tarefaId)
  if (!tarefa) throw { code: '42501' }
  const espacoId = tarefa.lista.espacoId
  if (!espacoId) throw new Error('A lista não pertence a um espaço, por isso não aceita etiqueta.')
  const querem = [...new Set(nomes.map((n) => n.trim().slice(0, 40)).filter(Boolean))].slice(0, 30)
  const disponiveis = await listarTags(sb, espacoId)
  const ligadas = new Map(tarefa.tags.map((e) => [chave(e.nome), e.id]))
  for (const nome of querem) {
    if (ligadas.has(chave(nome))) continue
    const id = disponiveis.find((e) => chave(e.nome) === chave(nome))?.id ?? (await tarefas.criarEtiqueta(sb, espacoId, nome, corDaEtiquetaNova(nome)))
    await tarefas.definirEtiqueta(sb, tarefaId, id, true)
  }
  const ficam = new Set(querem.map(chave))
  for (const [nome, id] of ligadas) if (!ficam.has(nome)) await tarefas.definirEtiqueta(sb, tarefaId, id, false)
}

/** Troca o nome e a cor de uma etiqueta do espaço. Só gestor consegue (a regra fica no banco). */
export async function mudar(sb: Supabase, espacoId: string, nomeAtual: string, nome: string, cor: string) {
  const novo = nome.trim().slice(0, 40)
  if (!novo || !/^#[0-9a-f]{6}$/i.test(cor)) throw new Error('Informe um nome e uma cor válidos.')
  const todas = await listarTags(sb, espacoId)
  const alvo = todas.find((e) => chave(e.nome) === chave(nomeAtual))
  if (!alvo) throw new Error('Etiqueta não encontrada.')
  if (todas.some((e) => e.id !== alvo.id && chave(e.nome) === chave(novo))) throw new Error('Já existe uma etiqueta com esse nome.')
  const { error, count } = await sb.from('tags').update({ name: novo, color: cor }, { count: 'exact' }).eq('id', alvo.id)
  if (error) throw error
  if (!count) throw { code: '42501' }
}

/** Os identificadores da etiqueta deste espaço, depois de conferir que quem pede pode excluí-la. */
async function paraExcluir(sb: Supabase, espacoId: string, nome: string) {
  const gere = await sb.rpc('is_space_manager', { space: espacoId })
  if (gere.error) throw gere.error
  if (!gere.data) throw { code: 'P0001', message: 'Só um gestor do espaço ou um administrador exclui etiqueta.' }
  const { data, error } = await sb.from('tags').select('id, name').eq('space_id', espacoId)
  if (error) throw error
  const ids = data.filter((e) => chave(e.name) === chave(nome)).map((e) => e.id)
  if (!ids.length) throw { code: 'P0001', message: 'Etiqueta não encontrada.' }
  return ids
}

/** Em quantas tarefas (e subtarefas) não excluídas a etiqueta está. */
export async function contarUso(sb: Supabase, espacoId: string, nome: string): Promise<number> {
  const ids = await paraExcluir(sb, espacoId, nome)
  const { count, error } = await sb.from('task_tags').select('task_id, tasks!inner(id)', { count: 'exact', head: true }).in('tag_id', ids).is('tasks.archived_at', null)
  if (error) throw error
  return count ?? 0
}

/** Exclui a etiqueta de vez; o banco a tira de todas as tarefas. */
export async function excluir(sb: Supabase, espacoId: string, nome: string) {
  const ids = await paraExcluir(sb, espacoId, nome)
  const { error, count } = await sb.from('tags').delete({ count: 'exact' }).in('id', ids)
  if (error) throw error
  if (!count) throw { code: '42501' }
}
