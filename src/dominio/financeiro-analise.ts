// Contas do Financeiro, sem acesso a banco de dados. Valores sempre em centavos.
// Regras: transferências entre contas próprias, Cofrinhos e pagamento de fatura não são receita nem despesa;
// o que falta aparece como "sem dado" (null), nunca como zero; projeção é estimativa.
import { mesVizinho, type Lancamento } from './financeiro'
import type { CartaoBanco, Cofrinho, TipoMovimento } from './financeiro-bot'

export type Escopo = 'pessoal' | 'empresarial'
export type Contexto = 'todos' | Escopo
export type Movimento = {
  id: string; origem: string; data: string; hora: string; descricao: string; estabelecimento: string; centavos: number; tipo: TipoMovimento
  categoria: string; subcategoria: string; escopo: Escopo | null; forma: string; instituicao: string
  situacao: 'confirmada' | 'pendente' | 'estornada'; confianca: number | null; motivo: string; cofrinho: string; recebidoEm: string
}
export type Retrato = { momento: string; disponivel: number | null; reservado: number | null; cofrinhos: Cofrinho[] | null; cartao: CartaoBanco | null }
export type InsightDoBot = { id: string; titulo: string; explicacao: string; impacto: number | null; prioridade: 'alta' | 'media' | 'baixa'; evidencia: string; periodo: string }
export type Previsao = { id: string; nome: string; clienteId: string | null; clienteNome: string | null; centavos: number; probabilidade: number; data: string; meses: number; situacao: 'aberta' | 'ganha' | 'perdida' }
export type Orcamento = { id: string; categoria: string; escopo: Escopo; limite: number }
export type Meta = { id: string; nome: string; alvo: number; guardado: number; prazo: string | null }
export type MarketingDoMes = { mes: string; investido: number | null; leads: number | null; vendas: number | null }
export type Ajustes = { meiLimite?: number; reservaMinima?: number }
export type LancamentoComVinculo = Lancamento & { movimentoId: string | null }

export const LIMITE_MEI_PADRAO = 8_100_000 // R$ 81.000, ajustável na tela
export const ROTULO_MOVIMENTO: Record<TipoMovimento, string> = { receita: 'Receita', despesa: 'Despesa', transferencia: 'Transferência', guardado: 'Guardado', resgate: 'Retirado', fatura: 'Fatura do cartão' }

const soma = <T,>(itens: T[], f: (i: T) => number) => itens.reduce((t, i) => t + f(i), 0)
export const mesDe = (data: string) => data.slice(0, 7)
const dias = (a: string, b: string) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000)

export const noContexto = <T extends { escopo: Escopo | null }>(itens: T[], c: Contexto) => (c === 'todos' ? itens : itens.filter((i) => i.escopo === c))
const confirmados = (movs: Movimento[]) => movs.filter((m) => m.situacao === 'confirmada')

export function resumoBanco(movs: Movimento[]) {
  const c = confirmados(movs)
  const de = (t: TipoMovimento) => soma(c.filter((m) => m.tipo === t), (m) => m.centavos)
  const receitas = de('receita'), despesas = de('despesa'), guardado = de('guardado'), resgatado = de('resgate')
  return { receitas, despesas, resultado: receitas - despesas, guardado, resgatado, economia: guardado - resgatado, transacoes: c.length, pendentes: movs.filter((m) => m.situacao === 'pendente').length }
}

export function porCategoria(movs: Movimento[], tipo: 'receita' | 'despesa') {
  const mapa = new Map<string, { categoria: string; centavos: number; n: number }>()
  for (const m of confirmados(movs).filter((x) => x.tipo === tipo)) {
    const categoria = m.categoria || 'Sem categoria'
    const item = mapa.get(categoria) ?? { categoria, centavos: 0, n: 0 }
    mapa.set(categoria, { categoria, centavos: item.centavos + m.centavos, n: item.n + 1 })
  }
  return [...mapa.values()].sort((a, b) => b.centavos - a.centavos)
}

/** Entradas, saídas e saldo acumulado do período, por dia ou por mês. */
export function serieDoBanco(movs: Movimento[], chaves: string[], por: 'dia' | 'mes') {
  const chave = (m: Movimento) => (por === 'dia' ? m.data : mesDe(m.data))
  const c = confirmados(movs)
  const entradas = chaves.map((k) => soma(c.filter((m) => m.tipo === 'receita' && chave(m) === k), (m) => m.centavos))
  const saidas = chaves.map((k) => soma(c.filter((m) => m.tipo === 'despesa' && chave(m) === k), (m) => m.centavos))
  let total = 0
  return { entradas, saidas, acumulado: entradas.map((e, i) => (total += e - saidas[i])) }
}

export function diasDoMes(mes: string, ate?: string): string[] {
  const [a, m] = mes.split('-').map(Number)
  const todos = Array.from({ length: new Date(Date.UTC(a, m, 0)).getUTCDate() }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`)
  return ate ? todos.filter((d) => d <= ate) : todos
}
export const ultimosMeses = (mes: string, n: number) => Array.from({ length: n }, (_, i) => mesVizinho(mes, i - n + 1))

const chaveDoLugar = (m: Movimento) => (m.estabelecimento || m.descricao).trim().toLowerCase()

/** Movimentos que pedem conferência. A correção é feita no bot: aqui é só leitura. */
export function paraRevisar(movs: Movimento[]) {
  const c = movs.filter((m) => m.situacao !== 'estornada')
  const repetidos = new Map<string, number>()
  for (const m of c) { const k = `${m.data}|${m.centavos}|${m.tipo}|${chaveDoLugar(m)}`; repetidos.set(k, (repetidos.get(k) ?? 0) + 1) }
  const porCat = new Map<string, number[]>()
  for (const m of c.filter((x) => x.tipo === 'despesa' && x.categoria)) porCat.set(m.categoria, [...(porCat.get(m.categoria) ?? []), m.centavos])
  const mediana = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]
  return c.flatMap((m) => {
    const motivos: string[] = []
    const gasto = m.tipo === 'receita' || m.tipo === 'despesa'
    if (gasto && !m.categoria) motivos.push('Sem categoria')
    if (gasto && !m.escopo) motivos.push('Pessoal ou empresarial?')
    if (m.confianca !== null && m.confianca < 60) motivos.push('Bot com pouca certeza')
    if ((repetidos.get(`${m.data}|${m.centavos}|${m.tipo}|${chaveDoLugar(m)}`) ?? 0) > 1) motivos.push('Possível duplicidade')
    const da = porCat.get(m.categoria)
    if (m.tipo === 'despesa' && da && da.length >= 4 && m.centavos > mediana(da) * 3) motivos.push('Valor incomum')
    return motivos.length ? [{ movimento: m, motivos }] : []
  })
}

/** Despesas que aparecem em 3 meses ou mais, com valor parecido (até 25% de diferença). */
export function recorrentes(movs: Movimento[]) {
  const grupos = new Map<string, Movimento[]>()
  for (const m of confirmados(movs).filter((x) => x.tipo === 'despesa' && chaveDoLugar(x))) grupos.set(chaveDoLugar(m), [...(grupos.get(chaveDoLugar(m)) ?? []), m])
  return [...grupos.values()].flatMap((g) => {
    const meses = new Set(g.map((m) => mesDe(m.data)))
    if (meses.size < 3) return []
    const media = soma(g, (m) => m.centavos) / g.length
    if (g.some((m) => Math.abs(m.centavos - media) > media * 0.25)) return []
    const ultimo = [...g].sort((a, b) => b.data.localeCompare(a.data))[0]
    return [{ nome: ultimo.estabelecimento || ultimo.descricao, categoria: ultimo.categoria, centavos: Math.round(media), meses: meses.size, dia: Number(ultimo.data.slice(8)), ultimo: ultimo.data }]
  }).sort((a, b) => b.centavos - a.centavos)
}

/** Indicadores de saúde. `historico` = até 6 meses completos anteriores. */
export function saude(doPeriodo: Movimento[], historico: Movimento[], retrato: Retrato | null) {
  const r = resumoBanco(doPeriodo)
  const meses = new Set(historico.map((m) => mesDe(m.data))).size
  const h = resumoBanco(historico)
  const gastoMedio = meses ? h.despesas / meses : null
  const rendaMedia = meses ? h.receitas / meses : null
  const fixos = soma(recorrentes(historico), (x) => x.centavos)
  return {
    taxaEconomia: r.receitas ? (r.resultado / r.receitas) * 100 : null,
    comprometimento: rendaMedia && fixos ? (fixos / rendaMedia) * 100 : null,
    coberturaMeses: gastoMedio && retrato?.reservado != null ? retrato.reservado / gastoMedio : null,
  }
}

// ------------------------------------------------------------ cadastro × banco

/**
 * Liga cada lançamento ao movimento do banco: o vínculo gravado (baixa) ou, sem ele, mesmo tipo e valor com até 5 dias de diferença.
 * Cada movimento serve a um lançamento só. Serve para não somar o mesmo pagamento duas vezes e para sugerir a baixa.
 */
export function conciliar(lancamentos: LancamentoComVinculo[], movs: Movimento[]) {
  const usados = new Set(lancamentos.map((l) => l.movimentoId).filter(Boolean) as string[])
  const pares = new Map<string, string>()
  for (const l of lancamentos) if (l.movimentoId) pares.set(l.id, l.movimentoId)
  const livres = confirmados(movs)
  for (const l of [...lancamentos].sort((a, b) => a.data.localeCompare(b.data))) {
    if (pares.has(l.id)) continue
    const tipo = l.tipo === 'entrada' ? 'receita' : 'despesa'
    const achado = livres
      .filter((m) => !usados.has(m.id) && m.tipo === tipo && m.centavos === l.centavos && Math.abs(dias(m.data, l.data)) <= 5)
      .sort((a, b) => Math.abs(dias(a.data, l.data)) - Math.abs(dias(b.data, l.data)))[0]
    if (achado) { pares.set(l.id, achado.id); usados.add(achado.id) }
  }
  const porId = new Map(movs.map((m) => [m.id, m]))
  const baixas = lancamentos.flatMap((l) => (!l.pago && pares.has(l.id) && porId.has(pares.get(l.id)!) ? [{ lancamento: l, movimento: porId.get(pares.get(l.id)!)! }] : []))
  return { pares, baixas }
}

/** Faturamento por mês: receitas do banco (menos as pessoais) + recebidos lançados que não estão no banco. null = sem dado. */
export function faturamentoPorMes(movs: Movimento[], lancamentos: LancamentoComVinculo[], meses: string[]): (number | null)[] {
  const { pares } = conciliar(lancamentos, movs)
  const banco = confirmados(movs).filter((m) => m.tipo === 'receita' && m.escopo !== 'pessoal')
  const fora = lancamentos.filter((l) => l.tipo === 'entrada' && l.pago && !pares.has(l.id))
  return meses.map((mes) => {
    const a = banco.filter((m) => mesDe(m.data) === mes), b = fora.filter((l) => mesDe(l.data) === mes)
    return a.length || b.length ? soma(a, (m) => m.centavos) + soma(b, (l) => l.centavos) : null
  })
}

// ------------------------------------------------------------ projeções

/** Crescimento médio por mês (composto) nos últimos meses com dado, limitado a −30% e +50% para um mês atípico não distorcer. */
export function crescimentoMedio(serie: (number | null)[]): number | null {
  const com = serie.filter((v): v is number => v !== null && v > 0).slice(-4)
  if (com.length < 2) return null
  const g = (com[com.length - 1] / com[0]) ** (1 / (com.length - 1)) - 1
  return Math.min(0.5, Math.max(-0.3, g))
}

/** O que já está previsto num mês: a receber lançado + CRM aberto, pesado pela chance de fechar. */
export function previstoNoMes(mes: string, lancamentos: LancamentoComVinculo[], previsoes: Previsao[]) {
  const aReceber = soma(lancamentos.filter((l) => l.tipo === 'entrada' && !l.pago && mesDe(l.data) === mes), (l) => l.centavos)
  const crm = soma(previsoes.filter((p) => p.situacao !== 'perdida'), (p) => {
    const inicio = mesDe(p.data)
    const dentro = mes >= inicio && mes <= mesVizinho(inicio, p.meses - 1)
    return dentro ? Math.round((p.centavos * (p.situacao === 'ganha' ? 100 : p.probabilidade)) / 100) : 0
  })
  return { aReceber, crm, total: aReceber + crm }
}

/**
 * Próximos meses a partir do último mês fechado. `extra` = quanto acelerar além do ritmo atual (0.1 = +10 pontos por mês);
 * `jaEntrou` = o que o mês em andamento já faturou (a projeção dele não fica abaixo disso).
 */
export function projetar(serie: (number | null)[], mesAtual: string, lancamentos: LancamentoComVinculo[], previsoes: Previsao[], extra = 0.1, n = 6, jaEntrou = 0) {
  const base = [...serie].reverse().find((v): v is number => v !== null && v > 0) ?? null
  const ritmo = crescimentoMedio(serie)
  const g = ritmo ?? 0
  const meses = Array.from({ length: n }, (_, i) => {
    const mes = mesVizinho(mesAtual, i)
    const k = i + 1
    const p = previstoNoMes(mes, lancamentos, previsoes)
    const com = (taxa: number) => (base === null ? p.total : Math.round(base * (1 + taxa) ** k))
    const piso = i ? 0 : jaEntrou
    return { mes, previsto: p.total, conservador: Math.max(com(Math.min(0, g * 1.5)), piso), manter: Math.max(com(g), p.total, piso), acelerar: Math.max(com(g + extra), p.total, piso) }
  })
  return { base, ritmo, meses, poucoHistorico: serie.filter((v) => v !== null).length < 3 }
}

export type Simulacao = { investimento: number; cpl: number; conversao: number; ticket: number; faturamentoAtual: number; investimentoAtual: number; perda: number }

/**
 * Projeção por investimento em tráfego. `conversao` = % de leads que viram venda; `perda` = quanto o custo por lead
 * sobe (%) cada vez que o investimento dobra. No investimento atual, o resultado é o faturamento atual.
 */
export function simularTrafego(s: Simulacao) {
  const rodar = (inv: number) => {
    const dobras = s.investimentoAtual > 0 ? Math.max(0, Math.log2(inv / s.investimentoAtual)) : 0
    const cpl = s.cpl * (1 + s.perda / 100) ** dobras
    const leads = cpl > 0 ? inv / cpl : 0
    const vendas = leads * (s.conversao / 100)
    return { cpl: Math.round(cpl), leads, vendas, receita: Math.round(vendas * s.ticket) }
  }
  const novo = rodar(s.investimento)
  const atual = rodar(s.investimentoAtual)
  // Muda só a diferença de vendas novas em relação ao investimento de hoje.
  return { ...novo, faturamento: Math.max(0, s.faturamentoAtual + novo.receita - atual.receita), acimaDoFaturamento: atual.receita > s.faturamentoAtual && s.faturamentoAtual > 0 }
}

// ------------------------------------------------------------ MEI, contas e alertas

export function acompanharMei(meses: string[], faturamento: (number | null)[], limite: number, hoje: string) {
  const ano = hoje.slice(0, 4)
  const doAno = meses.map((m, i) => ({ m, v: faturamento[i] })).filter((x) => x.m.startsWith(ano) && x.v !== null)
  const acumulado = soma(doAno, (x) => x.v!)
  const fechados = doAno.filter((x) => x.m < mesDe(hoje))
  const restantes = 12 - Number(hoje.slice(5, 7))
  const media = fechados.length ? soma(fechados, (x) => x.v!) / fechados.length : null
  return { acumulado, limite, pct: limite ? (acumulado / limite) * 100 : 0, projecao: media === null ? null : Math.round(acumulado + media * restantes) }
}

/** "Quanto posso gastar hoje": saldo disponível menos o que ainda vence no mês, dividido pelos dias que faltam. */
export function podeGastarHoje(disponivel: number | null, lancamentos: LancamentoComVinculo[], hoje: string) {
  if (disponivel === null) return null
  const fim = diasDoMes(mesDe(hoje)).length
  const aPagar = soma(lancamentos.filter((l) => l.tipo === 'saida' && !l.pago && mesDe(l.data) <= mesDe(hoje)), (l) => l.centavos)
  const restantes = fim - Number(hoje.slice(8)) + 1
  return { valor: Math.max(0, Math.floor((disponivel - aPagar) / restantes)), disponivel, aPagar, restantes }
}

export type Alerta = { tom: 'ruim' | 'atencao'; titulo: string; texto: string }
const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function alertas(a: { hoje: string; agora: number; lancamentos: LancamentoComVinculo[]; movimentos: Movimento[]; orcamentos: Orcamento[]; retrato: Retrato | null; ajustes: Ajustes; mei: ReturnType<typeof acompanharMei>; ultimoEnvio: string | null }): Alerta[] {
  const lista: Alerta[] = []
  const pendentes = a.lancamentos.filter((l) => !l.pago)
  const grupo = (itens: LancamentoComVinculo[], tom: Alerta['tom'], titulo: string) => { if (itens.length) lista.push({ tom, titulo, texto: `${itens.length} lançamento${itens.length > 1 ? 's' : ''} · ${brl(soma(itens, (l) => l.centavos))}` }) }
  grupo(pendentes.filter((l) => l.tipo === 'saida' && l.data < a.hoje), 'ruim', 'Contas atrasadas')
  grupo(pendentes.filter((l) => l.tipo === 'saida' && l.data === a.hoje), 'atencao', 'Contas que vencem hoje')
  grupo(pendentes.filter((l) => l.tipo === 'entrada' && l.data < a.hoje), 'atencao', 'Recebimentos atrasados')
  const doMes = a.movimentos.filter((m) => mesDe(m.data) === mesDe(a.hoje))
  for (const o of a.orcamentos) {
    const gasto = porCategoria(noContexto(doMes, o.escopo), 'despesa').find((c) => c.categoria === o.categoria)?.centavos ?? 0
    if (gasto >= o.limite * 0.8) lista.push({ tom: gasto > o.limite ? 'ruim' : 'atencao', titulo: `Orçamento de ${o.categoria}`, texto: `${brl(gasto)} de ${brl(o.limite)}` })
  }
  if (a.mei.pct >= 80) lista.push({ tom: a.mei.pct >= 100 ? 'ruim' : 'atencao', titulo: 'Limite do MEI', texto: `${Math.round(a.mei.pct)}% do limite do ano já faturado` })
  if (a.ajustes.reservaMinima && a.retrato?.reservado != null && a.retrato.reservado < a.ajustes.reservaMinima) lista.push({ tom: 'atencao', titulo: 'Reserva abaixo do mínimo', texto: `${brl(a.retrato.reservado)} de ${brl(a.ajustes.reservaMinima)}` })
  if (a.ultimoEnvio && a.agora - Date.parse(a.ultimoEnvio) > 24 * 3_600_000) lista.push({ tom: 'ruim', titulo: 'Bot sem enviar dados', texto: 'Há mais de 24 horas. Confira a VPS.' })
  return lista
}
