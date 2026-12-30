// Relatório de uma plataforma de anúncios: funil, números com comparação, gráficos e pizzas, na cor dela.
import type { PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { cn } from '@/lib/cn'
import { relatorioGoogle, relatorioMeta, type NumerosDoPeriodo, type RelatorioPlataforma } from '@/servicos/relatorio-anuncios'
import { Grafico } from './interativos'
import { Logo } from './pecas'
import { CAIXA, div, FunilDeEtapas, Grade, inteiro, pct, Pizza, QuadrosDeNumero, reais, retorno, vezes, type Etapa, type Sentido } from './relatorio-pecas'

export type Plataforma = 'meta' | 'google'
const NOME = { meta: 'Meta Ads', google: 'Google Ads' }

type Metrica = { rotulo: string; valor: (n: NumerosDoPeriodo) => number | null; formato: (n: number) => string; sentido: Sentido; destaque?: boolean }

function metricas(p: Plataforma): Metrica[] {
  const lista: (Metrica | false)[] = [
    { rotulo: 'Valor investido', valor: (n) => n.gasto, formato: reais, sentido: 'neutro', destaque: true },
    p === 'meta' && { rotulo: 'Alcance', valor: (n) => n.alcance, formato: inteiro, sentido: 'maior' },
    { rotulo: 'Impressões', valor: (n) => n.impressoes, formato: inteiro, sentido: 'maior' },
    p === 'meta' && { rotulo: 'Frequência', valor: (n) => (n.alcance ? div(n.impressoes, n.alcance) : null), formato: vezes, sentido: 'neutro' },
    { rotulo: p === 'meta' ? 'Cliques no link' : 'Cliques', valor: (n) => n.cliques, formato: inteiro, sentido: 'maior' },
    { rotulo: 'CTR (taxa de cliques)', valor: (n) => (n.impressoes ? (n.cliques / n.impressoes) * 100 : null), formato: pct, sentido: 'maior' },
    { rotulo: 'CPM médio', valor: (n) => (n.impressoes ? (n.gasto / n.impressoes) * 1000 : null), formato: reais, sentido: 'menor' },
    { rotulo: 'CPC médio', valor: (n) => div(n.gasto, n.cliques), formato: reais, sentido: 'menor' },
    { rotulo: p === 'meta' ? 'Contatos' : 'Conversões', valor: (n) => n.contatos, formato: inteiro, sentido: 'maior' },
    { rotulo: p === 'meta' ? 'Custo por contato' : 'Custo por conversão', valor: (n) => div(n.gastoContatos, n.contatos), formato: reais, sentido: 'menor' },
    p === 'meta' && { rotulo: 'Vendas', valor: (n) => n.vendas || null, formato: inteiro, sentido: 'maior' },
    { rotulo: 'ROAS', valor: (n) => (n.valor > 0 ? div(n.valor, n.gasto) : null), formato: retorno, sentido: 'maior' },
  ]
  return lista.filter(Boolean) as Metrica[]
}

function Quadros({ p, r }: { p: Plataforma; r: RelatorioPlataforma }) {
  return <QuadrosDeNumero itens={metricas(p).map((m) => ({ rotulo: m.rotulo, agora: m.valor(r.atual), antes: r.antes ? m.valor(r.antes) : null, formato: m.formato, sentido: m.sentido, destaque: m.destaque }))} />
}

function Funil({ p, r }: { p: Plataforma; r: RelatorioPlataforma }) {
  const n = r.atual, a = r.antes
  const etapas: Etapa[] = [
    ...(p === 'meta' && n.alcance !== null ? [{ nome: 'Alcance', valor: n.alcance, antes: a?.alcance ?? null }] : []),
    { nome: 'Impressões', valor: n.impressoes, antes: a?.impressoes ?? null, custo: n.impressoes ? `CPM ${reais((n.gasto / n.impressoes) * 1000)}` : undefined },
    { nome: p === 'meta' ? 'Cliques no link' : 'Cliques', valor: n.cliques, antes: a?.cliques ?? null, custo: n.cliques ? `CPC ${reais(n.gasto / n.cliques)}` : undefined },
    { nome: p === 'meta' ? 'Contatos' : 'Conversões', valor: n.contatos, antes: a?.contatos ?? null, custo: n.contatos ? `${reais(n.gastoContatos / n.contatos)} cada` : undefined },
    ...(n.vendas ? [{ nome: 'Vendas', valor: n.vendas, antes: a?.vendas ?? null, custo: `${reais(n.gasto / n.vendas)} cada` }] : []),
  ]
  etapas.forEach((e, i) => {
    const de = etapas[i - 1]
    if (!de) return
    // Alcance → impressões não é conversão: é quantas vezes cada pessoa viu.
    e.passagem = de.nome === 'Alcance' ? `${de.valor ? vezes(e.valor / de.valor) : '—'} vezes por pessoa` : `${de.valor ? pct((e.valor / de.valor) * 100) : '—'} de ${de.nome.toLowerCase()} para ${e.nome.toLowerCase()}`
  })
  return <FunilDeEtapas titulo={`Funil ${NOME[p]}`} etapas={etapas} />
}

function Titulo({ p, extra }: { p: Plataforma; extra: string }) {
  return (
    <header className="flex flex-wrap items-center gap-3 rounded-3xl bg-tint px-5 py-4 text-tint-ink">
      <Logo rede={p === 'meta' ? 'facebook' : 'google-ads'} tamanho={40} />
      {p === 'meta' && <span className="-ml-5"><Logo rede="instagram" tamanho={40} /></span>}
      <span className="flex min-w-0 flex-col"><h2 className="text-lg font-bold">{NOME[p]}</h2><span className="text-xs">{extra}</span></span>
    </header>
  )
}

export function AvisoPlataforma({ p, texto }: { p: Plataforma; texto: string }) {
  return (
    <section data-plataforma={p} className="flex flex-col gap-3">
      <Titulo p={p} extra={texto} />
    </section>
  )
}

export async function RelatorioDaPlataforma({ plataforma: p, contaId, periodo, ativas }: { plataforma: Plataforma; contaId: string; periodo: PeriodoAnuncios; ativas: number | null }) {
  const r = await (p === 'meta' ? relatorioMeta : relatorioGoogle)(contaId, periodo)
  if ('erro' in r) return <AvisoPlataforma p={p} texto={r.erro} />
  const curto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
  const rotulos = r.dias.map((d) => curto(d.dia))
  const contatos = p === 'meta' ? 'Contatos' : 'Conversões'
  return (
    <section data-plataforma={p} aria-label={`Relatório ${NOME[p]}`} className="flex flex-col gap-3">
      <Titulo p={p} extra={`${curto(periodo.de || r.dias[0].dia)} a ${curto(r.dias[r.dias.length - 1].dia)}, comparado com os ${r.dias.length} dias anteriores${ativas === null ? '' : ` · ${ativas} campanha${ativas === 1 ? ' ativa' : 's ativas'}`}`} />
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(20rem,2fr)_3fr]">
        <Funil p={p} r={r} />
        <Quadros p={p} r={r} />
      </div>
      <Grade>
        <div className={cn('p-5', CAIXA)}><h3 className="mb-2 text-base font-semibold">Investimento por dia</h3><Grafico titulo="Investimento por dia" unidade="reais" rotulos={rotulos} series={[{ name: 'Este período', values: r.dias.map((d) => d.gasto) }, { name: 'Período anterior', values: r.dias.map((d) => d.gastoAntes) }]} /></div>
        <div className={cn('p-5', CAIXA)}><h3 className="mb-2 text-base font-semibold">{contatos} por dia</h3><Grafico titulo={`${contatos} por dia`} tipo="bar" rotulos={rotulos} series={[{ name: contatos, values: r.dias.map((d) => d.contatos) }]} /></div>
        <div className={cn('p-5', CAIXA)}><h3 className="mb-2 text-base font-semibold">{p === 'meta' ? 'Impressões por idade e gênero' : 'Impressões por idade'}</h3>
          {r.idade ? <Grafico titulo="Impressões por idade" tipo="bar" todos rotulos={r.idade.rotulos} series={r.idade.series} /> : <p className="py-6 text-center text-muted">A plataforma não informou idade neste período.</p>}
        </div>
        {r.pizzas.map((z) => <Pizza key={z.titulo} {...z} />)}
      </Grade>
    </section>
  )
}
