'use client'
// Calendário de publicações: semana ou mês, com miniatura, horário e situação, filtro por conta e formato e o post ao lado.
import { ChevronLeft, ChevronRight, Video, X } from 'lucide-react'
import { useState } from 'react'
import { ClientDot, Badge } from '@/components/ui/badge'
import { Button, IconButton } from '@/components/ui/button'
import { Segmented } from '@/components/ui/tabs'
import { somarDias } from '@/dominio/agenda'
import { cn } from '@/lib/cn'
import { Logo, type Rede } from '../_marketing/pecas'
import type { PostDaFila } from './Fila'

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const PONTO = { ok: 'bg-ok', bad: 'bg-bad', warn: 'bg-warn', neutral: 'bg-link' }
const rede = (nome: string): Rede => (nome === 'Facebook' ? 'facebook' : nome.startsWith('Google') ? 'gmn' : 'instagram')
const contas = (p: PostDaFila) => (p.redes.length ? p.redes : ['Instagram'])
const semana = (dia: string) => new Date(`${dia}T00:00:00Z`).getUTCDay()
const curto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const hora = (p: PostDaFila) => p.quando.slice(-5)

function Miniatura({ p, className }: { p: PostDaFila; className: string }) {
  return (
    <span className={cn('flex shrink-0 items-center justify-center overflow-hidden bg-subtle text-muted', className)}>
      {p.capa ? (p.capa.tipo === 'video'
        ? <video src={p.capa.url} muted preload="metadata" className="size-full object-cover" />
        // eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2
        : <img src={p.capa.url} alt="" loading="lazy" className="size-full object-cover" />) : <Video size={14} aria-hidden />}
    </span>
  )
}

const Contas = ({ p, tamanho }: { p: PostDaFila; tamanho: number }) => <span className="flex shrink-0 -space-x-1">{contas(p).map((n) => <Logo key={n} rede={rede(n)} tamanho={tamanho} />)}</span>

export function CalendarioPublicacoes({ posts, hoje, abrirTarefa, reagendar, analisar }: { posts: PostDaFila[]; hoje: string; abrirTarefa: (id: string) => void; reagendar: (id: string) => void; analisar: (id: string) => void }) {
  const [modo, setModo] = useState<'semana' | 'mes'>('semana')
  const [cursor, setCursor] = useState(hoje)
  const [conta, setConta] = useState('')
  const [formato, setFormato] = useState('')
  const [escolhido, setEscolhido] = useState<string | null>(null)

  const comData = posts.filter((p) => p.dia)
  const opcoesConta = [...new Set(comData.flatMap(contas))].sort()
  const opcoesFormato = [...new Set(comData.map((p) => p.formato))].sort()
  const visiveis = comData.filter((p) => (!conta || contas(p).includes(conta)) && (!formato || p.formato === formato)).sort((a, b) => hora(a).localeCompare(hora(b)))
  const doDia = (dia: string) => visiveis.filter((p) => p.dia === dia)

  const primeiro = `${cursor.slice(0, 8)}01`
  const inicio = modo === 'mes' ? somarDias(primeiro, -semana(primeiro)) : somarDias(cursor, -semana(cursor))
  const dias = Array.from({ length: modo === 'mes' ? 42 : 7 }, (_, i) => somarDias(inicio, i))
  const ano = Number(cursor.slice(0, 4)), mes = Number(cursor.slice(5, 7)) - 1
  const andar = (passo: number) => setCursor(modo === 'mes' ? new Date(Date.UTC(ano, mes + passo, 1)).toISOString().slice(0, 10) : somarDias(cursor, passo * 7))
  const post = posts.find((p) => p.id === escolhido)
  const clientes = [...new Map(visiveis.flatMap((p) => (p.cliente ? [[p.cliente.id, p.cliente] as const] : []))).values()]
  const seletor = 'h-9 rounded-full border border-line bg-surface px-3 text-xs font-medium'

  const numero = (dia: string) => (
    <span className={cn('inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs tabular-nums', dia === hoje ? 'bg-action font-semibold text-white' : 'text-muted')}>
      <span className="md:hidden">{DIAS[semana(dia)]} {curto(dia)}</span><span className="max-md:hidden">{Number(dia.slice(8))}</span>
    </span>
  )
  const cartao = (p: PostDaFila) => (
    <button key={p.id} type="button" onClick={() => setEscolhido(p.id)} aria-pressed={escolhido === p.id} className={cn('flex w-full min-w-0 flex-col gap-1.5 rounded-2xl bg-subtle p-1.5 text-left hover:bg-hover', escolhido === p.id && 'outline-2 outline-action')}>
      <span className="flex items-center gap-1.5"><Contas p={p} tamanho={18} /><span className="min-w-0 truncate text-xs font-semibold">{p.formato}</span></span>
      <Miniatura p={p} className="aspect-square w-full rounded-xl max-md:aspect-video" />
      <span className="truncate text-xs">{p.titulo}</span>
      <span className="flex items-center gap-1.5 text-xs font-semibold tabular-nums"><span aria-hidden className={cn('size-2 shrink-0 rounded-full', PONTO[p.tom])} />{hora(p)}</span>
      <span className="line-clamp-2 text-xs leading-tight text-muted">{p.situacao}</span>
    </button>
  )
  const linha = (p: PostDaFila) => (
    <button key={p.id} type="button" onClick={() => setEscolhido(p.id)} aria-pressed={escolhido === p.id} title={`${hora(p)} ${p.titulo} · ${p.situacao}`} className={cn('flex w-full min-w-0 items-center gap-1 rounded-lg bg-subtle p-0.5 text-left text-xs hover:bg-hover', escolhido === p.id && 'outline-2 outline-action')}>
      <Miniatura p={p} className="size-7 rounded-md" />
      <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', PONTO[p.tom])} />
      <span className="min-w-0 truncate tabular-nums">{hora(p)} <span className="md:hidden">{p.titulo}</span></span>
    </button>
  )

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented label="Período do calendário" value={modo} onChange={(v) => setModo(v as 'semana' | 'mes')} items={[{ id: 'semana', name: 'Semanal' }, { id: 'mes', name: 'Mensal' }]} />
        <IconButton icon={ChevronLeft} label="Anterior" onClick={() => andar(-1)} />
        <Button size="sm" onClick={() => setCursor(hoje)}>Hoje</Button>
        <IconButton icon={ChevronRight} label="Próximo" onClick={() => andar(1)} />
        <h3 className="mr-auto font-semibold">{modo === 'mes' ? `${MESES[mes]} de ${ano}` : `${curto(dias[0])} a ${curto(dias[6])}`}</h3>
        <select aria-label="Conta" value={conta} onChange={(e) => setConta(e.target.value)} className={seletor}><option value="">Todas as contas</option>{opcoesConta.map((c) => <option key={c}>{c}</option>)}</select>
        <select aria-label="Formato" value={formato} onChange={(e) => setFormato(e.target.value)} className={seletor}><option value="">Todos os formatos</option>{opcoesFormato.map((f) => <option key={f}>{f}</option>)}</select>
      </div>
      {clientes.length > 0 && <p className="flex flex-wrap gap-3 text-xs text-muted">{clientes.map((c) => <span key={c.id} className="flex items-center gap-1"><ClientDot id={c.id} />{c.nome}</span>)}</p>}

      <div className={cn('grid items-start gap-3', post && 'xl:grid-cols-[minmax(0,1fr)_20rem]')}>
        <div className="overflow-hidden rounded-3xl bg-surface shadow-[0_10px_30px_rgb(20_20_35/0.07)]">
          <div className="grid grid-cols-7 border-b border-line text-xs text-muted max-md:hidden">{DIAS.map((d) => <div key={d} className="px-2 py-2 text-center">{d}</div>)}</div>
          <div className="grid grid-cols-7 max-md:grid-cols-1">
            {dias.map((dia) => {
              const lista = doDia(dia)
              const fora = modo === 'mes' && dia.slice(5, 7) !== cursor.slice(5, 7)
              return (
                <div key={dia} className={cn('flex min-w-0 flex-col gap-1 border-b border-r border-line p-1 [&:nth-child(7n)]:border-r-0', modo === 'semana' ? 'min-h-56' : 'min-h-28', fora && 'bg-bg max-md:hidden', !lista.length && dia !== hoje && 'max-md:hidden')}>
                  <span>{numero(dia)}</span>
                  {modo === 'semana' ? lista.map(cartao) : lista.slice(0, 3).map(linha)}
                  {modo === 'mes' && lista.length > 3 && <button type="button" onClick={() => { setCursor(dia); setModo('semana') }} className="text-left text-xs font-medium text-link hover:underline">+{lista.length - 3} na semana</button>}
                </div>
              )
            })}
          </div>
          {!dias.some((d) => doDia(d).length) && <p className="py-6 text-center text-muted">Nenhum post {modo === 'mes' ? 'neste mês' : 'nesta semana'} com esse filtro.</p>}
        </div>

        {post && (
          <aside aria-label="Detalhes do post" className="flex flex-col gap-3 rounded-3xl bg-surface p-4 shadow-[0_10px_30px_rgb(20_20_35/0.12)] max-xl:fixed max-xl:inset-x-3 max-xl:bottom-3 max-xl:z-40 max-xl:max-h-[75vh] max-xl:overflow-y-auto">
            <header className="flex items-center gap-2"><h3 className="mr-auto text-base font-semibold text-link">Detalhes do post</h3><button type="button" aria-label="Fechar detalhes" onClick={() => setEscolhido(null)} className="rounded-full p-1 hover:bg-hover"><X size={16} aria-hidden /></button></header>
            <div className="flex items-center gap-2"><Contas p={post} tamanho={24} /><span className="min-w-0 flex-1 truncate font-semibold">{post.cliente?.nome ?? post.titulo}</span><span className="text-xs text-muted">{post.formato}</span></div>
            <Miniatura p={post} className="mx-auto aspect-square w-full max-w-72 rounded-2xl" />
            <p className="font-medium">{post.titulo}</p>
            <div className="flex flex-wrap items-center gap-2"><Badge tone={post.tom}>{post.situacao}</Badge><span className="text-xs text-muted">{post.quando}</span>{post.revisoes > 0 && <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-medium">{post.revisoes} {post.revisoes === 1 ? 'revisão' : 'revisões'}</span>}</div>
            {post.erro && <p className="rounded-lg bg-warn-bg px-2 py-1 text-xs text-warn">{post.erro}</p>}
            {post.pedidoDeAjuste && <p className="rounded-lg bg-warn-bg px-2 py-1 text-xs text-warn">{post.pedidoDeAjuste}</p>}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="sm" onClick={() => abrirTarefa(post.id)}>Abrir tarefa</Button>
              {post.agenda.status !== 'publicado' && <Button size="sm" onClick={() => reagendar(post.id)}>Reagendar</Button>}
              {post.temInsight && <Button size="sm" onClick={() => analisar(post.id)}>Análise do post</Button>}
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
