// Seguidores do Instagram por idade e gênero, a partir da resposta da Meta (follower_demographics).
export type Publico = { idades: string[]; series: { name: string; values: number[] }[]; total: number }

const GENEROS = [['F', 'Feminino'], ['M', 'Masculino'], ['U', 'Não informado']] as const

export type RespostaPublico = { data?: { total_value?: { breakdowns?: { dimension_keys?: string[]; results?: { dimension_values: string[]; value: number }[] }[] } }[] }

/** null quando a Meta não entrega os dados (menos de 100 seguidores, sem permissão etc.). */
export function publicoPorIdadeEGenero(r: RespostaPublico): Publico | null {
  const quebra = r.data?.[0]?.total_value?.breakdowns?.[0]
  const chaves = quebra?.dimension_keys ?? []
  const iIdade = chaves.indexOf('age'), iGenero = chaves.indexOf('gender')
  const linhas = quebra?.results ?? []
  if (iIdade < 0 || !linhas.length) return null
  const idades = [...new Set(linhas.map((l) => l.dimension_values[iIdade]))].sort()
  const soma = (idade: string, genero?: string) => linhas.reduce((s, l) => s + (l.dimension_values[iIdade] === idade && (genero === undefined || l.dimension_values[iGenero] === genero) ? l.value : 0), 0)
  const series = iGenero < 0
    ? [{ name: 'Seguidores', values: idades.map((i) => soma(i)) }]
    : GENEROS.map(([g, name]) => ({ name, values: idades.map((i) => soma(i, g)) })).filter((s) => s.values.some(Boolean))
  return { idades, series, total: linhas.reduce((s, l) => s + l.value, 0) }
}
