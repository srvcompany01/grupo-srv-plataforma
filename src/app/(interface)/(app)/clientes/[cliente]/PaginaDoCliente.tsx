'use client'

import { Copy, ExternalLink, Plus, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTransition, type ReactNode } from 'react'
import { novoLinkAcao } from '@/acoes/clientes'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { avisar } from '@/componentes/tarefas/avisar'
import { Grid, PostPreview, Table, Toolbar } from '@/components/blocks'
import { Chart } from '@/components/blocks/chart'
import { useApp } from '@/components/shell/app-context'
import { ClientSelect } from '@/components/shell/ClientSelect'
import { Avatar, StatusPill } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, EmptyState, Stat } from '@/components/ui/states'
import { Tabs } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast'
import { iniciais } from '@/dominio/clientes-galeria'
import { dm, type Task } from '@/lib/example'
import { copyText } from '@/screens/cliente'
import { strategyFill } from '@/screens/estrategia'
import { taskColumns } from '@/screens/lista'
import { ApprovalBadge } from '@/screens/tarefa'
import { BotaoTrabalhado } from '../BotaoTrabalhado'

export type Aba = 'visao' | 'tarefas' | 'posts' | 'arquivos' | 'estrategia' | 'hashtags' | 'relatorio' | 'cadastro'
const ABAS: [Aba, string][] = [['visao', 'Visão geral'], ['tarefas', 'Tarefas'], ['posts', 'Posts'], ['arquivos', 'Arquivos'], ['estrategia', 'Estratégia'], ['hashtags', 'Hashtags'], ['relatorio', 'Relatório'], ['cadastro', 'Cadastro']]

/** Cartão do topo (marca, nome, caixa seletora e a marca do dia) e as abas. */
export function TopoDoCliente({ id, nome, cor, logo, legenda, marcado, aba }: { id: string; nome: string; cor: string; logo: string | null; legenda: string; marcado: boolean; aba: Aba }) {
  const router = useRouter()
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2
          <img src={logo} alt={`Logo de ${nome}`} width={48} height={48} className="size-12 rounded-xl object-cover" />
        ) : (
          <span aria-hidden className="flex size-12 items-center justify-center rounded-xl text-lg font-bold text-white" style={{ background: cor }}>{iniciais(nome)}</span>
        )}
        <div className="min-w-0 flex-1"><h2 className="text-lg font-semibold">{nome}</h2><p className="text-muted">{legenda}</p></div>
        <span className="w-56 max-sm:w-full"><ClientSelect /></span>
        <BotaoTrabalhado clienteId={id} nome={nome} marcado={marcado} />
      </div>
      <Tabs label="Seções do cliente" value={aba} onChange={(a) => router.push(a === 'visao' ? `/clientes/${id}` : `/clientes/${id}?aba=${a}`, { scroll: false })} items={ABAS.map(([i, n]) => ({ id: i, name: n }))} />
    </>
  )
}

const abertasDe = (tarefas: Task[]) => tarefas.filter((t) => t.status !== 'publicado')
const postsDe = (tarefas: Task[]) => tarefas.filter((t): t is Task & { post: NonNullable<Task['post']> } => !!t.post)

export type Contato = { rotulo: string; valor: string }
export type Semana = { l: string; plan: number; feitas: number }

/** Visão geral: números, próximas entregas, contato e os cartões de link, capa e logo, semanas e anúncios. */
export function VisaoGeral({ id, numeros, contato, semanas, link, capaELogo, anuncios }: { id: string; numeros: { rotulo: string; valor: ReactNode }[]; contato: Contato[]; semanas: Semana[]; link: ReactNode; capaELogo: ReactNode; anuncios: ReactNode }) {
  const app = useApp()
  const tarefas = app.tasks.filter((t) => t.client === id)
  const abertas = abertasDe(tarefas)
  const equipe = [...new Set(abertas.flatMap((t) => t.owners))].slice(0, 5)
  return (
    <>
      <Grid min="11rem">
        <Stat label="Tarefas abertas" value={String(abertas.length)} />
        <Stat label="Posts aguardando o cliente" value={String(postsDe(tarefas).filter((t) => t.post.approval === 'aguardando').length)} />
        {numeros.map((n) => <Stat key={n.rotulo} label={n.rotulo} value={n.valor as string} />)}
        <Stat label="Estratégia preenchida" value={`${strategyFill(id)}%`} />
      </Grid>
      <Grid min="22rem">
        <Card title="Próximas entregas" action={<Link href={`/clientes/${id}?aba=tarefas`} className="text-xs text-link hover:underline">Ver todas</Link>}>
          {abertas.length === 0 ? <EmptyState title="Nada aberto" text="Nenhuma entrega pendente." /> : (
            <ul className="divide-y divide-line">
              {[...abertas].sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).slice(0, 5).map((t) => (
                <li key={t.id} className="flex items-center gap-2 py-1.5">
                  <button type="button" onClick={() => app.openTask(t.id)} className="min-w-0 flex-1 truncate text-left hover:text-link">{t.title}</button>
                  <StatusPill status={t.status} list={t.list} />
                  <span className="tabular-nums text-muted">{t.due ? dm(t.due) : '—'}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Contato">
          <dl className="flex flex-col gap-1">
            {contato.map((c) => <div key={c.rotulo} className="flex gap-2"><dt className="w-40 shrink-0 text-muted">{c.rotulo}</dt><dd className="min-w-0 break-words">{c.valor}</dd></div>)}
            <div className="flex gap-2"><dt className="w-40 shrink-0 text-muted">Equipe</dt><dd className="flex gap-1">{equipe.length ? equipe.map((p) => <Avatar key={p} name={p} />) : '—'}</dd></div>
          </dl>
        </Card>
      </Grid>
      <Grid min="22rem">
        {link}
        {capaELogo}
        <Card title="Entregas por semana"><Chart title="Entregas do mês por semana" type="bar" labels={semanas.map((s) => s.l)} series={[{ name: 'Planejado', values: semanas.map((s) => s.plan) }, { name: 'Entregue', values: semanas.map((s) => s.feitas) }]} /></Card>
        {anuncios}
      </Grid>
    </>
  )
}

/** Link do cliente (sem login): copiar, abrir o portal e gerar um novo (o anterior para de funcionar). */
export function CartaoDoLink({ clienteId, url, podeGerir }: { clienteId: string; url: string; podeGerir: boolean }) {
  const router = useRouter()
  const confirmar = useConfirmar()
  const toast = useToast()
  const [pendente, iniciar] = useTransition()
  const novo = async () => {
    if (!(await confirmar({ titulo: 'Gerar um link novo?', descricao: 'O link atual para de funcionar na hora. Use se ele foi parar com quem não devia.', confirmar: 'Gerar link novo', perigo: true }))) return
    iniciar(async () => { if (avisar(await novoLinkAcao(clienteId), true)) router.refresh() })
  }
  return (
    <Card title="Link do cliente">
      <p className="text-muted">Sem login: o cliente aprova os posts e vê anúncios e documentos por este link.</p>
      <p className="mt-2 truncate rounded-lg bg-subtle px-2 py-1.5" title={url}>{url}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" icon={Copy} onClick={() => copyText(url, toast)}>Copiar link</Button>
        <Button size="sm" icon={ExternalLink} onClick={() => window.open(url, '_blank', 'noopener')}>Abrir portal</Button>
        {podeGerir ? <Button size="sm" variant="ghost" icon={RefreshCw} loading={pendente} onClick={novo}>Gerar link novo</Button> : null}
      </div>
    </Card>
  )
}

export function AbaTarefas({ id, listas }: { id: string; listas: { id: string; nome: string }[] }) {
  const app = useApp()
  const colunas = taskColumns(['status', 'prioridade', 'vence', 'responsavel'])
  colunas.splice(1, 0, { id: 'lista', name: 'Lista', width: '12rem', render: (t) => t.list, sort: (t) => t.list })
  return (
    <>
      <Toolbar>
        <Button variant="primary" icon={Plus} onClick={() => app.openCreate()}>Nova tarefa</Button>
        {listas.map((l) => <Link key={l.id} href={`/listas/${l.id}`} className="text-xs text-link hover:underline">Abrir lista {l.nome}</Link>)}
      </Toolbar>
      <Table label="Tarefas do cliente" columns={colunas} rows={app.tasks.filter((t) => t.client === id)} onOpen={(t) => app.openTask(t.id)} />
    </>
  )
}

export function AbaPosts({ id }: { id: string }) {
  const app = useApp()
  const posts = postsDe(app.tasks.filter((t) => t.client === id))
  if (!posts.length) return <Card><EmptyState title="Sem posts" text="Os posts das tarefas de conteúdo aparecem aqui." /></Card>
  return (
    <Grid min="17rem">
      {posts.map((t) => (
        <div key={t.id} className="flex flex-col gap-2">
          <div className="flex items-center justify-between"><ApprovalBadge a={t.post.approval} /><Button size="sm" onClick={() => app.openTask(t.id)}>Abrir</Button></div>
          <PostPreview client={id} post={t.post} title={t.title} />
        </div>
      ))}
    </Grid>
  )
}
