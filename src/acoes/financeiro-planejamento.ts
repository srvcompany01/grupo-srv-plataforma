'use server'

// Cadastro do Financeiro (CRM, orçamentos, metas, tráfego, ajustes e baixa). Nada aqui mexe no banco do usuário.
import { revalidatePath } from 'next/cache'
import { lerReais } from '@/dominio/financeiro'
import { exigirAdmin } from '@/infra/supabase/sessao'
import { criarClienteServidor, type Supabase } from '@/infra/supabase/servidor'
import { tentar, type Resultado } from '@/servicos/acao'
import { acessoFinanceiro, lerAjustes } from '@/servicos/financeiro-banco'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const MES = /^\d{4}-(0[1-9]|1[0-2])$/

async function executar(fn: (sb: Supabase) => PromiseLike<{ error: { message: string } | null }>, ok: string): Promise<Resultado> {
  await exigirAdmin()
  const sb = await criarClienteServidor()
  if ((await acessoFinanceiro(sb)) !== 'dono') return { erro: 'Só o dono do financeiro pode alterar isto.' }
  const r = await tentar(async () => {
    const { error } = await fn(sb)
    if (error) throw new Error(error.message)
  }, ok)
  revalidatePath('/financeiro')
  return r
}

const inteiro = (t: string) => (t.trim() === '' ? null : /^\d{1,7}$/.test(t.trim()) ? Number(t.trim()) : NaN)
const valorOuZero = (t: string) => (!t.trim() || /^0+([.,]0+)?$/.test(t.trim()) ? 0 : lerReais(t))

export async function salvarPrevisaoAcao(e: { id?: string; nome: string; clienteId: string | null; valor: string; probabilidade: string; data: string; meses: string; situacao: 'aberta' | 'ganha' | 'perdida' }): Promise<Resultado> {
  const centavos = lerReais(e.valor), probabilidade = inteiro(e.probabilidade), meses = inteiro(e.meses)
  if (!e.nome.trim() || e.nome.length > 120) return { erro: 'Dê um nome à previsão.' }
  if (centavos === null) return { erro: 'Informe o valor mensal, por exemplo 1.500,00.' }
  if (probabilidade === null || !(probabilidade >= 0 && probabilidade <= 100)) return { erro: 'A chance de fechar vai de 0 a 100.' }
  if (meses === null || !(meses >= 1 && meses <= 36)) return { erro: 'Os meses vão de 1 a 36.' }
  if (!DATA.test(e.data)) return { erro: 'Data inválida.' }
  if (e.clienteId && !UUID.test(e.clienteId)) return { erro: 'Cliente inválido.' }
  if (e.id && !UUID.test(e.id)) return { erro: 'Previsão inválida.' }
  const linha = { name: e.nome.trim(), client_id: e.clienteId || null, amount_cents: centavos, probability: probabilidade, expected_on: e.data, months: meses, status: e.situacao }
  return executar((sb) => (e.id ? sb.from('finance_pipeline').update(linha).eq('id', e.id) : sb.from('finance_pipeline').insert(linha)), 'Previsão salva.')
}

export async function salvarOrcamentoAcao(e: { categoria: string; escopo: 'pessoal' | 'empresarial'; limite: string }): Promise<Resultado> {
  const centavos = lerReais(e.limite)
  if (!e.categoria.trim() || e.categoria.length > 60) return { erro: 'Informe a categoria.' }
  if (centavos === null) return { erro: 'Informe o limite do mês.' }
  return executar((sb) => sb.from('finance_budgets').upsert({ category: e.categoria.trim(), scope: e.escopo, limit_cents: centavos }, { onConflict: 'category,scope' }), 'Orçamento salvo.')
}

export async function salvarMetaAcao(e: { id?: string; nome: string; alvo: string; guardado: string; prazo: string }): Promise<Resultado> {
  const alvo = lerReais(e.alvo), guardado = valorOuZero(e.guardado)
  if (!e.nome.trim() || e.nome.length > 120) return { erro: 'Dê um nome à meta.' }
  if (alvo === null) return { erro: 'Informe o valor da meta.' }
  if (guardado === null) return { erro: 'Valor guardado inválido.' }
  if (e.prazo && !DATA.test(e.prazo)) return { erro: 'Prazo inválido.' }
  if (e.id && !UUID.test(e.id)) return { erro: 'Meta inválida.' }
  const linha = { name: e.nome.trim(), target_cents: alvo, saved_cents: guardado, due_on: e.prazo || null }
  return executar((sb) => (e.id ? sb.from('finance_goals').update(linha).eq('id', e.id) : sb.from('finance_goals').insert(linha)), 'Meta salva.')
}

export async function excluirItemAcao(tipo: 'previsao' | 'orcamento' | 'meta', id: string): Promise<Resultado> {
  if (!UUID.test(id)) return { erro: 'Item inválido.' }
  const tabela = ({ previsao: 'finance_pipeline', orcamento: 'finance_budgets', meta: 'finance_goals' } as const)[tipo]
  if (!tabela) return { erro: 'Item inválido.' }
  return executar((sb) => sb.from(tabela).delete().eq('id', id), 'Excluído.')
}

/** Tráfego do mês: campo vazio volta a usar o número da plataforma. */
export async function salvarTrafegoAcao(e: { mes: string; investido: string; leads: string; vendas: string }): Promise<Resultado> {
  if (!MES.test(e.mes)) return { erro: 'Escolha o mês.' }
  const investido = e.investido.trim() === '' ? null : valorOuZero(e.investido)
  const leads = inteiro(e.leads), vendas = inteiro(e.vendas)
  if (e.investido.trim() !== '' && investido === null) return { erro: 'Investimento inválido.' }
  if (Number.isNaN(leads) || Number.isNaN(vendas)) return { erro: 'Leads e vendas são números inteiros.' }
  return executar((sb) => sb.from('finance_marketing').upsert({ month: e.mes, spend_cents: investido, leads, sales: vendas }), 'Mês salvo.')
}

export async function salvarAjustesAcao(e: { meiLimite: string; reservaMinima: string }): Promise<Resultado> {
  const mei = e.meiLimite.trim() ? lerReais(e.meiLimite) : undefined
  const reserva = e.reservaMinima.trim() ? lerReais(e.reservaMinima) : undefined
  if (mei === null || reserva === null) return { erro: 'Valor inválido.' }
  return executar(async (sb) => sb.from('finance_settings').upsert({ id: true, data: { ...(await lerAjustes(sb)), meiLimite: mei, reservaMinima: reserva } }), 'Ajustes salvos.')
}

/** "Dar baixa": marca o lançamento como pago e o liga ao movimento que o bot enviou. */
export async function darBaixaAcao(lancamentoId: string, movimentoId: string): Promise<Resultado> {
  if (!UUID.test(lancamentoId) || !UUID.test(movimentoId)) return { erro: 'Item inválido.' }
  return executar((sb) => sb.from('finance_entries').update({ paid: true, bank_tx_id: movimentoId }).eq('id', lancamentoId), 'Baixa feita.')
}
