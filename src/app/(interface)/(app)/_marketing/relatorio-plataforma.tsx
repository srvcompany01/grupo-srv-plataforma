// Relatório de uma plataforma de anúncios: funil, números com comparação, gráficos e pizzas, na cor dela.
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { cn } from '@/lib/cn'
import { relatorioGoogle, relatorioMeta, type Fatia, type NumerosDoPeriodo, type RelatorioPlataforma } from '@/servicos/relatorio-anuncios'
import { Grafico } from './interativos'
import { Logo } from './pecas'
import './cores-plataforma.css'

export type Plataforma = 'meta' | 'google'
const NOME = { meta: 'Meta Ads', google: 'Google Ads' }

const inteiro = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
const vezes = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
const retorno = (n: number) => `${vezes(n)}x`
const div = (a: number, b: number) => (b > 0 ? a / b : null)

/** 'neutro' = subir não é bom nem ruim (investimento). 'menor' = cair é melhora (custos). */
type Sentido = 'maior' | 'menor' | 'neutro'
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

function Variacao({ agora, antes, sentido, claro }: { agora: number | null; antes: number | null; sentido: Sentido; claro?: boolean }) {
  if (agora === null || !antes) return null
  const d = ((agora - antes) / antes) * 100
  const Seta = d < 0 ? ArrowDown : ArrowUp
  const igual = Math.abs(d) < 0.05
  const bom = sentido === 'menor' ? d < 0 : d > 0
  return (
    <span className={cn('inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold',
      claro ? 'bg-white/90 text-neutral-800' : sentido === 'neutro' || igual ? 'bg-subtle text-muted' : bom ? 'bg-ok-bg text-ok' : 'bg-bad-bg text-bad')}>
      {!igual && <Seta size={11} strokeWidth={3} aria-label={d < 0 ? 'queda' : 'alta'} />}{igual ? '0%' : `${d > 0 ? '+' : ''}${d.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}
    </span>
  )
}

const CAIXA = 'rounded-3xl bg-surface shadow-[0_10px_30px_rgb(20_20_35/0.07)]'

function Quadros({ p, r }: { p: Plataforma; r: RelatorioPlataforma }) {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(11rem, 45%), 1fr))' }}>
      {metricas(p).map((m) => {
        const agora = m.valor(r.atual), antes = r.antes ? m.valor(r.antes) : null
        return (
          <div key={m.rotulo} className={cn('flex min-w-0 flex-col items-center justify-center gap-1 px-3 py-4 text-center', CAIXA, m.destaque && '!bg-action text-white')}>
            <span className={cn('text-xs font-medium', !m.destaque && 'text-muted')}>{m.rotulo}</span>
            <strong className="max-w-full truncate text-2xl font-bold tabular-nums tracking-tight">{agora === null ? '—' : m.formato(agora)}</strong>
            <Variacao agora={agora} antes={antes} sentido={m.sentido} claro={m.destaque} />
            <span className={cn('text-xs', !m.destaque && 'text-faint')}>{antes !== null ? `${m.formato(antes)} no período anterior` : agora === null ? 'a plataforma não informou' : 'sem período anterior'}</span>
          </div>
        )
      })}
    </div>
  )
}

/** Trapézio com os quatro cantos arredondados (topo e base em larguras diferentes). */
function trapezio(largura: number, altura: number, topo: number, base: number, raio = 18) {
  const v: [number, number][] = [[topo, 0], [largura - topo, 0], [largura - base, altura], [base, altura]]
  const rumo = (de: [number, number], para: [number, number]) => {
    const dx = para[0] - de[0], dy = para[1] - de[1], d = Math.hypot(dx, dy) || 1
    return `${(de[0] + (dx / d) * raio).toFixed(1)} ${(de[1] + (dy / d) * raio).toFixed(1)}`
  }
  return v.map((c, i) => `${i ? 'L' : 'M'}${rumo(c, v[(i + 3) % 4])}Q${c[0]} ${c[1]} ${rumo(c, v[(i + 1) % 4])}`).join('') + 'Z'
}

function Funil({ p, r }: { p: Plataforma; r: RelatorioPlataforma }) {
  const n = r.atual, a = r.antes
  const etapas: { nome: string; valor: number; antes: number | null; custo?: string }[] = [
    ...(p === 'meta' && n.alcance !== null ? [{ nome: 'Alcance', valor: n.alcance, antes: a?.alcance ?? null }] : []),
    { nome: 'Impressões', valor: n.impressoes, antes: a?.impressoes ?? null, custo: n.impressoes ? `CPM ${reais((n.gasto / n.impressoes) * 1000)}` : undefined },
    { nome: p === 'meta' ? 'Cliques no link' : 'Cliques', valor: n.cliques, antes: a?.cliques ?? null, custo: n.cliques ? `CPC ${reais(n.gasto / n.cliques)}` : undefined },
    { nome: p === 'meta' ? 'Contatos' : 'Conversões', valor: n.contatos, antes: a?.contatos ?? null, custo: n.contatos ? `${reais(n.gastoContatos / n.contatos)} cada` : undefined },
    ...(n.vendas ? [{ nome: 'Vendas', valor: n.vendas, antes: a?.vendas ?? null, custo: `${reais(n.gasto / n.vendas)} cada` }] : []),
  ]
  // O desenho é feito numa largura de 360 e estica com o cartão; a altura é fixa para os cantos não deformarem.
  const L = 360, A = 92, recuo = (L * 0.18) / etapas.length
  return (
    <div className={cn('flex flex-col p-5', CAIXA)}>
      <h3 className="mb-3 text-center text-base font-semibold">Funil {NOME[p]}</h3>
      <div className="flex flex-col gap-1.5">
        {etapas.map((e, i) => {
          const de = i ? etapas[i - 1] : null
          // Alcance → impressões não é conversão: é quantas vezes cada pessoa viu.
          const passagem = !de ? null : de.nome === 'Alcance' ? `${de.valor ? vezes(e.valor / de.valor) : '—'} vezes por pessoa` : `${de.valor ? pct((e.valor / de.valor) * 100) : '—'} de ${de.nome.toLowerCase()} para ${e.nome.toLowerCase()}`
          return (
            <div key={e.nome} className="relative flex h-[5.75rem] flex-col items-center justify-center px-2 text-center">
              <svg aria-hidden viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
                <path d={trapezio(L, A, i * recuo, (i + 1) * recuo)} style={{ fill: `var(--f${Math.min(4, i + 1)})` }} />
              </svg>
              {passagem && <span className="absolute left-1/2 top-[-3px] z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-surface px-3 py-0.5 text-xs font-semibold text-tint-ink shadow-[0_2px_8px_rgb(20_20_35/0.14)]">{passagem}</span>}
              <span className="relative text-xs font-medium">{e.nome}</span>
              <span className="relative flex flex-wrap items-center justify-center gap-1.5"><strong className="text-lg font-bold tabular-nums">{inteiro(e.valor)}</strong><Variacao agora={e.valor} antes={e.antes} sentido="maior" /></span>
              {e.custo && <span className="relative text-xs text-muted">{e.custo}</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Pizza({ titulo, fatias }: { titulo: string; fatias: Fatia[] }) {
  const total = fatias.reduce((s, f) => s + f.valor, 0)
  const maiores = fatias.length > 4 ? [...fatias.slice(0, 3), { nome: 'Outros', valor: fatias.slice(3).reduce((s, f) => s + f.valor, 0) }] : fatias
  const ate = maiores.map((_, i) => maiores.slice(0, i + 1).reduce((s, f) => s + f.valor, 0))
  const cores = maiores.map((_, i) => `var(--p${i + 1}) ${((ate[i] - maiores[i].valor) / total) * 100}% ${(ate[i] / total) * 100}%`)
  return (
    <div className={cn('flex flex-col gap-3 p-5', CAIXA)}>
      <h3 className="text-base font-semibold">{titulo}</h3>
      {!total ? <p className="py-6 text-center text-muted">A plataforma não informou esse dado neste período.</p> : (
        <div className="flex flex-wrap items-center justify-center gap-5">
          <div role="img" aria-label={maiores.map((f) => `${f.nome}: ${pct((f.valor / total) * 100)}`).join(', ')} className="size-40 shrink-0 rounded-full" style={{ background: `conic-gradient(${cores.join(', ')})` }} />
          <ul className="flex min-w-48 flex-1 flex-col gap-2">
            {maiores.map((f, i) => <li key={f.nome} className="flex items-center gap-2"><span aria-hidden className="size-3 shrink-0 rounded-sm" style={{ background: `var(--p${i + 1})` }} /><span className="min-w-0 flex-1 truncate">{f.nome}</span><span className="text-xs text-muted">{inteiro(f.valor)}</span><strong className="w-14 text-right tabular-nums">{pct(Math.round((f.valor / total) * 1000) / 10)}</strong></li>)}
          </ul>
        </div>
      )}
    </div>
  )
}

function Grade({ children }: { children: React.ReactNode }) {
  // Duas colunas; sobrando um quadro, ele ocupa a linha inteira.
  return <div className="grid gap-3 lg:grid-cols-2 lg:[&>*:last-child:nth-child(odd)]:col-span-2">{children}</div>
}

function Titulo({ p, extra }: { p: Plataforma; extra: string }) {
  return (
    <header className="flex flex-wrap items-center gap-3 rounded-3xl bg-tint px-5 py-4 text-tint-ink">
      <Logo rede={p === 'meta' ? 'facebook' : 'google'} tamanho={40} />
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
