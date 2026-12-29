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
