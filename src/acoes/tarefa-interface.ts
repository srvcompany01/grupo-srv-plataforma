'use server'

/** O que a tela nova de tarefa precisa além das ações que já existiam. */
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { mensagemErro } from '@/dominio/erros-banco'
import { tentar, type Resultado } from '@/servicos/acao'
import { listarComentarios } from '@/servicos/comentarios'
import * as etiquetas from '@/servicos/etiquetas'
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
  return tentar(() => etiquetas.definirPorNome(t.sb, tarefaId, nomes))
}

/** Troca o nome e a cor de uma etiqueta. Só gestor do espaço consegue (a regra fica no banco). */
export async function mudarEtiquetaAcao(espacoId: string, nomeAtual: string, nome: string, cor: string): Promise<Resultado> {
  await exigirEquipe()
  if (!UUID.test(espacoId)) return { erro: 'Informe um nome e uma cor válidos.' }
  const sb = await criarClienteServidor()
  return tentar(() => etiquetas.mudar(sb, espacoId, nomeAtual, nome, cor))
}

/** Em quantas tarefas a etiqueta está, para a confirmação da exclusão. */
export async function usoDaEtiquetaAcao(espacoId: string, nome: string): Promise<{ tarefas?: number; erro?: string }> {
  await exigirEquipe()
  if (!UUID.test(espacoId)) return { erro: 'Etiqueta não encontrada.' }
  try {
    return { tarefas: await etiquetas.contarUso(await criarClienteServidor(), espacoId, nome) }
  } catch (e) {
    console.error(e)
    return { erro: mensagemErro(e) }
  }
}

/** Exclui a etiqueta de vez. Só gestor do espaço ou administrador (a regra fica no banco). */
export async function excluirEtiquetaDoEspacoAcao(espacoId: string, nome: string): Promise<Resultado> {
  await exigirEquipe()
  if (!UUID.test(espacoId)) return { erro: 'Etiqueta não encontrada.' }
  const sb = await criarClienteServidor()
  return tentar(() => etiquetas.excluir(sb, espacoId, nome), 'Etiqueta excluída.')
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
