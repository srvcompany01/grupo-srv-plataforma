// Leitura do que o bot enviou e do cadastro de planejamento. A gravação dos dados do banco só acontece na entrada do bot.
import type { Lancamento } from '@/dominio/financeiro'
import { linhasDoEnvio, type CartaoBanco, type Cofrinho, type EnvioDoBot, type TipoMovimento } from '@/dominio/financeiro-bot'
import type { Movimento, Orcamento, Meta, Previsao, MarketingDoMes, Ajustes, Retrato, InsightDoBot } from '@/dominio/financeiro-analise'
import type { Supabase } from '@/infra/supabase/servidor'

const passo = async <T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> => {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data
}

/** Só a entrada do bot chama (cliente com a chave mestra). */
export async function gravarEnvioDoBot(admin: Supabase, envio: EnvioDoBot) {
  const l = linhasDoEnvio(envio)
  if (l.movimentos.length) await passo(admin.from('bank_transactions').upsert(l.movimentos, { onConflict: 'external_id' }))
  if (l.insights.length) await passo(admin.from('bank_insights').upsert(l.insights, { onConflict: 'external_id' }))
  if (l.retrato) await passo(admin.from('bank_snapshots').upsert(l.retrato as never, { onConflict: 'taken_at' }))
  await passo(admin.from('bank_sync').insert({ transactions: l.movimentos.length, insights: l.insights.length, snapshot: !!l.retrato }))
  return { movimentos: l.movimentos.length, insights: l.insights.length, retrato: !!l.retrato }
}

/** 'dono' vê tudo; 'sem-banco' = o SQL do financeiro ainda não foi rodado (só os lançamentos); 'negado' = não é o dono. */
export async function acessoFinanceiro(sb: Supabase): Promise<'dono' | 'sem-dono' | 'sem-banco' | 'negado'> {
  const dono = await sb.rpc('is_finance_owner')
  if (dono.error) return 'sem-banco'
  if (dono.data) return 'dono'
  const ve = await sb.rpc('can_see_finance')
  return ve.data ? 'sem-dono' : 'negado'
}

/** Movimentos desde `de` (AAAA-MM-DD, fuso de Belém), do mais recente para o mais antigo. */
export async function listarMovimentos(sb: Supabase, de: string): Promise<Movimento[]> {
  const todos: Movimento[] = []
  for (let i = 0; i < 20; i++) {
    const linhas = await passo(sb.from('bank_transactions').select('*').gte('occurred_at', `${de}T00:00:00-03:00`).order('occurred_at', { ascending: false }).order('id').range(i * 1000, i * 1000 + 999))
    for (const l of linhas ?? []) {
      const local = new Date(new Date(l.occurred_at).getTime() - 3 * 3_600_000).toISOString() // Belém não tem horário de verão
      todos.push({
        id: l.id, origem: l.external_id, data: local.slice(0, 10), hora: local.slice(11, 16), descricao: l.description, estabelecimento: l.merchant,
        centavos: Number(l.amount_cents), tipo: l.kind as TipoMovimento, categoria: l.category, subcategoria: l.subcategory, escopo: l.scope as Movimento['escopo'],
        forma: l.method, instituicao: l.institution, situacao: l.status as Movimento['situacao'], confianca: l.confidence, motivo: l.reason, cofrinho: l.pocket, recebidoEm: l.received_at,
      })
    }
    if ((linhas?.length ?? 0) < 1000) break
  }
  return todos
}

export async function ultimoRetrato(sb: Supabase): Promise<Retrato | null> {
  const l = await passo(sb.from('bank_snapshots').select('*').order('taken_at', { ascending: false }).limit(1).maybeSingle())
  if (!l) return null
  return { momento: l.taken_at, disponivel: l.available_cents, reservado: l.reserved_cents, cofrinhos: (l.pockets as Cofrinho[] | null) ?? null, cartao: (l.card as CartaoBanco | null) ?? null }
}

export async function listarInsightsDoBot(sb: Supabase): Promise<InsightDoBot[]> {
  const l = await passo(sb.from('bank_insights').select('*').order('created_at', { ascending: false }).limit(30))
  return (l ?? []).map((i) => ({ id: i.id, titulo: i.title, explicacao: i.body, impacto: i.impact_cents, prioridade: i.priority as InsightDoBot['prioridade'], evidencia: i.evidence, periodo: i.period }))
}

export async function ultimoEnvio(sb: Supabase): Promise<string | null> {
  const l = await passo(sb.from('bank_sync').select('received_at').order('received_at', { ascending: false }).limit(1).maybeSingle())
  return l?.received_at ?? null
}

export async function listarPrevisoes(sb: Supabase): Promise<Previsao[]> {
  const l = await passo(sb.from('finance_pipeline').select('id, name, client_id, amount_cents, probability, expected_on, months, status, client:clients(name)').order('expected_on'))
  return ((l ?? []) as unknown as { id: string; name: string; client_id: string | null; amount_cents: number; probability: number; expected_on: string; months: number; status: string; client: { name: string } | null }[])
    .map((p) => ({ id: p.id, nome: p.name, clienteId: p.client_id, clienteNome: p.client?.name ?? null, centavos: Number(p.amount_cents), probabilidade: p.probability, data: p.expected_on, meses: p.months, situacao: p.status as Previsao['situacao'] }))
}

export async function listarOrcamentos(sb: Supabase): Promise<Orcamento[]> {
  const l = await passo(sb.from('finance_budgets').select('*').order('category'))
  return (l ?? []).map((o) => ({ id: o.id, categoria: o.category, escopo: o.scope as Orcamento['escopo'], limite: Number(o.limit_cents) }))
}

export async function listarMetas(sb: Supabase): Promise<Meta[]> {
  const l = await passo(sb.from('finance_goals').select('*').order('created_at'))
  return (l ?? []).map((m) => ({ id: m.id, nome: m.name, alvo: Number(m.target_cents), guardado: Number(m.saved_cents), prazo: m.due_on }))
}

export async function listarMarketing(sb: Supabase): Promise<MarketingDoMes[]> {
  const l = await passo(sb.from('finance_marketing').select('*').order('month'))
  return (l ?? []).map((m) => ({ mes: m.month, investido: m.spend_cents === null ? null : Number(m.spend_cents), leads: m.leads, vendas: m.sales }))
}

export async function lerAjustes(sb: Supabase): Promise<Ajustes> {
  const l = await passo(sb.from('finance_settings').select('data').maybeSingle())
  return ((l?.data ?? {}) as Ajustes)
}

/** Lançamentos com o vínculo ao movimento do banco (para não somar duas vezes). */
export async function listarLancamentosComVinculo(sb: Supabase, de: string): Promise<(Lancamento & { movimentoId: string | null })[]> {
  const l = await passo(sb.from('finance_entries').select('id, kind, category, description, amount_cents, occurred_on, paid, client_id, bank_tx_id, client:clients(name)').gte('occurred_on', de).order('occurred_on', { ascending: false }).limit(5000))
  return ((l ?? []) as unknown as { id: string; kind: string; category: string; description: string; amount_cents: number; occurred_on: string; paid: boolean; client_id: string | null; bank_tx_id: string | null; client: { name: string } | null }[])
    .map((x) => ({ id: x.id, tipo: x.kind as Lancamento['tipo'], categoria: x.category, descricao: x.description, centavos: Number(x.amount_cents), data: x.occurred_on, pago: x.paid, clienteId: x.client_id, clienteNome: x.client?.name ?? null, movimentoId: x.bank_tx_id }))
}
