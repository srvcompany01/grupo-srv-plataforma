// Formato do que o bot do Mercado Pago envia para a plataforma. Só entrada de dados: nada aqui age no banco.
import * as z from 'zod'

export const TIPOS_MOVIMENTO = ['receita', 'despesa', 'transferencia', 'guardado', 'resgate', 'fatura'] as const
export type TipoMovimento = (typeof TIPOS_MOVIMENTO)[number]

const centavos = z.number().int().min(-100_000_000_000).max(100_000_000_000)
const positivo = z.number().int().positive().max(99_999_999_999)
const texto = (max: number) => z.string().trim().max(max)
const quando = z.string().datetime({ offset: true })
const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

const movimento = z.object({
  id: texto(120).min(1),
  data: quando,
  valorCentavos: positivo,
  tipo: z.enum(TIPOS_MOVIMENTO),
  descricao: texto(300).default(''),
  estabelecimento: texto(160).default(''),
  categoria: texto(60).default(''),
  subcategoria: texto(60).default(''),
  escopo: z.enum(['pessoal', 'empresarial']).nullish(),
  formaPagamento: texto(40).default(''),
  instituicao: texto(60).default('Mercado Pago'),
  situacao: z.enum(['confirmada', 'pendente', 'estornada']).default('confirmada'),
  confianca: z.number().int().min(0).max(100).nullish(),
  motivo: texto(300).default(''),
  cofrinho: texto(80).default(''),
})

const cofrinho = z.object({ nome: texto(80).min(1), saldoCentavos: centavos.nullish(), metaCentavos: centavos.nullish(), rendimentoCentavos: centavos.nullish() })
const cartao = z.object({
  limiteCentavos: centavos.nullish(),
  usadoCentavos: centavos.nullish(),
  faturaAtualCentavos: centavos.nullish(),
  vencimento: dia.nullish(),
  proximasFaturas: z.array(z.object({ mes: z.string().regex(/^\d{4}-\d{2}$/), valorCentavos: centavos })).max(36).default([]),
})
const retrato = z.object({ momento: quando, disponivelCentavos: centavos.nullish(), reservadoCentavos: centavos.nullish(), cofrinhos: z.array(cofrinho).max(60).nullish(), cartao: cartao.nullish() })
const insight = z.object({
  id: texto(120).min(1),
  titulo: texto(160).min(1),
  explicacao: texto(1500).default(''),
  impactoCentavos: centavos.nullish(),
  prioridade: z.enum(['alta', 'media', 'baixa']).default('media'),
  evidencia: texto(600).default(''),
  periodo: texto(60).default(''),
})

export const EnvioDoBotSchema = z.object({
  movimentos: z.array(movimento).max(1000).default([]),
  retrato: retrato.nullish(),
  insights: z.array(insight).max(200).default([]),
})
export type EnvioDoBot = z.infer<typeof EnvioDoBotSchema>
export type Cofrinho = z.infer<typeof cofrinho>
export type CartaoBanco = z.infer<typeof cartao>

/** Linhas prontas para o banco. O mesmo id enviado de novo atualiza a linha (não duplica). */
export function linhasDoEnvio(envio: EnvioDoBot) {
  const porId = <T extends { id: string }>(itens: T[]) => [...new Map(itens.map((i) => [i.id, i])).values()]
  const movimentos = porId(envio.movimentos).map((m) => ({
    external_id: m.id, occurred_at: m.data, amount_cents: m.valorCentavos, kind: m.tipo, description: m.descricao, merchant: m.estabelecimento,
    category: m.categoria, subcategory: m.subcategoria, scope: m.escopo ?? null, method: m.formaPagamento, institution: m.instituicao,
    status: m.situacao, confidence: m.confianca ?? null, reason: m.motivo, pocket: m.cofrinho,
  }))
  const r = envio.retrato
  return {
    movimentos,
    insights: porId(envio.insights).map((i) => ({ external_id: i.id, title: i.titulo, body: i.explicacao, impact_cents: i.impactoCentavos ?? null, priority: i.prioridade, evidence: i.evidencia, period: i.periodo })),
    retrato: r ? { taken_at: r.momento, available_cents: r.disponivelCentavos ?? null, reserved_cents: r.reservadoCentavos ?? null, pockets: r.cofrinhos ?? null, card: r.cartao ?? null } : null,
  }
}

/** Exemplo com valores inventados, mostrado na aba Integrações. */
export const EXEMPLO_DE_ENVIO = {
  movimentos: [
    { id: 'mp-000001', data: '2026-01-10T14:32:00-03:00', valorCentavos: 150000, tipo: 'receita', descricao: 'Pix recebido', estabelecimento: 'Cliente Exemplo', categoria: 'Serviços', escopo: 'empresarial', formaPagamento: 'Pix', confianca: 96, motivo: 'Pagamento recorrente de cliente' },
    { id: 'mp-000002', data: '2026-01-10T18:05:00-03:00', valorCentavos: 20000, tipo: 'guardado', descricao: 'Aplicação no Cofrinho', cofrinho: 'Impostos' },
  ],
  retrato: { momento: '2026-01-10T18:10:00-03:00', disponivelCentavos: 480000, reservadoCentavos: 120000, cofrinhos: [{ nome: 'Impostos', saldoCentavos: 70000, metaCentavos: 200000 }] },
  insights: [{ id: 'ins-0001', titulo: 'Gasto com ferramentas subiu', explicacao: 'Texto de exemplo.', prioridade: 'media' }],
}
