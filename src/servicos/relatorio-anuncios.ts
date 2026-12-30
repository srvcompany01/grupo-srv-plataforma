// Relatório de anúncios de um cliente, por plataforma: período escolhido, período anterior, dia a dia e públicos.
import { somarDias } from '@/dominio/agenda'
import type { PagoPorDia } from '@/dominio/insights'
import { diasDoPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { pagoPorDiaGoogle, quebraGoogle } from './google-agencia'
import { contaNoPeriodoMeta, metaPorDiaPorTipo, quebraMeta, resumoMetaPorTipo } from './meta-anuncios'

export type NumerosDoPeriodo = {
  gasto: number
  /** null = a plataforma não informa. */
  alcance: number | null
  impressoes: number
  cliques: number
  contatos: number
  /** Gasto que conta no custo por contato (no Meta, só o das campanhas de captação). */
  gastoContatos: number
  vendas: number | null
  valor: number
}
export type Fatia = { nome: string; valor: number }
export type RelatorioPlataforma = {
  atual: NumerosDoPeriodo
  antes: NumerosDoPeriodo | null
  dias: { dia: string; gasto: number; gastoAntes: number; contatos: number; cliques: number }[]
  idade: { rotulos: string[]; series: { name: string; values: number[] }[] } | null
  pizzas: { titulo: string; fatias: Fatia[] }[]
}

/** Mesmo número de dias, terminando na véspera do período. */
export function periodoAnterior(p: Pick<PeriodoAnuncios, 'de' | 'ate'>) {
  const ate = somarDias(p.de, -1)
  return { de: somarDias(ate, -(diasDoPeriodo(p).length - 1)), ate }
}

const soNumeros = <T,>(r: T | { erro: string }): r is T => !(r && typeof r === 'object' && 'erro' in r)
const APARELHOS: Record<string, string> = { mobile_app: 'Celular (aplicativo)', mobile_web: 'Celular (navegador)', desktop: 'Computador', MOBILE: 'Celular', DESKTOP: 'Computador', TABLET: 'Tablet', CONNECTED_TV: 'TV', OTHER: 'Outros' }
const fatias = (linhas: [string, number][]) => {
  const m = new Map<string, number>()
  for (const [nome, v] of linhas) if (v > 0) m.set(nome, (m.get(nome) ?? 0) + v)
  return [...m].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor)
}

export async function relatorioMeta(contaId: string, periodo: Pick<PeriodoAnuncios, 'de' | 'ate'>): Promise<RelatorioPlataforma | { erro: string }> {
  const antes = periodoAnterior(periodo)
  const [conta, contaAntes, tipo, tipoAntes, porDia, porDiaAntes, publico, aparelho] = await Promise.all([
    contaNoPeriodoMeta(contaId, periodo), contaNoPeriodoMeta(contaId, antes),
    resumoMetaPorTipo(contaId, periodo), resumoMetaPorTipo(contaId, antes),
    metaPorDiaPorTipo(contaId, periodo), metaPorDiaPorTipo(contaId, antes),
    quebraMeta(contaId, periodo, 'age,gender'), quebraMeta(contaId, periodo, 'impression_device'),
  ])
  if (!soNumeros(conta)) return conta
  if (!soNumeros(tipo)) return tipo
  const numeros = (c: typeof conta, t: typeof tipo): NumerosDoPeriodo => ({ gasto: c.gasto, alcance: c.alcance, impressoes: c.impressoes, cliques: c.cliquesLink, contatos: t.captacao.leads, gastoContatos: t.captacao.gasto, vendas: c.vendas, valor: c.valor })
  const diasAntes = diasDoPeriodo(antes)
  const dias = diasDoPeriodo(periodo).map((dia, i) => {
    const d = soNumeros(porDia) ? porDia.get(dia) : undefined
    const a = soNumeros(porDiaAntes) ? porDiaAntes.get(diasAntes[i]) : undefined
    return { dia, gasto: d?.total.gasto ?? 0, gastoAntes: a?.total.gasto ?? 0, contatos: d?.captacao.leads ?? 0, cliques: d?.total.cliquesLink ?? 0 }
  })
  let idade: RelatorioPlataforma['idade'] = null
  if (soNumeros(publico) && publico.length) {
    const rotulos = [...new Set(publico.map((l) => l.age ?? '?'))].sort()
    idade = { rotulos, series: ([['Mulheres', 'female'], ['Homens', 'male'], ['Não informado', 'unknown']] as const).map(([name, g]) => ({ name, values: rotulos.map((r) => publico.filter((l) => l.age === r && l.gender === g).reduce((s, l) => s + Number(l.impressions ?? 0), 0)) })) }
  }
  const pizzas = [
    { titulo: 'Impressões por aparelho', fatias: soNumeros(aparelho) ? fatias(aparelho.map((l) => [APARELHOS[l.impression_device ?? ''] ?? (/iphone|android_smartphone/.test(l.impression_device ?? '') ? 'Celular' : /ipad|tablet|ipod/.test(l.impression_device ?? '') ? 'Tablet' : 'Outros'), Number(l.impressions ?? 0)])) : [] },
    { titulo: 'Contatos por tipo', fatias: fatias([['Conversas', tipo.captacao.conversas], ['Formulários', tipo.captacao.formularios], ['Site', tipo.captacao.site]]) },
  ]
  return { atual: numeros(conta, tipo), antes: soNumeros(contaAntes) && soNumeros(tipoAntes) ? numeros(contaAntes, tipoAntes) : null, dias, idade, pizzas }
}

const IDADES: Record<string, string> = { AGE_RANGE_18_24: '18-24', AGE_RANGE_25_34: '25-34', AGE_RANGE_35_44: '35-44', AGE_RANGE_45_54: '45-54', AGE_RANGE_55_64: '55-64', AGE_RANGE_65_UP: '65+', AGE_RANGE_UNDETERMINED: '?', UNDETERMINED: '?' }
const GENEROS: Record<string, string> = { FEMALE: 'Mulheres', MALE: 'Homens', UNDETERMINED: 'Não informado' }

export async function relatorioGoogle(contaId: string, periodo: Pick<PeriodoAnuncios, 'de' | 'ate'>): Promise<RelatorioPlataforma | { erro: string }> {
  const antes = periodoAnterior(periodo)
  const [porDia, porDiaAntes, aparelho, idades, generos] = await Promise.all([
    pagoPorDiaGoogle(contaId, periodo), pagoPorDiaGoogle(contaId, antes),
    quebraGoogle(contaId, periodo, 'aparelho'), quebraGoogle(contaId, periodo, 'idade'), quebraGoogle(contaId, periodo, 'genero'),
  ])
  if (!soNumeros(porDia)) return porDia
  const numeros = (ds: PagoPorDia[]): NumerosDoPeriodo => {
    const s = (f: (d: PagoPorDia) => number) => ds.reduce((t, d) => t + f(d), 0)
    return { gasto: s((d) => d.gasto), alcance: null, impressoes: s((d) => d.impressoes), cliques: s((d) => d.cliques), contatos: s((d) => d.conversoes ?? 0), gastoContatos: s((d) => d.gasto), vendas: null, valor: s((d) => d.valor ?? 0) }
  }
  const diasAntes = diasDoPeriodo(antes)
  const dias = diasDoPeriodo(periodo).map((dia, i) => {
    const d = porDia.find((x) => x.dia === dia)
    const a = soNumeros(porDiaAntes) ? porDiaAntes.find((x) => x.dia === diasAntes[i]) : undefined
    return { dia, gasto: d?.gasto ?? 0, gastoAntes: a?.gasto ?? 0, contatos: d?.conversoes ?? 0, cliques: d?.cliques ?? 0 }
  })
  let idade: RelatorioPlataforma['idade'] = null
  if (soNumeros(idades) && idades.length) {
    const ordenadas = idades.map((l) => ({ nome: IDADES[l.chave] ?? '?', valor: l.impressoes })).sort((a, b) => a.nome.localeCompare(b.nome))
    idade = { rotulos: ordenadas.map((l) => l.nome), series: [{ name: 'Impressões', values: ordenadas.map((l) => l.valor) }] }
  }
  const pizzas = [
    { titulo: 'Impressões por aparelho', fatias: soNumeros(aparelho) ? fatias(aparelho.map((l) => [APARELHOS[l.chave] ?? 'Outros', l.impressoes])) : [] },
    { titulo: 'Impressões por gênero', fatias: soNumeros(generos) ? fatias(generos.map((l) => [GENEROS[l.chave] ?? 'Não informado', l.impressoes])) : [] },
  ]
  return { atual: numeros(porDia), antes: soNumeros(porDiaAntes) ? numeros(porDiaAntes) : null, dias, idade, pizzas }
}
