'use server'

import { revalidatePath } from 'next/cache'
import { dataDeHoje, lerFiltros } from '@/dominio/filtros'
import { PRIORIDADES, type Prioridade } from '@/dominio/tarefas'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { tentar } from '@/servicos/acao'
import { atualizarTarefa, criarTarefa, definirTagCliente, listarTarefas } from '@/servicos/tarefas'

// Ações do topo da plataforma. Tudo pelo cliente do usuário: a RLS decide o que ele vê e grava.

/** Tarefas abertas da pessoa, para o seletor do cronômetro (as com prazo mais próximo primeiro). */
export async function minhasTarefasAbertas(): Promise<{ id: string; titulo: string }[]> {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const tarefas = await listarTarefas(sb, { responsavelId: eu.id }, lerFiltros({}), dataDeHoje(new Date()))
  return tarefas
    .filter((t) => !t.concluidaEm)
    .sort((a, b) => ((a.prazo ?? '9') < (b.prazo ?? '9') ? -1 : 1))
    .map((t) => ({ id: t.id, titulo: t.titulo }))
}

/** Tarefa nova pelo botão Criar: entra na lista escolhida, com a pessoa como responsável. */
export async function criarTarefaRapida(d: { listaId: string; titulo: string; clienteId: string; prioridade: string; prazo: string }): Promise<{ ok?: string; erro?: string; id?: string }> {
  const titulo = d.titulo.trim()
  if (!titulo) return { erro: 'Dê um título à tarefa.' }
  if (!d.listaId) return { erro: 'Escolha a lista da tarefa.' }
  if (!PRIORIDADES.includes(d.prioridade as Prioridade)) return { erro: 'Prioridade inválida.' }
  if (d.prazo && !/^\d{4}-\d{2}-\d{2}$/.test(d.prazo)) return { erro: 'Data de vencimento inválida.' }
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  let id = ''
  const criada = await tentar(async () => {
    id = await criarTarefa(sb, { listaId: d.listaId, titulo, responsaveis: [eu.id] })
  }, 'Tarefa criada.')
  if (criada?.erro) return { erro: criada.erro }
  // A tarefa já existe: se os detalhes falharem, a pessoa precisa saber disso, e não criar outra igual.
  const detalhes = await tentar(async () => {
    await atualizarTarefa(sb, id, { prioridade: d.prioridade as Prioridade, ...(d.prazo ? { prazo: d.prazo } : {}) })
    if (d.clienteId) await definirTagCliente(sb, id, d.clienteId)
  })
  revalidatePath('/', 'layout')
  return { ok: detalhes?.erro ? 'Tarefa criada, mas faltou salvar algum detalhe (cliente, prioridade ou vencimento). Confira na tarefa.' : 'Tarefa criada.', id }
}
