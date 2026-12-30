'use client'

import { BarChart3, CalendarClock, ExternalLink, Plus, Video } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { Calendar, Grid, Toolbar } from '@/components/blocks'
import { Badge, ClientDot, ClientTag } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Card, EmptyState } from '@/components/ui/states'
import { Segmented, Tabs } from '@/components/ui/tabs'
import { AcoesAgendamento } from '@/componentes/conteudo/AcoesAgendamento'
import { SeletorDaPagina } from '@/componentes/SeletorDaPagina'
import type { Alvo, ModoPublicacao, StatusPublicacao } from '@/dominio/publicacao'
import { Logo, type Rede } from '../_marketing/pecas'
import { Compositor, type DadosDoCompositor } from './Compositor'

export type PostDaFila = {
  id: string
  titulo: string
  formato: string
  redes: string[]
  cliente: { id: string; nome: string; cor: string } | null
  situacao: string
  tom: 'ok' | 'bad' | 'warn' | 'neutral'
  quando: string
  dia: string | null
  erro: string | null
  atrasado: boolean
  igLink: string | null
  fbLink: string | null
  temInsight: boolean
  /** Métricas e nota (montadas no servidor). */
  resumo: ReactNode
  capa: { tipo: string; url: string } | null
  agenda: { em: string | null; alvos: Alvo[]; modo: ModoPublicacao; status: StatusPublicacao }
}

const SITUACOES = [['agendados', 'Agendados', '#1d6fe0'], ['aguardando', 'Aguardando o cliente', '#e08a00'], ['atencao', 'Pedindo atenção', '#d64545'], ['publicados', 'Publicados', '#16a34a']] as const
const COLUNAS = [SITUACOES[2], SITUACOES[1], SITUACOES[0], SITUACOES[3]]
const VISOES = [{ id: 'cartoes', name: 'Cartões' }, { id: 'lista', name: 'Lista' }, { id: 'kanban', name: 'Kanban' }, { id: 'calendario', name: 'Calendário' }]
type Grupo = (typeof SITUACOES)[number][0]

export function Fila({ posts, grupos, hoje, compositor, insight }: { posts: PostDaFila[]; grupos: Record<Grupo, string[]>; hoje: string; compositor: DadosDoCompositor | null; insight: { id: string; conteudo: ReactNode } | null }) {
  const router = useRouter()
  const busca = useSearchParams()
  const [visao, setVisao] = useState(() => VISOES.find((v) => v.id === busca.get('visao'))?.id ?? 'cartoes')
  const [aba, setAba] = useState<string>(() => SITUACOES.find(([id]) => id === busca.get('aba'))?.[0] ?? 'agendados')
  const [previa, setPrevia] = useState<string | null>(null)
  const [reagendar, setReagendar] = useState<string | null>(null)
  const [pedido, setPedido] = useState<string | null>(null)
  const [compondo, setCompondo] = useState(false)

  const endereco = (chave: string, valor: string | null) => {
    const q = new URLSearchParams(busca)
    if (valor) q.set(chave, valor)
    else q.delete(chave)
    return q.size ? `/agendamentos?${q}` : '/agendamentos'
  }
  const guardar = (chave: string, valor: string) => window.history.replaceState(null, '', endereco(chave, valor))
  const porId = new Map(posts.map((p) => [p.id, p]))
  const doGrupo = (g: Grupo) => grupos[g].flatMap((id) => porId.get(id) ?? [])
  const insightAberto = pedido ?? insight?.id ?? null
  const abrirInsight = (id: string) => { setPedido(id); router.push(endereco('post', id), { scroll: false }) }
  const fecharInsight = () => { setPedido(null); router.push(endereco('post', null), { scroll: false }) }
  const abrirTarefa = (id: string) => router.push(`/tarefas/${id}`)
  const ver = (p: PostDaFila) => (p.temInsight ? abrirInsight(p.id) : setPrevia(p.id))

  const situacao = (p: PostDaFila) => <Badge tone={p.tom}>{p.situacao}</Badge>
  const cliente = (p: PostDaFila) => p.cliente && <Link href={`/clientes/${p.cliente.id}`} title={p.cliente.nome}><ClientTag id={p.cliente.id} /></Link>
  const redes = (p: PostDaFila) => p.redes.join(' + ')
  const rede = (nome: string): Rede => (nome === 'Facebook' ? 'facebook' : nome.startsWith('Google') ? 'gmn' : 'instagram')
  const logo = (p: PostDaFila, tamanho = 26) => <span className="flex shrink-0 -space-x-1.5">{(p.redes.length ? p.redes : ['Instagram']).map((n) => <Logo key={n} rede={rede(n)} tamanho={tamanho} />)}</span>
  const avisos = (p: PostDaFila) => (
    <>
      {p.erro && <p className="rounded-lg bg-warn-bg px-2 py-1 text-xs text-warn">{p.erro}</p>}
      {p.atrasado && <p className="rounded-lg bg-warn-bg px-2 py-1 text-xs text-warn">Atrasado (sai na próxima rodada)</p>}
    </>
  )
  const links = (p: PostDaFila) => (p.igLink || p.fbLink) && (
    <p className="flex flex-wrap gap-2 text-xs">
      {p.igLink && <a href={p.igLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-link hover:underline">Instagram<ExternalLink size={11} aria-hidden /></a>}
      {p.fbLink && <a href={p.fbLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-link hover:underline">Facebook<ExternalLink size={11} aria-hidden /></a>}
    </p>
  )
  const resumo = (p: PostDaFila) => p.resumo && (
    <div className="flex flex-wrap items-center gap-2">
      {p.resumo}
      {p.temInsight && <button type="button" onClick={() => abrirInsight(p.id)} className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline"><BarChart3 size={11} aria-hidden />Insights</button>}
    </div>
  )
  const menu = (p: PostDaFila) => <AcoesAgendamento id={p.id} {...p.agenda} hoje={hoje} />
  const cartao = (p: PostDaFila, semArte = false) => (
    <article key={p.id} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
      {!semArte && (
        <button type="button" onClick={() => ver(p)} aria-label={`Ver ${p.titulo}`} className="flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-subtle text-muted">
          {p.capa ? (
            p.capa.tipo === 'video' ? <video src={p.capa.url} muted preload="metadata" className="h-full w-full object-cover" />
              // eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2
              : <img src={p.capa.url} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : <span className="flex items-center gap-1.5 text-xs"><Video size={16} aria-hidden />Sem mídia ainda</span>}
        </button>
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-2">{logo(p)}{situacao(p)}<span className="ml-auto text-xs text-muted">{p.quando}</span>{menu(p)}</div>
        <Link href={`/tarefas/${p.id}`} className="font-semibold hover:text-link">{p.titulo}</Link>
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted">{cliente(p)}<span>{p.formato}{p.redes.length ? ` · ${redes(p)}` : ''}</span></p>
        {avisos(p)}{resumo(p)}{links(p)}
        <div className="mt-auto flex gap-2 pt-1"><Button size="sm" onClick={() => abrirTarefa(p.id)}>Abrir tarefa</Button><Button size="sm" variant="ghost" onClick={() => ver(p)}>{p.temInsight ? 'Análise do post' : 'Ver prévia'}</Button></div>
      </div>
    </article>
  )

  const lista = doGrupo(aba as Grupo)
  const vazio = <Card><EmptyState title="Nenhum post aqui" text={posts.length ? 'Os posts mudam de grupo conforme a aprovação.' : 'Abra um post da lista de conteúdo e use o bloco "Publicação no Instagram e Facebook".'} /></Card>
  const comCliente = [...new Map(posts.flatMap((p) => (p.cliente ? [[p.cliente.id, p.cliente] as const] : []))).values()]
  const aberto = posts.find((p) => p.id === previa)
  const remarcado = posts.find((p) => p.id === reagendar)

  if (compondo && compositor) return <Compositor {...compositor} hoje={hoje} clienteInicial={busca.get('cliente')} voltar={() => setCompondo(false)} />

  return (
    <div data-estilo="novo" className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-full bg-tint text-tint-ink"><CalendarClock size={20} aria-hidden /></span>
        <h1 className="mr-auto text-2xl font-bold tracking-tight">Agendamentos</h1>
        {compositor && <Button variant="primary" icon={Plus} onClick={() => setCompondo(true)}>Novo post</Button>}
      </header>
      <div data-barra><Toolbar>
        <SeletorDaPagina />
        <Segmented label="Modo de ver" value={visao} onChange={(v) => { setVisao(v); guardar('visao', v) }} items={VISOES} />
      </Toolbar></div>
      <p className="text-xs text-muted">{grupos.agendados.length} para sair · {grupos.aguardando.length} com o cliente · {grupos.atencao.length} pedindo atenção</p>
      {(visao === 'cartoes' || visao === 'lista') && <Tabs label="Situação dos posts" value={aba} onChange={(v) => { setAba(v); guardar('aba', v) }} items={SITUACOES.map(([id, name]) => ({ id, name, count: grupos[id].length }))} />}
      {visao === 'calendario' ? (
        <>
          <p className="flex flex-wrap gap-3 text-xs text-muted">{comCliente.map((c) => <span key={c.id} className="flex items-center gap-1"><ClientDot id={c.id} />{c.nome}</span>)}</p>
          <Calendar items={posts.flatMap((p) => (p.dia ? [{ id: p.id, date: p.dia, title: `${p.quando.slice(-5)} ${p.titulo}`, detail: p.situacao, color: p.cliente?.cor, onClick: () => ver(p) }] : []))} />
        </>
      ) : visao === 'kanban' ? (
        <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-4">
          {COLUNAS.map(([id, nome, cor]) => (
            <section key={id} aria-label={nome} className="flex min-w-0 flex-col gap-2 rounded-xl bg-subtle p-2">
              <h2 className="flex items-center gap-2 px-1 font-semibold"><span aria-hidden className="size-2.5 rounded-full" style={{ background: cor }} />{nome}<span className="ml-auto text-xs text-faint">{grupos[id].length}</span></h2>
              {grupos[id].length ? doGrupo(id).map((p) => cartao(p, true)) : <p className="py-4 text-center text-xs text-muted">Nada aqui.</p>}
            </section>
          ))}
        </div>
      ) : lista.length === 0 ? vazio : visao === 'lista' ? (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {lista.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
              <span className="w-20 text-xs font-semibold tabular-nums">{p.quando}</span>{logo(p)}
              <div className="min-w-40 flex-1">
                <Link href={`/tarefas/${p.id}`} className="block max-w-full truncate font-medium hover:text-link">{p.titulo}</Link>
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted">{cliente(p)}<span>{p.formato}</span><span>{redes(p)}</span></p>
                {avisos(p)}{resumo(p)}
              </div>
              {situacao(p)}{links(p)}{menu(p)}
            </li>
          ))}
        </ul>
      ) : <Grid min="18rem">{lista.map((p) => cartao(p))}</Grid>}

      <Dialog open={!!aberto} onClose={() => setPrevia(null)} title="Prévia do post">
        {aberto && (
          <div className="flex flex-col gap-3">
            <figure className="mx-auto w-full max-w-xs overflow-hidden rounded-xl border border-line bg-surface">
              <figcaption className="flex items-center gap-2 px-2.5 py-2">{logo(aberto)}<span className="min-w-0 flex-1 truncate font-semibold">{aberto.cliente?.nome ?? aberto.titulo}</span><span className="text-xs text-faint">{aberto.formato}</span></figcaption>
              {aberto.capa ? (
                aberto.capa.tipo === 'video' ? <video src={aberto.capa.url} controls className="aspect-square w-full bg-black object-contain" />
                  // eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2
                  : <img src={aberto.capa.url} alt={aberto.titulo} className="aspect-square w-full object-cover" />
              ) : <p className="flex aspect-square items-center justify-center bg-subtle text-muted"><Video size={18} aria-hidden className="mr-1.5" />Sem mídia ainda</p>}
              <div className="px-2.5 py-2"><p className="font-medium">{aberto.titulo}</p><p className="mt-1 text-xs text-faint">{aberto.dia ? `Previsto para ${aberto.quando}` : 'Sem horário marcado'}</p></div>
            </figure>
            <div className="flex flex-wrap gap-2">
              {aberto.agenda.status !== 'publicado' && <Button onClick={() => { setPrevia(null); setReagendar(aberto.id) }}>Reagendar</Button>}
              <Button variant="ghost" onClick={() => abrirTarefa(aberto.id)}>Abrir tarefa</Button>
            </div>
          </div>
        )}
      </Dialog>
      {remarcado && <AcoesAgendamento key={remarcado.id} id={remarcado.id} {...remarcado.agenda} hoje={hoje} soReagendar={{ fechar: () => setReagendar(null) }} />}
      <Dialog open={!!insightAberto} onClose={fecharInsight} title="Análise do post" variant="medium">
        <div className="[&_a[aria-label=Fechar]]:hidden">{insight && insight.id === insightAberto ? insight.conteudo : <p className="py-10 text-center text-xs text-muted">Buscando as métricas no Instagram…</p>}</div>
      </Dialog>
    </div>
  )
}
