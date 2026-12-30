'use client'

// Peças do desenho novo que precisam de interação. Recebem só dados serializáveis das páginas do servidor.
import { CalendarDays, RefreshCw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type ReactNode } from 'react'
import { Table } from '@/components/blocks'
import { Chart, HBars, type Serie } from '@/components/blocks/chart'
import { Button, IconButton } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, Input, Select } from '@/components/ui/field'
import { Segmented, Tabs, type TabItem } from '@/components/ui/tabs'
import { consultaPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'

export type Unidade = 'numero' | 'reais' | 'pct'
const formatos: Record<Unidade, (n: number) => string> = {
  numero: (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }),
  reais: (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: n >= 1000 ? 0 : 2 }),
  pct: (n) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`,
}

export function Grafico({ titulo, rotulos, series, tipo = 'line', unidade = 'numero', altura, todos }: { titulo: string; rotulos: string[]; series: Serie[]; tipo?: 'line' | 'bar'; unidade?: Unidade; altura?: number; todos?: boolean }) {
  if (!rotulos.length) return <p className="py-6 text-center text-muted">Sem dados por dia no período.</p>
  return <Chart title={titulo} labels={rotulos} series={series} type={rotulos.length < 2 ? 'bar' : tipo} format={formatos[unidade]} height={altura} todos={todos} />
}

export function Barras({ linhas, unidade = 'numero' }: { linhas: { label: string; value: number }[]; unidade?: Unidade }) {
  return <HBars rows={linhas} format={formatos[unidade]} />
}

export type LinhaTabela = { id: string; celulas: ReactNode[]; ordem?: (string | number)[] }
/** A tabela do desenho: a primeira coluna à esquerda; as demais à direita quando `numeros`. */
export function Tabela({ rotulo, cabecalho, linhas, numeros = true, vazio }: { rotulo: string; cabecalho: string[]; linhas: LinhaTabela[]; numeros?: boolean; vazio?: string }) {
  return (
    <Table label={rotulo} rows={linhas} empty={vazio} columns={cabecalho.map((nome, i) => ({
      id: `c${i}`, name: nome, label: nome || rotulo, align: numeros && i > 0 ? ('right' as const) : undefined,
      render: (l: LinhaTabela) => l.celulas[i],
      sort: linhas.some((l) => l.ordem?.[i] !== undefined) ? (l: LinhaTabela) => l.ordem?.[i] ?? '' : undefined,
    }))} />
  )
}

/** Abas cujo endereço guarda a seção escolhida. */
export function Abas({ rotulo, itens, atual }: { rotulo: string; itens: (TabItem & { href: string })[]; atual: string }) {
  const router = useRouter()
  return <Tabs label={rotulo} value={atual} items={itens} onChange={(id) => { const i = itens.find((x) => x.id === id); if (i) router.push(i.href, { scroll: false }) }} />
}

export function Segmentos({ rotulo, itens, atual }: { rotulo: string; itens: (TabItem & { href: string })[]; atual: string }) {
  const router = useRouter()
  return <Segmented label={rotulo} value={atual} items={itens} onChange={(id) => { const i = itens.find((x) => x.id === id); if (i) router.push(i.href, { scroll: false }) }} />
}

const PERIODOS = [['hoje', 'Hoje'], ['ontem', 'Ontem'], ['semana', 'Esta semana'], ['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['personalizado', 'Período personalizado']]

export function Periodo({ base, periodo, hoje }: { base: string; periodo: PeriodoAnuncios; hoje: string }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [de, setDe] = useState(periodo.de)
  const [ate, setAte] = useState(periodo.ate)
  const [carregando, iniciar] = useTransition()
  const url = (p: PeriodoAnuncios) => (consultaPeriodo(p) ? `${base}${base.includes('?') ? '&' : '?'}${consultaPeriodo(p)}` : base)
  const ir = (p: PeriodoAnuncios) => iniciar(() => router.push(url(p), { scroll: false }))
  const escolher = (v: string) => {
    if (v === 'personalizado') return setAberto(true)
    if (v === 'hoje') return ir({ de: hoje, ate: hoje, atalho: 'hoje' })
    ir({ de: '', ate: '', atalho: (v === '7' || v === '30' ? Number(v) : v) as PeriodoAnuncios['atalho'] })
  }
  const data = (d: string) => d.split('-').reverse().join('/')
  return (
    <span className="flex flex-wrap items-center gap-2" aria-busy={carregando}>
      <CalendarDays size={15} aria-hidden className="text-muted" />
      <Select aria-label="Período" value={periodo.atalho ? String(periodo.atalho) : 'personalizado'} onChange={(e) => escolher(e.target.value)} className="!w-48">
        {PERIODOS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
      </Select>
      {!periodo.atalho && <Button size="sm" variant="ghost" onClick={() => setAberto(true)}>{data(periodo.de)} a {data(periodo.ate)}</Button>}
      {periodo.atalho === 'hoje' && <IconButton icon={RefreshCw} label="Atualizar dados de hoje" onClick={() => iniciar(() => router.refresh())} />}
      <Dialog open={aberto} onClose={() => setAberto(false)} title="Período personalizado" footer={<><Button onClick={() => setAberto(false)}>Cancelar</Button><Button variant="primary" disabled={!de || !ate || de > ate} onClick={() => { setAberto(false); ir({ de, ate, atalho: null }) }}>Aplicar</Button></>}>
        <div className="grid grid-cols-2 gap-2">
          <Field label="De">{(p) => <Input {...p} type="date" value={de} max={ate || hoje} onChange={(e) => setDe(e.target.value)} />}</Field>
          <Field label="Até">{(p) => <Input {...p} type="date" value={ate} min={de} max={hoje} onChange={(e) => setAte(e.target.value)} />}</Field>
        </div>
      </Dialog>
    </span>
  )
}
