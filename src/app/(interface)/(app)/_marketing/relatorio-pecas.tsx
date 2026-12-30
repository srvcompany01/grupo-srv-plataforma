// Peças dos relatórios (Anúncios e Insights): variação, quadrinhos, funil, pizza e grade dos gráficos.
import { ArrowDown, ArrowUp } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Fatia } from '@/servicos/relatorio-anuncios'
import './cores-plataforma.css'

export const inteiro = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
export const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
export const vezes = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
export const retorno = (n: number) => `${vezes(n)}x`
export const div = (a: number, b: number) => (b > 0 ? a / b : null)

/** 'neutro' = subir não é bom nem ruim (investimento). 'menor' = cair é melhora (custos). */
export type Sentido = 'maior' | 'menor' | 'neutro'

export function Variacao({ agora, antes, sentido, claro }: { agora: number | null; antes: number | null; sentido: Sentido; claro?: boolean }) {
  if (agora === null || !antes) return null
  const d = ((agora - antes) / Math.abs(antes)) * 100 // saldo anterior negativo não inverte o sinal
  const Seta = d < 0 ? ArrowDown : ArrowUp
  const igual = Math.abs(d) < 0.05
  const bom = sentido === 'menor' ? d < 0 : d > 0
  return (
    <span data-tom={sentido === 'neutro' || igual ? 'neutro' : bom ? 'bom' : 'ruim'} className={cn('inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold',
      claro ? 'bg-white/90 text-neutral-800' : sentido === 'neutro' || igual ? 'bg-subtle text-muted' : bom ? 'bg-ok-bg text-ok' : 'bg-bad-bg text-bad')}>
      {!igual && <Seta size={11} strokeWidth={3} aria-label={d < 0 ? 'queda' : 'alta'} />}{igual ? '0%' : `${d > 0 ? '+' : ''}${d.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}
    </span>
  )
}

export const CAIXA = 'rounded-3xl bg-surface shadow-[0_10px_30px_rgb(20_20_35/0.07)]'

export type Quadro = { rotulo: string; agora: number | null; antes: number | null; formato: (n: number) => string; sentido: Sentido; destaque?: boolean; /** Texto depois do valor anterior (padrão: no período anterior). */ rotuloAntes?: string; /** Linha extra, abaixo da comparação. */ nota?: string }

export function QuadrosDeNumero({ itens }: { itens: Quadro[] }) {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(11rem, 45%), 1fr))' }}>
      {itens.map((m) => (
        <div key={m.rotulo} className={cn('flex min-w-0 flex-col items-center justify-center gap-1 px-3 py-4 text-center', CAIXA, m.destaque && 'painel-destaque text-white')}>
          <span className={cn('text-xs font-medium', !m.destaque && 'text-muted')}>{m.rotulo}</span>
          <strong className="max-w-full truncate text-2xl font-bold tabular-nums tracking-tight">{m.agora === null ? '—' : m.formato(m.agora)}</strong>
          <Variacao agora={m.agora} antes={m.antes} sentido={m.sentido} claro={m.destaque} />
          <span className={cn('text-xs', !m.destaque && 'text-faint')}>{m.antes !== null ? `${m.formato(m.antes)} ${m.rotuloAntes ?? 'no período anterior'}` : m.nota ? m.nota : m.agora === null ? 'a plataforma não informou' : 'sem período anterior'}</span>
          {m.nota && m.antes !== null && <span className={cn('text-xs', !m.destaque && 'text-faint')}>{m.nota}</span>}
        </div>
      ))}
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

export type Etapa = { nome: string; valor: number; antes: number | null; custo?: string; /** Taxa que leva da etapa anterior até esta. */ passagem?: string }

export function FunilDeEtapas({ titulo, etapas, rodape }: { titulo: string; etapas: Etapa[]; rodape?: string }) {
  // O desenho é feito numa largura de 360 e estica com o cartão; a altura é fixa para os cantos não deformarem.
  const L = 360, A = 92, recuo = (L * 0.18) / etapas.length
  return (
    <div className={cn('flex flex-col p-5', CAIXA)}>
      <h3 className="mb-3 text-center text-base font-semibold">{titulo}</h3>
      <div className="flex flex-col gap-1.5">
        {etapas.map((e, i) => (
          <div key={e.nome} className="funil-etapa relative flex h-[5.75rem] flex-col items-center justify-center px-2 text-center">
            <svg aria-hidden viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
              <path d={trapezio(L, A, i * recuo, (i + 1) * recuo)} style={{ fill: `var(--f${Math.min(5, i + 1)}, var(--f4))` }} />
            </svg>
            {i > 0 && e.passagem && <span className="absolute left-1/2 top-[-3px] z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-surface px-3 py-0.5 text-xs font-semibold text-tint-ink shadow-[0_2px_8px_rgb(20_20_35/0.14)]">{e.passagem}</span>}
            <span className="relative text-xs font-medium">{e.nome}</span>
            <span className="relative flex flex-wrap items-center justify-center gap-1.5"><strong className="text-lg font-bold tabular-nums">{inteiro(e.valor)}</strong><Variacao agora={e.valor} antes={e.antes} sentido="maior" /></span>
            {e.custo && <span className="funil-custo relative text-xs text-muted">{e.custo}</span>}
          </div>
        ))}
      </div>
      {rodape && <p className="mt-3 text-center text-xs text-muted">{rodape}</p>}
    </div>
  )
}

export function Pizza({ titulo, fatias, rodape }: { titulo: string; fatias: Fatia[]; rodape?: React.ReactNode }) {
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
      {rodape && <p className="text-center text-xs text-muted">{rodape}</p>}
    </div>
  )
}

export function Grade({ children }: { children: React.ReactNode }) {
  // Duas colunas; sobrando um quadro, ele ocupa a linha inteira.
  return <div className="grid gap-3 lg:grid-cols-2 lg:[&>*:last-child:nth-child(odd)]:col-span-2">{children}</div>
}

