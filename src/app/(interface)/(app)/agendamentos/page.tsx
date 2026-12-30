import { CalendarClock } from 'lucide-react'
import { Suspense } from 'react'
import { MetricasMini, PainelInsight, SeloNota } from '@/componentes/conteudo/InsightPost'
import type { MetricasPost } from '@/dominio/insights-post'
import { metricasDosPosts, notasDosPosts } from '@/servicos/insights-post'
import { Card, EmptyState } from '@/components/ui/states'
import { ROTULO_FORMATO } from '@/dominio/conteudo'
import { dataDeHoje } from '@/dominio/filtros'
import { ROTULO_ALVO, situacaoPublicacao } from '@/dominio/publicacao'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes } from '@/servicos/clientes-plataforma'
import { listarAgendamentos, tarefasMaeDeConteudo, type Agendamento } from '@/servicos/conteudo'
import { dados } from '@/servicos/resultado'
import { Fila, type PostDaFila } from './Fila'

const diaHora = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Belem' })
const texto = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

// A análise com IA (botão no painel do post) assiste o vídeo: pode levar 1 ou 2 minutos.
export const maxDuration = 300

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
  const filtro = texto(sp.cliente)
  const postAberto = texto(sp.post)
  const itens = filtro ? todos.filter((a) => a.cliente?.id === filtro) : todos

  const atencao = itens.filter((a) => a.status === 'falhou' || (a.aprovacao === 'ajuste' && a.status !== 'publicado'))
  const esperandoCliente = itens.filter((a) => a.aprovacao === 'aguardando' && a.status !== 'publicado' && a.status !== 'falhou')
  const proximos = itens.filter((a) => (a.status === 'agendado' || a.status === 'publicando') && (a.modo === 'direto' || a.aprovacao === 'aprovado'))
  const publicados = itens.filter((a) => a.status === 'publicado').sort((x, y) => (y.publicadoEm ?? '').localeCompare(x.publicadoEm ?? '')).slice(0, 30)
  // Métricas ao vivo dos publicados (até 60, os mais recentes) e as notas das análises já feitas.
  const publicadosTodos = itens.filter((a) => a.status === 'publicado' && a.igMediaId).sort((a, b) => (b.publicadoEm ?? '').localeCompare(a.publicadoEm ?? '')).slice(0, 60)
  // Cada versão do post tem no máximo uma resposta do cliente: contar os pedidos de ajuste dá o número de revisões.
  const ajustes = new Map<string, { total: number; ultimo: string }>()
  const lotes = Array.from({ length: Math.ceil(itens.length / 100) }, (_, i) => itens.slice(i * 100, (i + 1) * 100).map((a) => a.id))
  const respostas = (await Promise.all(lotes.map(async (ids) => dados(await sb.from('content_responses').select('task_id, comment').eq('decision', 'ajuste').in('task_id', ids).order('created_at'))))).flat()
  for (const r of respostas) ajustes.set(r.task_id, { total: (ajustes.get(r.task_id)?.total ?? 0) + 1, ultimo: r.comment })

  const [metricas, notas] = await Promise.all([
    metricasDosPosts(publicadosTodos.map((a) => ({ igId: a.igMediaId!, formato: a.formato }))).catch(() => new Map<string, MetricasPost>()),
    notasDosPosts(sb, publicadosTodos.map((a) => a.id)),
  ])

  const post = (a: Agendamento): PostDaFila => {
    const m = a.igMediaId ? metricas.get(a.igMediaId) : undefined
    const nota = notas.get(a.id)
    const publicado = a.status === 'publicado'
    const quando = publicado ? a.publicadoEm ?? a.em : a.em
    return {
      id: a.id,
      titulo: a.titulo,
      formato: ROTULO_FORMATO[a.formato],
      redes: a.alvos.map((v) => ROTULO_ALVO[v]),
      cliente: a.cliente,
      situacao: situacaoPublicacao({ status: a.status, em: a.em, modo: a.modo, aprovacao: a.aprovacao }, agora),
      tom: publicado ? 'ok' : a.status === 'falhou' || a.aprovacao === 'ajuste' ? 'bad' : a.modo === 'aprovacao' && a.aprovacao !== 'aprovado' ? 'warn' : 'neutral',
      quando: quando ? diaHora.format(new Date(quando)).replace(',', '') : '—',
      dia: quando ? dataDeHoje(new Date(quando)) : null,
      erro: a.status === 'falhou' ? a.erro : null,
      atrasado: !publicado && a.status === 'agendado' && !!a.em && dataDeHoje(new Date(a.em)) < hoje && (a.modo === 'direto' || a.aprovacao === 'aprovado'),
      igLink: a.igLink,
      fbLink: a.fbLink,
      temInsight: publicado && !!a.igMediaId,
      revisoes: ajustes.get(a.id)?.total ?? 0,
      pedidoDeAjuste: a.aprovacao === 'ajuste' && !publicado ? ajustes.get(a.id)?.ultimo || null : null,
      resumo: publicado ? (
        <div className="flex flex-wrap items-center gap-2">
          {m ? <MetricasMini m={m} /> : a.igMediaId && <span className="text-xs text-faint">sem métricas do Instagram</span>}
          {nota && <SeloNota nota={nota} />}
        </div>
      ) : null,
      capa: a.capa ? { tipo: a.capa.tipo, url: a.capa.url } : null,
      agenda: { em: a.em, alvos: a.alvos, modo: a.modo, status: a.status },
    }
  }
  const ids = (l: Agendamento[]) => l.map((a) => a.id)

  return (
    <Fila
      posts={itens.map(post)}
      grupos={{
        agendados: ids([...proximos].sort((a, b) => (a.em ?? '').localeCompare(b.em ?? ''))),
        aguardando: ids(esperandoCliente),
        atencao: ids(atencao),
        publicados: ids(publicados),
      }}
      hoje={hoje}
      compositor={listaConteudo[0] ? { listaId: listaConteudo[0].id, maes, clientes: todosClientes.filter((c) => !c.interno && c.status !== 'encerrado').map((c) => ({ id: c.id, nome: c.nome, pagina: !!c.metaPaginaId, google: !!c.googlePerfil })) } : null}
      insight={postAberto ? {
        id: postAberto,
        conteudo: (
          <Suspense key={postAberto} fallback={<p className="py-10 text-center text-xs text-muted">Buscando as métricas no Instagram…</p>}>
            <PainelInsight id={postAberto} fechar="/agendamentos" />
          </Suspense>
        ),
      } : null}
    />
  )
}
