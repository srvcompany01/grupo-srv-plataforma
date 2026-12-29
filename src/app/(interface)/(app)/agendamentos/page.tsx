import { AlertTriangle, BarChart3, CalendarClock, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock, Columns3, ExternalLink, Hourglass, List, Video } from 'lucide-react'
import Link from 'next/link'
import { Suspense } from 'react'
import { MetricasMini, PainelInsight, SeloNota } from '@/componentes/conteudo/InsightPost'
import type { MetricasPost, Nota } from '@/dominio/insights-post'
import { metricasDosPosts, notasDosPosts } from '@/servicos/insights-post'
import { AcoesAgendamento } from '@/componentes/conteudo/AcoesAgendamento'
import { NovoPostDialog } from '@/componentes/conteudo/NovoPostDialog'
import { Card, EmptyState } from '@/components/ui/states'
import { gradeDoMes } from '@/dominio/agenda'
import { rotuloDia } from '@/dominio/chat'
import { lerMes, mesVizinho } from '@/dominio/financeiro'
import { ROTULO_FORMATO } from '@/dominio/conteudo'
import { dataDeHoje } from '@/dominio/filtros'
import { ROTULO_ALVO, situacaoPublicacao } from '@/dominio/publicacao'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes } from '@/servicos/clientes-plataforma'
import { listarAgendamentos, tarefasMaeDeConteudo, type Agendamento } from '@/servicos/conteudo'
import { dados } from '@/servicos/resultado'
import { NomeCliente } from '@/componentes/NomeCliente'
import { FiltroCliente } from './FiltroCliente'

const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Belem' })
const diaHora = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Belem' })
const texto = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

// A análise com IA (botão no painel do post) assiste o vídeo: pode levar 1 ou 2 minutos.
export const maxDuration = 300

/** Métricas e nota de cada post publicado, e o link do painel de insight. */
type Extras = { metricas: Map<string, MetricasPost>; notas: Map<string, Nota>; insight: (id: string) => string }

function Linha({ a, agora, soHora, hoje, x }: { a: Agendamento; agora: Date; soHora?: boolean; hoje: string; x: Extras }) {
  const m = a.igMediaId ? x.metricas.get(a.igMediaId) : undefined
  const nota = x.notas.get(a.id)
  const situacao = situacaoPublicacao({ status: a.status, em: a.em, modo: a.modo, aprovacao: a.aprovacao }, agora)
  const tom = a.status === 'publicado' ? 'bg-ok-bg text-ok' : a.status === 'falhou' || a.aprovacao === 'ajuste' ? 'bg-bad-bg text-bad' : a.modo === 'aprovacao' && a.aprovacao !== 'aprovado' ? 'bg-warn-bg text-warn' : 'bg-subtle text-muted'
  return (
    <li className="flex flex-wrap items-center gap-3 px-3 py-2 hover:bg-hover">
      <span className="w-20 shrink-0 text-xs font-semibold tabular-nums">
        {a.status === 'publicado' && a.publicadoEm ? diaHora.format(new Date(a.publicadoEm)) : a.em ? (soHora ? hora.format(new Date(a.em)) : diaHora.format(new Date(a.em))) : '—'}
      </span>
      <Link href={`/tarefas/${a.id}`} className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-subtle">
        <Capa a={a} />
      </Link>
      <div className="min-w-40 flex-1">
        <Link href={`/tarefas/${a.id}`} className="block truncate font-medium hover:text-link">{a.titulo}</Link>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
          {a.cliente && <Cliente c={a.cliente} />}
          <span>{ROTULO_FORMATO[a.formato]}</span>
          {a.alvos.length > 0 && <span>{a.alvos.map((x) => ROTULO_ALVO[x]).join(' + ')}</span>}
          <span className={`inline-flex h-5 items-center whitespace-nowrap rounded-md px-1.5 font-medium ${tom}`}>{situacao}</span>
        </p>
        {a.status === 'falhou' && a.erro && <p className="truncate text-xs text-bad" title={a.erro}>{a.erro}</p>}
        {a.status === 'publicado' && (
          <p className="mt-0.5 flex flex-wrap items-center gap-2">
            {m ? <MetricasMini m={m} /> : a.igMediaId && <span className="text-xs text-faint">sem métricas do Instagram</span>}
            {nota && <SeloNota nota={nota} />}
            {a.igMediaId && <Link href={x.insight(a.id)} scroll={false} className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline"><BarChart3 className="h-3 w-3" /> Insights</Link>}
          </p>
        )}
      </div>
      {(a.igLink || a.fbLink) && (
        <div className="flex shrink-0 flex-col items-end gap-0.5 text-xs">
          {a.igLink && <a href={a.igLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-link hover:underline">Instagram <ExternalLink className="h-3 w-3" /></a>}
          {a.fbLink && <a href={a.fbLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-link hover:underline">Facebook <ExternalLink className="h-3 w-3" /></a>}
        </div>
      )}
      <AcoesAgendamento id={a.id} em={a.em} alvos={a.alvos} modo={a.modo} status={a.status} hoje={hoje} />
    </li>
  )
}

/** Capa do post (foto ou primeiro quadro do vídeo). */
function Capa({ a }: { a: Agendamento }) {
  if (!a.capa) return null
  return a.capa.tipo === 'video' ? <><video src={a.capa.url} muted className="h-full w-full object-cover" /><Video className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 text-white drop-shadow" /></> : (
    // eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2
    <img loading="lazy" decoding="async" src={a.capa.url} alt="" className="h-full w-full object-cover" />
  )
}

const Cliente = ({ c }: { c: NonNullable<Agendamento['cliente']> }) => (
  <span className="flex items-center gap-1 font-medium"><span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: c.cor }} /><NomeCliente nome={c.nome} href={`/clientes/${c.id}`} /></span>
)

/** Linhas dentro de um bloco: só os traços entre elas, sem outra caixa. */
const Lista = ({ itens, agora, soHora, hoje, x }: { itens: Agendamento[]; agora: Date; soHora?: boolean; hoje: string; x: Extras }) => (
  <ul className="divide-y divide-line">{itens.map((a) => <Linha key={a.id} a={a} agora={agora} soHora={soHora} hoje={hoje} x={x} />)}</ul>
)

/** Bloco da visão em lista: cabeçalho com o que é aquela parte e as linhas embaixo. */
function Bloco({ icone: Icone, titulo, descricao, perigo, children }: { icone: typeof Clock; titulo: string; descricao: string; perigo?: boolean; children: React.ReactNode }) {
  return (
    <section aria-label={titulo} className={`min-w-0 rounded-xl border bg-surface ${perigo ? 'border-bad/30' : 'border-line'}`}>
      <header className="flex items-center gap-2 border-b border-line px-3 py-2">
        <Icone className={`shrink-0 ${perigo ? 'text-bad' : 'text-muted'}`} aria-hidden />
        <div className="min-w-0">
          <h2 className="font-semibold">{titulo}</h2>
          <p className="text-xs text-faint">{descricao}</p>
        </div>
      </header>
      {children}
    </section>
  )
}

const Nada = ({ children }: { children: React.ReactNode }) => <p className="px-3 py-6 text-center text-xs text-muted">{children}</p>

/** Kanban: uma coluna por etapa (atenção, com o cliente, agendado, publicado). */
function Kanban({ colunas, agora, x }: { colunas: { titulo: string; cor: string; itens: Agendamento[] }[]; agora: Date; x: Extras }) {
  return (
    <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-4">
      {colunas.map((c) => (
        <section key={c.titulo} aria-label={c.titulo} className="flex min-w-0 flex-col gap-2 rounded-xl bg-subtle p-2">
          <h2 className="flex items-center gap-2 px-1 font-semibold">
            <span className="size-2.5 rounded-full" style={{ background: c.cor }} aria-hidden /> {c.titulo}
            <span className="ml-auto text-xs font-normal text-faint">{c.itens.length}</span>
          </h2>
          <ul className="flex flex-col gap-2">
            {c.itens.length === 0 && <li className="py-4 text-center text-xs text-muted">Nada aqui.</li>}
            {c.itens.map((a) => {
              const m = a.igMediaId ? x.metricas.get(a.igMediaId) : undefined
              const nota = x.notas.get(a.id)
              const quando = a.status === 'publicado' ? a.publicadoEm ?? a.em : a.em
              return (
                <li key={a.id} className={`overflow-hidden rounded-xl border border-l-4 border-line bg-surface ${corDoItem(a)}`}>
                  <Link href={`/tarefas/${a.id}`} className="flex gap-2 p-2 hover:bg-hover">
                    <span className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-subtle">
                      <Capa a={a} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-medium">{a.titulo}</span>
                      <span className="block text-xs text-faint">{ROTULO_FORMATO[a.formato]}{quando ? ` · ${diaHora.format(new Date(quando))}` : ''}</span>
                      <span className="block text-xs font-medium text-muted">{situacaoPublicacao({ status: a.status, em: a.em, modo: a.modo, aprovacao: a.aprovacao }, agora)}</span>
                    </span>
                  </Link>
                  {(a.cliente || m || nota) && (
                    <div className="space-y-1 border-t border-t-line px-2 py-1.5 text-xs">
                      {a.cliente && <p><Cliente c={a.cliente} /></p>}
                      {(m || nota) && <div className="flex flex-wrap items-center gap-1.5">{m && <MetricasMini m={m} />}{nota && <SeloNota nota={nota} />}</div>}
                      {a.igMediaId && <Link href={x.insight(a.id)} scroll={false} className="inline-flex items-center gap-1 font-medium text-link hover:underline"><BarChart3 className="h-3 w-3" /> Insights</Link>}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

const SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const corDoItem = (a: Agendamento) => (a.status === 'publicado' ? 'border-l-ok' : a.status === 'falhou' || a.aprovacao === 'ajuste' ? 'border-l-bad' : a.modo === 'aprovacao' && a.aprovacao !== 'aprovado' ? 'border-l-warn' : 'border-l-info')
const seta = 'inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-ink max-md:size-10'

/** Mês com os posts em cada dia (pelo horário marcado ou, nos publicados, pela data em que saíram). */
function Calendario({ itens, mes, hoje, href }: { itens: Agendamento[]; mes: string; hoje: string; href: (m: string) => string }) {
  const dias = gradeDoMes(mes)
  const porDia = new Map<string, Agendamento[]>()
  for (const a of itens) {
    const quando = a.status === 'publicado' ? a.publicadoEm ?? a.em : a.em
    if (!quando) continue
    const dia = dataDeHoje(new Date(quando))
    porDia.set(dia, [...(porDia.get(dia) ?? []), a].sort((x, y) => (x.em ?? '').localeCompare(y.em ?? '')))
  }
  const nomeMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${mes}-01T00:00:00Z`))
  return (
    <section aria-label={nomeMes} className="rounded-xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-1 border-b border-line p-2">
        <nav className="flex items-center gap-1">
          <Link href={href(mesVizinho(mes, -1))} aria-label="Mês anterior" className={seta}><ChevronLeft className="h-4 w-4" /></Link>
          <Link href={href(mesVizinho(mes, 1))} aria-label="Próximo mês" className={seta}><ChevronRight className="h-4 w-4" /></Link>
          <Link href={href(hoje.slice(0, 7))} className="inline-flex h-7 items-center rounded-lg border border-line-strong bg-surface px-2.5 text-xs font-medium hover:bg-hover">Hoje</Link>
        </nav>
        <h2 className="ml-1 font-semibold first-letter:uppercase">{nomeMes}</h2>
        <p className="ml-auto px-1 text-xs text-faint">Borda verde: publicado · amarela: esperando o cliente · azul: agendado · vermelha: atenção</p>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-b-xl bg-line">
        {SEMANA.map((d) => <div key={d} className="bg-surface px-1 py-1 text-center text-xs font-medium text-muted">{d}</div>)}
        {dias.map((dia) => {
          const lista = porDia.get(dia) ?? []
          const fora = !dia.startsWith(mes)
          return (
            <div key={dia} className={`min-h-24 min-w-0 p-1 md:min-h-32 ${fora ? 'bg-subtle' : 'bg-surface'}`}>
              <span className={`mb-0.5 inline-flex size-5 items-center justify-center rounded-full text-xs font-medium ${dia === hoje ? 'bg-action text-white' : fora ? 'text-faint' : 'text-muted'}`}>{Number(dia.slice(8))}</span>
              <ul className="space-y-0.5">
                {lista.slice(0, 4).map((a) => (
                  <li key={a.id}>
                    <Link href={`/tarefas/${a.id}`} title={`${a.titulo}${a.cliente ? ` · ${a.cliente.nome}` : ''}`} className={`flex items-center gap-1 rounded border-l-2 bg-subtle px-1 py-0.5 text-xs hover:bg-hover ${corDoItem(a)}`}>
                      {a.cliente && <span className="size-1.5 shrink-0 rounded-full" style={{ background: a.cliente.cor }} />}
                      {a.em && <span className="tabular-nums text-faint">{hora.format(new Date(a.status === 'publicado' ? a.publicadoEm ?? a.em : a.em))}</span>}
                      <span className="truncate">{a.titulo}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {lista.length > 4 && <p className="mt-0.5 text-xs font-medium text-faint">+{lista.length - 4} mais</p>}
            </div>
          )
        })}
      </div>
    </section>
  )
}

/** Fila de publicação dos posts de todos os clientes: o que pede atenção, o que espera o cliente, o que vai sair e o que saiu. */
export default async function Agendamentos({ searchParams }: PageProps<'/agendamentos'>) {
  const sp = await searchParams
  await exigirEquipe()
  const sb = await criarClienteServidor()
  const [todos, listaConteudo, todosClientes] = await Promise.all([
    listarAgendamentos(sb).catch(() => null),
    sb.from('lists').select('id').eq('kind', 'conteudo').is('archived_at', null).order('position').limit(1).then(dados, () => [] as { id: string }[]),
    listarClientes(sb),
  ])
  const maes = await tarefasMaeDeConteudo(sb).catch(() => [])
  if (!todos) return <Card><EmptyState icon={CalendarClock} title="Agendamentos ainda não ativados" text="Falta rodar a migration de publicação no banco." /></Card>

  const agora = new Date()
  const hoje = dataDeHoje(agora)
  const clientes = [...new Map(todos.flatMap((a) => (a.cliente ? [[a.cliente.id, a.cliente]] : []))).values()].sort((a, b) => a.nome.localeCompare(b.nome))
  const filtro = texto(sp.cliente)
  const visao = texto(sp.visao) === 'calendario' ? 'calendario' : texto(sp.visao) === 'kanban' ? 'kanban' : 'lista'
  const postAberto = texto(sp.post)
  const mes = lerMes(texto(sp.mes), hoje)
  const url = (p: { visao?: string; mes?: string; cliente?: string | null; post?: string | null }) => {
    const q = new URLSearchParams()
    const v = p.visao ?? visao
    if (v !== 'lista') q.set('visao', v)
    if (v === 'calendario' && (p.mes ?? mes) !== hoje.slice(0, 7)) q.set('mes', p.mes ?? mes)
    const c = p.cliente === undefined ? filtro : p.cliente
    if (c) q.set('cliente', c)
    if (p.post) q.set('post', p.post)
    return q.size ? `/agendamentos?${q}` : '/agendamentos'
  }
  const itens = filtro ? todos.filter((a) => a.cliente?.id === filtro) : todos

  const atencao = itens.filter((a) => a.status === 'falhou' || (a.aprovacao === 'ajuste' && a.status !== 'publicado'))
  const esperandoCliente = itens.filter((a) => a.aprovacao === 'aguardando' && a.status !== 'publicado' && a.status !== 'falhou')
  const proximos = itens.filter((a) => (a.status === 'agendado' || a.status === 'publicando') && (a.modo === 'direto' || a.aprovacao === 'aprovado'))
  const publicados = itens.filter((a) => a.status === 'publicado').sort((x, y) => (y.publicadoEm ?? '').localeCompare(x.publicadoEm ?? '')).slice(0, 30)
  // Métricas ao vivo dos publicados (até 60, os mais recentes) e as notas das análises já feitas.
  const publicadosTodos = itens.filter((a) => a.status === 'publicado' && a.igMediaId).sort((a, b) => (b.publicadoEm ?? '').localeCompare(a.publicadoEm ?? '')).slice(0, 60)
  const [metricas, notas] = await Promise.all([
    metricasDosPosts(publicadosTodos.map((a) => ({ igId: a.igMediaId!, formato: a.formato }))).catch(() => new Map<string, MetricasPost>()),
    notasDosPosts(sb, publicadosTodos.map((a) => a.id)),
  ])
  const x: Extras = { metricas, notas, insight: (id) => url({ post: id }) }
  const porDia = new Map<string, Agendamento[]>()
  for (const a of proximos) {
    const dia = a.em ? dataDeHoje(new Date(a.em)) : hoje
    porDia.set(dia, [...(porDia.get(dia) ?? []), a])
  }

  const abas = [['lista', 'Lista', List], ['kanban', 'Kanban', Columns3], ['calendario', 'Calendário', CalendarDays]] as const

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {clientes.length > 1 && (
          <FiltroCliente atual={filtro ?? ''} opcoes={[{ valor: '', nome: 'Todos', href: url({ cliente: null }) }, ...clientes.map((c) => ({ valor: c.id, nome: c.nome, href: url({ cliente: c.id }) }))]} />
        )}
        <nav className="inline-flex max-w-full overflow-x-auto rounded-lg bg-subtle p-0.5" aria-label="Visão">
          {abas.map(([id, nome, Icone]) => (
            <Link key={id} href={url({ visao: id })} aria-current={visao === id ? 'page' : undefined} className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium max-md:min-h-9 ${visao === id ? 'bg-surface text-ink ring-1 ring-line' : 'text-muted hover:text-ink'}`}><Icone className="h-3.5 w-3.5" /> {nome}</Link>
          ))}
        </nav>
        {listaConteudo[0] && <span className="ml-auto"><NovoPostDialog listaId={listaConteudo[0].id} maes={maes} clientes={todosClientes.filter((c) => !c.interno && c.status !== 'encerrado').map((c) => ({ id: c.id, nome: c.nome }))} /></span>}
      </div>
      <p className="text-xs text-muted">{proximos.length} para sair · {esperandoCliente.length} com o cliente · {atencao.length} pedindo atenção</p>

      {visao === 'calendario' ? (
        <Calendario itens={itens} mes={mes} hoje={hoje} href={(m) => url({ mes: m })} />
      ) : itens.length === 0 ? (
        <Card><EmptyState icon={CalendarClock} title="Nenhum post agendado" text='Abra um post da lista de conteúdo e use o bloco "Publicação no Instagram e Facebook".' /></Card>
      ) : visao === 'kanban' ? (
        <Kanban
          agora={agora}
          x={x}
          colunas={[
            { titulo: 'Pedindo atenção', cor: '#d64545', itens: atencao },
            { titulo: 'Aguardando o cliente', cor: '#e08a00', itens: esperandoCliente },
            { titulo: 'Agendados', cor: '#1d6fe0', itens: [...proximos].sort((a, b) => (a.em ?? '').localeCompare(b.em ?? '')) },
            { titulo: 'Publicados', cor: '#16a34a', itens: publicados },
          ]}
        />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 xl:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-3">
            {atencao.length > 0 && (
              <Bloco icone={AlertTriangle} titulo="Pedindo atenção" descricao="Falhou ao publicar ou o cliente pediu ajuste" perigo>
                <Lista itens={atencao} agora={agora} hoje={hoje} x={x} />
              </Bloco>
            )}
            <Bloco icone={Clock} titulo="Próximos" descricao="Prontos para sair (aprovados ou sem aprovação), na ordem">
              {proximos.length === 0 ? <Nada>Nada na fila agora.</Nada> : (
                <div className="divide-y divide-line">
                  {[...porDia.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([dia, lista]) => (
                    <div key={dia}>
                      <p className="bg-subtle px-3 py-1 text-xs font-semibold text-muted first-letter:uppercase">{dia < hoje ? 'Atrasados (saem na próxima rodada)' : rotuloDia(dia, hoje)}</p>
                      <Lista itens={lista} agora={agora} soHora={dia >= hoje} hoje={hoje} x={x} />
                    </div>
                  ))}
                </div>
              )}
            </Bloco>
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <Bloco icone={Hourglass} titulo="Aguardando o cliente" descricao="Enviados para aprovação no portal; publicam no horário depois do sim">
              {esperandoCliente.length === 0 ? <Nada>Nenhum post esperando o cliente.</Nada> : <Lista itens={esperandoCliente} agora={agora} hoje={hoje} x={x} />}
            </Bloco>
            <Bloco icone={CheckCircle2} titulo="Publicados" descricao="Os 30 mais recentes">
              {publicados.length === 0 ? <Nada>Nada publicado pela plataforma ainda.</Nada> : <Lista itens={publicados} agora={agora} hoje={hoje} x={x} />}
            </Bloco>
          </div>
        </div>
      )}
      {postAberto && (
        <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-xl overflow-y-auto border-l border-line bg-surface p-4 shadow-pop sm:p-5" aria-label="Insight do post">
          <Suspense key={postAberto} fallback={<p className="py-10 text-center text-xs text-muted">Buscando as métricas no Instagram…</p>}>
            <PainelInsight id={postAberto} fechar={url({ post: null })} />
          </Suspense>
        </aside>
      )}
    </div>
  )
}
