import { describe, expect, it } from 'vitest'
import { conciliar, crescimentoMedio, faturamentoPorMes, podeGastarHoje, projetar, resumoBanco, simularTrafego, type LancamentoComVinculo, type Movimento } from '@/dominio/financeiro-analise'
import { EnvioDoBotSchema, EXEMPLO_DE_ENVIO, linhasDoEnvio } from '@/dominio/financeiro-bot'

const mov = (m: Partial<Movimento>): Movimento => ({ id: 'm', origem: 'x', data: '2026-10-10', hora: '10:00', descricao: '', estabelecimento: '', centavos: 100, tipo: 'receita', categoria: '', subcategoria: '', escopo: 'empresarial', forma: '', instituicao: 'Mercado Pago', situacao: 'confirmada', confianca: null, motivo: '', cofrinho: '', recebidoEm: '', ...m })
const lanc = (l: Partial<LancamentoComVinculo>): LancamentoComVinculo => ({ id: 'l', tipo: 'entrada', categoria: 'Mensalidade', descricao: '', centavos: 100, data: '2026-10-10', pago: true, clienteId: null, clienteNome: null, movimentoId: null, ...l })

describe('financeiro', () => {
  it('transferência, Cofrinho e fatura não são receita nem despesa', () => {
    const r = resumoBanco([mov({ centavos: 1000 }), mov({ tipo: 'despesa', centavos: 300 }), mov({ tipo: 'transferencia', centavos: 999 }), mov({ tipo: 'guardado', centavos: 200 }), mov({ tipo: 'resgate', centavos: 50 }), mov({ tipo: 'fatura', centavos: 700 }), mov({ centavos: 5, situacao: 'estornada' })])
    expect([r.receitas, r.despesas, r.resultado, r.economia]).toEqual([1000, 300, 700, 150])
  })

  it('o mesmo pagamento no banco e no cadastro conta uma vez só; o pendente vira sugestão de baixa', () => {
    const movs = [mov({ id: 'a', centavos: 500 }), mov({ id: 'b', centavos: 800, data: '2026-10-12' })]
    const lancs = [lanc({ id: '1', centavos: 500 }), lanc({ id: '2', centavos: 800, pago: false }), lanc({ id: '3', centavos: 90 })]
    expect(conciliar(lancs, movs).baixas.map((b) => b.lancamento.id)).toEqual(['2'])
    expect(faturamentoPorMes(movs, lancs, ['2026-09', '2026-10'])).toEqual([null, 1390])
  })

  it('projeta mantendo o ritmo, sem passar do que já está previsto', () => {
    expect(crescimentoMedio([null, 1000, 1100, 1210])).toBeCloseTo(0.1)
    expect(crescimentoMedio([1000])).toBeNull()
    const p = projetar([1000, 1100, 1210], '2026-10', [lanc({ pago: false, centavos: 5000, data: '2026-11-05' })], [], 0.1, 2)
    expect(p.meses.map((m) => [m.conservador, m.manter, m.acelerar])).toEqual([[1210, 1331, 1452], [1210, 5000, 5000]])
  })

  it('simulador: no investimento atual devolve o faturamento atual; dobrar rende menos que o dobro de leads', () => {
    const base = { cpl: 1000, conversao: 10, ticket: 50_000, faturamentoAtual: 2_000_000, investimentoAtual: 100_000, perda: 15 }
    expect(simularTrafego({ ...base, investimento: 100_000 }).faturamento).toBe(2_000_000)
    const dobro = simularTrafego({ ...base, investimento: 200_000 })
    expect(dobro.leads).toBeCloseTo(200 / 1.15)
    expect(dobro.faturamento).toBeGreaterThan(2_000_000)
  })

  it('quanto posso gastar: desconta o que ainda vence no mês', () => {
    expect(podeGastarHoje(100_000, [lanc({ tipo: 'saida', pago: false, centavos: 40_000 })], '2026-10-30')?.valor).toBe(30_000)
    expect(podeGastarHoje(null, [], '2026-10-30')).toBeNull()
  })

  it('o exemplo do bot é válido e ids repetidos não duplicam', () => {
    const envio = EnvioDoBotSchema.parse({ ...EXEMPLO_DE_ENVIO, movimentos: [...EXEMPLO_DE_ENVIO.movimentos, EXEMPLO_DE_ENVIO.movimentos[0]] })
    expect(linhasDoEnvio(envio).movimentos).toHaveLength(2)
    expect(EnvioDoBotSchema.safeParse({ movimentos: [{ id: '1', data: 'ontem', valorCentavos: -1, tipo: 'x' }] }).success).toBe(false)
  })
})
