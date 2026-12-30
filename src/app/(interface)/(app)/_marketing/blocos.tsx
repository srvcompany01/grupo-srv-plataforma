// Blocos do desenho novo (cartões, números, funil, análise) para as páginas de marketing.
import type { ComponentType, ReactNode } from 'react'
import { Grid } from '@/components/blocks'
import { Card } from '@/components/ui/states'
import { cn } from '@/lib/cn'
import type { Analise, Item, ResumoInstagram, Tom } from '@/dominio/insights'
import { Grafico, type Unidade } from './interativos'

export function Bloco({ titulo, descricao, acoes, children }: { icone?: ComponentType<{ className?: string }>; titulo: string; descricao?: ReactNode; acoes?: ReactNode; children: ReactNode }) {
  return (
    <Card title={titulo} action={acoes}>
      {descricao && <p className="mb-2 text-xs text-muted">{descricao}</p>}
      {children}
    </Card>
  )
}

export const Aviso = ({ children }: { children: ReactNode }) => <p className="rounded-xl border border-dashed border-line-strong bg-surface px-4 py-8 text-center text-muted">{children}</p>
export const Alerta = ({ children, erro }: { children: ReactNode; erro?: boolean }) => <div className={cn('rounded-lg px-3 py-2', erro ? 'bg-bad-bg text-bad' : 'bg-warn-bg text-warn')}>{children}</div>

export type Numero = { rotulo: string; valor: string; extra?: string; tom?: Tom; rotuloTom?: string; icone?: unknown; cor?: string }
export function Numeros({ itens }: { itens: Numero[] }) {
  return (
    <Grid min="11rem">
      {itens.map((n) => (
        <div key={n.rotulo} className="rounded-xl border border-line bg-surface p-3">
          <div className="text-xs text-muted">{n.rotulo}</div>
          <div className="text-2xl font-semibold tabular-nums">{n.valor}</div>
          {n.rotuloTom && n.tom && n.tom !== 'neutro' ? <div className={cn('text-xs font-medium', n.tom === 'bom' ? 'text-ok' : n.tom === 'ruim' ? 'text-bad' : 'text-warn')}>{n.rotuloTom}</div> : null}
          {n.extra && <div className="text-xs text-muted">{n.extra}</div>}
        </div>
      ))}
    </Grid>
  )
}

export function GraficoDiario({ titulo, dias, series, formato, tipo = 'linha', rotulo = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}` }: { titulo: string; dias: string[]; series: { nome: string; valores: number[] }[]; formato: (n: number) => string; tipo?: 'linha' | 'barras'; rotulo?: (d: string) => string }) {
  const unidade: Unidade = formato(1).includes('R$') ? 'reais' : 'numero'
  return (
    <div className="min-w-0">
      <h4 className="mb-1 text-xs font-semibold">{titulo}</h4>
      <Grafico titulo={titulo} rotulos={dias.map(rotulo)} series={series.map((s) => ({ name: s.nome, values: s.valores }))} tipo={tipo === 'barras' ? 'bar' : 'line'} unidade={unidade} />
    </div>
  )
}

export type Etapa = { rotulo: string; valor: number; extra?: string }
const num = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
const taxa = (de: number, para: number) => (de <= 0 ? '—' : `${((para / de) * 100).toLocaleString('pt-BR', { maximumFractionDigits: (para / de) < 0.01 ? 2 : 1 })}%`)

export function FunilConversao({ etapas, principal }: { etapas: Etapa[]; principal?: string }) {
  const v = etapas.filter((e) => Number.isFinite(e.valor))
  if (v.length < 2) return null
  const primeira = v[0], ultima = v[v.length - 1]
  return (
    <div>
      {v.map((e, i) => (
        <div key={e.rotulo} className="mx-auto mb-1 flex min-w-fit items-center justify-between gap-3 rounded-lg bg-tint px-3 py-1.5 text-tint-ink" style={{ width: `${100 - i * (42 / v.length)}%` }} title={e.extra}>
          <span>{e.rotulo}{i > 0 && <span className="ml-2 text-xs opacity-75">{taxa(v[i - 1].valor, e.valor)} da etapa anterior</span>}</span>
          <strong className="tabular-nums">{num(e.valor)}</strong>
        </div>
      ))}
      <p className="mt-1 text-center text-xs text-muted">Conversão principal: <strong>{taxa(primeira.valor, ultima.valor)}</strong> de {primeira.rotulo.toLowerCase()} até {(principal ?? ultima.rotulo).toLowerCase()}</p>
    </div>
  )
}

export function FunilOrganico({ ig, cliquesLinkBio }: { ig: ResumoInstagram; cliquesLinkBio: number | null }) {
  return (
    <FunilConversao principal={cliquesLinkBio !== null ? 'clique no link da bio' : 'toque no link do perfil'} etapas={[
      { rotulo: 'Visualizações', valor: ig.visualizacoes, extra: 'vezes que o conteúdo apareceu' },
      { rotulo: 'Alcance', valor: ig.alcance, extra: 'contas que viram' },
      { rotulo: 'Contas engajadas', valor: ig.contasEngajadas, extra: 'curtiram, comentaram, salvaram ou compartilharam' },
      { rotulo: 'Toques no link do perfil', valor: ig.cliquesPerfil, extra: 'links do perfil (Instagram)' },
      ...(cliquesLinkBio !== null ? [{ rotulo: 'Cliques no link da bio', valor: cliquesLinkBio, extra: 'medidos pelo Biolytics' }] : []),
    ]} />
  )
}

const TOM: Record<Tom, string> = { bom: 'bg-ok-bg text-ok', atencao: 'bg-warn-bg text-warn', ruim: 'bg-bad-bg text-bad', neutro: 'bg-subtle text-muted' }
const Itens = ({ itens }: { itens: Item[] }) => <ul className="flex flex-col gap-1.5">{itens.map((i) => <li key={i.texto} className={cn('rounded-lg px-2 py-1', TOM[i.tom])}>{i.texto}</li>)}</ul>

export function BlocoAnalise({ analise }: { analise: Analise }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div><h4 className="mb-1.5 text-xs font-semibold">Insights</h4><Itens itens={analise.destaques} /></div>
      <div><h4 className="mb-1.5 text-xs font-semibold">Recomendações</h4><Itens itens={analise.recomendacoes} /></div>
    </div>
  )
}
