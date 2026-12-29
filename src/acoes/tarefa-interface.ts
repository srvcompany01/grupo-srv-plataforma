'use server'

/** O que a tela nova de tarefa precisa além das ações que já existiam. */
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { tentar, type Resultado } from '@/servicos/acao'
import { listarComentarios } from '@/servicos/comentarios'
import { listarTags } from '@/servicos/listas'
import { listarModelos } from '@/servicos/modelos'
import * as tarefas from '@/servicos/tarefas'
import { listarTempo } from '@/servicos/tempo'

const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i

async function daTarefa(id: string) {
  await exigirEquipe()
  if (!UUID.test(id)) return null
  const sb = await criarClienteServidor()
  const tarefa = await tarefas.buscarTarefa(sb, id)
  return tarefa && { sb, tarefa }
}

/** Etiquetas que a lista da tarefa aceita (as do espaço dela). */
export async function etiquetasDaTarefaAcao(tarefaId: string): Promise<string[]> {
  const t = await daTarefa(tarefaId)
  if (!t) return []
  return (await listarTags(t.sb, t.tarefa.lista.espacoId)).map((e) => e.nome)
}

/** Deixa a tarefa com exatamente estas etiquetas, criando no espaço as que ainda não existem. */
export async function definirEtiquetasPorNomeAcao(tarefaId: string, nomes: string[]): Promise<Resultado> {
  const t = await daTarefa(tarefaId)
  if (!t) return { erro: 'Você não tem permissão para isso.' }
  const espacoId = t.tarefa.lista.espacoId
  if (!espacoId) return { erro: 'A lista não pertence a um espaço, por isso não aceita etiqueta.' }
  const querem = [...new Set(nomes.map((n) => n.trim().slice(0, 40)).filter(Boolean))].slice(0, 30)
  return tentar(async () => {
    const disponiveis = await listarTags(t.sb, espacoId)
    const chave = (n: string) => n.toLocaleLowerCase('pt-BR')
    const ligadas = new Map(t.tarefa.tags.map((e) => [chave(e.nome), e.id]))
    for (const nome of querem) {
      if (ligadas.has(chave(nome))) continue
      const id = disponiveis.find((e) => chave(e.nome) === chave(nome))?.id ?? (await tarefas.criarEtiqueta(t.sb, espacoId, nome, '#64748b'))
      await tarefas.definirEtiqueta(t.sb, tarefaId, id, true)
    }
    const ficam = new Set(querem.map(chave))
    for (const [nome, id] of ligadas) if (!ficam.has(nome)) await tarefas.definirEtiqueta(t.sb, tarefaId, id, false)
  })
}

/** Registros de tempo da tarefa, do mais novo para o mais antigo. */
export async function temposDaTarefaAcao(tarefaId: string) {
  const eu = await exigirEquipe()
  if (!UUID.test(tarefaId)) return null
  const registros = await listarTempo(await criarClienteServidor(), tarefaId)
  return { eu: eu.id, admin: eu.papel === 'admin', registros }
}

/** Os comentários de quem está usando: servem para editar ou apagar o que acabou de ser enviado. */
export async function meusComentariosAcao(tarefaId: string): Promise<{ id: string; texto: string }[]> {
  const eu = await exigirEquipe()
  if (!UUID.test(tarefaId)) return []
  const todos = await listarComentarios(await criarClienteServidor(), tarefaId)
  return todos.filter((c) => c.autorId === eu.id).map((c) => ({ id: c.id, texto: c.texto }))
}

export async function modelosAcao() {
  await exigirEquipe()
  return listarModelos(await criarClienteServidor())
}
