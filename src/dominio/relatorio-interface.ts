/**
 * Relatório guardado → o que a tela "Relatório" mostra. Roda no servidor: o navegador só recebe estes números,
 * nunca os avisos internos nem o investimento quando a agência escolheu não mostrar.
 */
import { leadsDoRelatorio, type RelatorioCompartilhado } from './relatorio-compartilhado'

export type LinhaPaga = { name: string; spend: number | null; reach: number; leads: number; cost: number | null }
export type LinhaOrganica = { name: string; reach: number; actions: number; leads: number | null }
export type RelatorioNaTela = {
  cliente: string
  titulo: string
  periodo: string
  /** Nome do arquivo exportado: mês do fim do período (AAAA-MM). */
  mes: string
  alcance: number | null
  contatos: number
  investido: number | null
  custo: number | null
  pagos: LinhaPaga[]
  organicos: LinhaOrganica[]
  meses: { rotulo: string; contatos: number }[]
  destaques: string[]
}

const dia = (d: string) => d.slice(0, 10).split('-').reverse().join('/')
const nomeDoMes = (mes: string, month: 'long' | 'short') => new Intl.DateTimeFormat('pt-BR', { month, timeZone: 'UTC' }).format(new Date(`${mes}-15T12:00:00Z`)).replace('.', '')

export function relatorioNaTela(r: RelatorioCompartilhado): RelatorioNaTela {
  const a = r.anuncios
  const mostra = a?.investido !== null
  const pagos = ([['Meta Ads', a?.meta], ['Google Ads', a?.google]] as const).flatMap(([name, p]) => (p ? [{ name, spend: mostra ? p.investido : null, reach: p.impressoes, leads: p.leads, cost: mostra ? p.custoPorLead : null }] : []))
  const m = r.meuNegocio
  const organicos: LinhaOrganica[] = [
    ...(r.instagram ? [{ name: 'Instagram', reach: r.instagram.alcance, actions: r.instagram.interacoes, leads: null }] : []),
    ...(m ? [{ name: 'Google Meu Negócio', reach: m.visualizacoes, actions: m.ligacoes + m.site + m.rotas, leads: null }] : []),
    ...(r.bio ? [{ name: 'Página da bio', reach: r.bio.visualizacoes ?? r.bio.visitas ?? 0, actions: r.bio.toques, leads: r.bio.leadsOrganicos ?? null }] : []),
  ]
  const mes = r.ate.slice(0, 7)
  const inteiro = r.de.slice(0, 7) === mes
  return {
    cliente: r.cliente,
    titulo: inteiro ? `Relatório de ${nomeDoMes(mes, 'long')}, ${r.cliente}` : `Relatório, ${r.cliente}`,
    periodo: `De ${dia(r.de)} a ${dia(r.ate)}.`,
    mes,
    alcance: r.instagram?.alcance ?? null,
    contatos: (a ? leadsDoRelatorio(a) : 0) + (r.bio?.leadsOrganicos ?? 0),
    investido: a?.investido ?? null,
    custo: mostra ? (a?.custoPorLead ?? null) : null,
    pagos,
    organicos,
    meses: (r.resultados?.meses ?? []).map((x) => ({ rotulo: `${nomeDoMes(x.mes, 'short')}/${x.mes.slice(2, 4)}`, contatos: x.leads })),
    destaques: r.destaques ?? [],
  }
}
