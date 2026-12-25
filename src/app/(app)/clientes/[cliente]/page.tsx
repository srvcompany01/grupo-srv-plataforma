import { ExternalLink, FileText, MessageCircle, TriangleAlert } from 'lucide-react'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense, type ReactNode } from 'react'
import { BibliotecaAnuncios } from '@/componentes/BibliotecaAnuncios'
import { LinkDoCliente } from '@/componentes/LinkDoCliente'
import { GaleriaAnuncios } from '@/componentes/anuncios/GaleriaAnuncios'
import { GoogleAds } from '@/componentes/anuncios/GoogleAds'
import { GoogleNegocio } from '@/componentes/anuncios/GoogleNegocio'
import { SeletorPeriodo } from '@/componentes/anuncios/SeletorPeriodo'
import { SeletorClienteTopo } from '@/componentes/app/SeletorClienteTopo'
import { TituloTela } from '@/componentes/app/TituloTela'
import { PreviaPost } from '@/componentes/conteudo/PreviaPost'
import { QuadroEstrategia } from '@/componentes/estrategia/Quadros'
import { CarregarRelatorio } from '@/componentes/insights/CarregarRelatorio'
import { EnviarRelatorio } from '@/componentes/relatorios/EnviarRelatorio'
import { Pessoas } from '@/componentes/tarefas/Pessoas'
import { CATEGORIAS } from '@/componentes/tarefas/categorias'
import { VisaoLista } from '@/componentes/tarefas/VisaoLista'
import { Cartao, Etiqueta, Indicador, LinhasCarregando, PilulaStatus, Progresso, Secao, Vazio } from '@/componentes/ui/blocos'
import { Grafico } from '@/componentes/ui/grafico'
import { ROTULO_APROVACAO, ROTULO_FORMATO } from '@/dominio/conteudo'
import { METODOS, preenchimento } from '@/dominio/estrategia'
import { dataDeHoje, lerFiltros } from '@/dominio/filtros'
import { atalhoPeriodo, lerPeriodo } from '@/dominio/periodo-anuncios'
import { montarArvore, type Categoria, type Pessoa } from '@/dominio/tarefas'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { capasDosClientes, listarCamposCliente, valoresDosClientes } from '@/servicos/clientes-galeria'
import { ROTULO_STATUS_CLIENTE, buscarCliente, clientesTrabalhadosEm, linkDoCliente, listarClientes } from '@/servicos/clientes-plataforma'
import { postsAguardandoCliente, previasDosPosts } from '@/servicos/conteudo'
import { listarDocumentos } from '@/servicos/documentos'
import { estrategiaDoCliente } from '@/servicos/estrategia'
import { hashtagsDoCliente } from '@/servicos/hashtags-cliente'
import { instagramDoCliente } from '@/servicos/insights-instagram'
import { statusDasListas } from '@/servicos/listas'
import { relatoriosDoCliente } from '@/servicos/relatorio-compartilhado'
import { listarTarefas } from '@/servicos/tarefas'
import { listarEquipe } from '@/servicos/usuarios'
import { BotaoTrabalhado } from '../BotaoTrabalhado'
import { FormCliente } from '../FormCliente'
import { editarCliente } from '../acoes'
import { BotaoNovaTarefa } from './BotaoNovaTarefa'
import { CamposCliente } from './CamposCliente'
import { ExcluirCliente } from './ExcluirCliente'
import { HashtagsCliente } from './HashtagsCliente'
import { SeletorCapa } from './SeletorCapa'
import { SeletorLogo } from './SeletorLogo'

const ABAS = [
  { id: 'visao', rotulo: 'Visão geral' },
  { id: 'tarefas', rotulo: 'Tarefas' },
  { id: 'posts', rotulo: 'Posts' },
  { id: 'arquivos', rotulo: 'Arquivos' },
  { id: 'estrategia', rotulo: 'Estratégia' },
  { id: 'acessos', rotulo: 'Acessos' },
  { id: 'hashtags', rotulo: 'Hashtags' },
  { id: 'relatorio', rotulo: 'Relatório' },
  { id: 'cadastro', rotulo: 'Cadastro' },
] as const

const POSTS_POR_VEZ = 24
const TOM_SITUACAO = { ativo: 'ok', pausado: 'aviso', encerrado: 'neutro' } as const
const TOM_APROVACAO = { rascunho: 'neutro', aguardando: 'aviso', aprovado: 'ok', ajuste: 'erro' } as const
const diaMes = (dia: string | null) => (dia ? dia.split('-').reverse().slice(0, 2).join('/') : 'Sem data')
const diaEHora = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Belem' })
const grade = (minimo: string) => ({ gridTemplateColumns: `repeat(auto-fill, minmax(min(${minimo}, 100%), 1fr))` })

export const metadata: Metadata = { title: 'Página do cliente' }

export default async function PaginaDoCliente({ params, searchParams }: PageProps<'/clientes/[cliente]'>) {
  const { cliente: id } = await params
  const sp = await searchParams
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const cliente = await buscarCliente(sb, id)
  if (!cliente) notFound()
  const admin = eu.papel === 'admin'
  const podeGerir = admin || eu.papel === 'gestor'
  const hoje = dataDeHoje(new Date())
  const pedida = Array.isArray(sp.aba) ? sp.aba[0] : sp.aba
  const aba = ABAS.find((a) => a.id === pedida)?.id ?? 'visao'
  const base = (a: string) => (a === 'visao' ? `/clientes/${id}` : `/clientes/${id}?aba=${a}`)

  const [capas, clientes, trabalhados] = await Promise.all([
    capasDosClientes(sb),
    listarClientes(sb).catch(() => []),
    // Sem a migration das marcas, a página abre normalmente (só sem o botão marcado).
    clientesTrabalhadosEm(sb, hoje).catch(() => new Set<string>()),
  ])
  const capa = capas[id]
  const topo = clientes.filter((c) => !c.interno).map((c) => ({ id: c.id, nome: c.nome, cor: c.cor }))
  const subtitulo = [cliente.razaoSocial, cliente.documento].filter(Boolean).join(', ')

  return (
    <div className="page-shell">
      <TituloTela titulo="Página do cliente" />
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {capa?.url && (
          <div className="relative h-24 bg-subtle sm:h-32">
            {/* eslint-disable-next-line @next/next/no-img-element -- origem externa (Unsplash) ou URL assinada do R2 */}
            <img src={capa.url} alt="" width={1600} height={400} className="size-full object-cover" />
            {capa.credito && <span className="absolute bottom-1.5 right-2 rounded-md bg-black/60 px-1.5 py-0.5 text-xs text-[#fff]">{capa.credito}</span>}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 p-3">
          {capa?.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2
            <img src={capa.logo} alt={`Logo de ${cliente.nome}`} width={48} height={48} className="size-12 shrink-0 rounded-xl border border-line bg-[#fff] object-cover" />
          ) : (
            <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-[#fff]" style={{ background: cliente.cor }}>{cliente.nome[0]?.toUpperCase()}</span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{cliente.nome}</h2><Etiqueta tom={TOM_SITUACAO[cliente.status]}>{ROTULO_STATUS_CLIENTE[cliente.status]}</Etiqueta></div>
            {subtitulo && <p className="text-muted">{subtitulo}</p>}
          </div>
          <div className="w-56 max-sm:w-full"><SeletorClienteTopo clientes={topo} /></div>
          {!cliente.interno && <BotaoTrabalhado key={id} clienteId={id} nome={cliente.nome} marcado={trabalhados.has(id)} texto />}
        </div>
      </div>

      <nav className="abas" aria-label="Seções do cliente">
        {ABAS.map((a) => <Link key={a.id} href={base(a.id)} className="aba" aria-current={aba === a.id ? 'page' : undefined}>{a.rotulo}</Link>)}
      </nav>

      <div className="flex flex-col gap-3">
        <Suspense key={`${id}-${aba}`} fallback={<Cartao semRecuo><LinhasCarregando linhas={6} /></Cartao>}>
          {aba === 'visao' && <VisaoGeral cliente={cliente} hoje={hoje} podeGerir={podeGerir} />}
          {aba === 'tarefas' && <TarefasDoCliente clienteId={id} hoje={hoje} euId={eu.id} />}
          {aba === 'posts' && <PostsDoCliente cliente={cliente} hoje={hoje} todos={sp.todos === '1'} />}
          {aba === 'arquivos' && <ArquivosDoCliente clienteId={id} />}
          {aba === 'estrategia' && <EstrategiaDoCliente clienteId={id} />}
          {aba === 'acessos' && <AcessosDoCliente cliente={cliente} podeGerir={podeGerir} />}
          {aba === 'hashtags' && <CarregarHashtags clienteId={id} />}
          {aba === 'relatorio' && <RelatorioDoCliente cliente={cliente} hoje={hoje} podeGerir={podeGerir} periodo={lerPeriodo(sp, hoje)} base={base('relatorio')} />}
          {aba === 'cadastro' && (
            <CadastroDoCliente cliente={cliente} podeGerir={podeGerir} admin={admin} imagens={<><SeletorCapa clienteId={id} temCapa={!!capa?.url} /><SeletorLogo clienteId={id} temLogo={!!capa?.logo} /></>} />
          )}
        </Suspense>
      </div>
    </div>
  )
}

type ClienteDaPagina = NonNullable<Awaited<ReturnType<typeof buscarCliente>>>

/** O trabalho do cliente em todos os departamentos, com o status de cada lista. */
async function trabalhoDoCliente(clienteId: string, hoje: string) {
  const sb = await criarClienteServidor()
  const tarefas = await listarTarefas(sb, { todas: true }, { ...lerFiltros({}), clientes: [clienteId] }, hoje)
  const statusPorLista = await statusDasListas(sb, [...new Set(tarefas.map((t) => t.listaId))])
  const status = (t: { listaId: string; statusId: string }) => statusPorLista[t.listaId]?.find((s) => s.id === t.statusId)
  const categoria = (t: { listaId: string; statusId: string }): Categoria => status(t)?.categoria ?? 'todo'
  return { sb, tarefas, statusPorLista, status, categoria }
}

async function VisaoGeral({ cliente, hoje, podeGerir }: { cliente: ClienteDaPagina; hoje: string; podeGerir: boolean }) {
  const { sb, tarefas, status, categoria } = await trabalhoDoCliente(cliente.id, hoje)
  const [aguardando, estrategia] = await Promise.all([postsAguardandoCliente(sb, cliente.id).catch(() => null), estrategiaDoCliente(sb, cliente.id).catch(() => null)])
  const raizes = tarefas.filter((t) => !t.paiId)
  const feita = (t: (typeof tarefas)[number]) => !!t.concluidaEm || categoria(t) === 'done'
  const abertas = raizes.filter((t) => !feita(t))
  const doMes = raizes.filter((t) => t.prazo?.startsWith(hoje.slice(0, 7)))
  const emAtraso = abertas.filter((t) => t.prazo && t.prazo < hoje).length
  const proximas = [...abertas].sort((a, b) => (a.prazo ?? '9').localeCompare(b.prazo ?? '9')).slice(0, 5)
  const semanas = [1, 2, 3, 4].map((n) => {
    const daSemana = doMes.filter((t) => Math.min(4, Math.ceil(Number(t.prazo!.slice(8, 10)) / 7)) === n)
    return { planejadas: daSemana.length, feitas: daSemana.filter(feita).length }
  })
  const equipe = [...new Map(abertas.flatMap((t) => t.responsaveis).map((p): [string, Pessoa] => [p.id, p])).values()]
  const contato: [string, ReactNode][] = [
    ['Razão social', cliente.razaoSocial], ['CNPJ / CPF', cliente.documento], ['E-mail', cliente.email && <a href={`mailto:${cliente.email}`} className="text-link hover:underline">{cliente.email}</a>],
    ['WhatsApp do cliente', cliente.whatsapp], ['WhatsApp de atendimento', cliente.whatsappAtendimento],
  ]
  return (
    <>
      <div className="grid gap-3 max-sm:!grid-cols-2" style={grade('11rem')}>
        <Indicador rotulo="Tarefas abertas" valor={abertas.length} variacao={emAtraso ? `${emAtraso} em atraso` : 'Nenhuma em atraso'} bom={emAtraso ? false : undefined} />
        <Indicador rotulo="Posts aguardando o cliente" valor={aguardando ?? '—'} />
        <Indicador rotulo="Estratégia preenchida" valor={estrategia ? `${Math.round((METODOS.reduce((s, m) => s + preenchimento(m.id, estrategia[m.id]), 0) / METODOS.length) * 100)}%` : '—'} />
        <Suspense fallback={<Indicador rotulo="Alcance em 30 dias" valor="…" />}><AlcanceIndicador paginaId={cliente.metaPaginaId} hoje={hoje} /></Suspense>
        <Indicador rotulo="Entregas do mês" valor={doMes.length} />
        <Indicador rotulo="Aprovadas ou publicadas" valor={doMes.filter(feita).length} />
      </div>
      <div className="grid gap-3" style={grade('22rem')}>
        <Cartao titulo="Próximas entregas" acao={<Link href={`/clientes/${cliente.id}?aba=tarefas`} className="text-xs text-link hover:underline">Ver todas</Link>}>
          {proximas.length === 0 ? <Vazio titulo="Nada aberto" texto="Nenhuma entrega pendente." /> : (
            <ul className="divide-y divide-line">
              {proximas.map((t) => {
                const s = status(t)
                return (
                  <li key={t.id} className="flex items-center gap-2 py-1.5">
                    <Link href={`/tarefas/${t.id}`} className="min-w-0 flex-1 truncate hover:text-link">{t.titulo}</Link>
                    {s && <PilulaStatus nome={s.nome} cor={s.cor} categoria={s.categoria} />}
                    <span className={`tabular-nums ${t.prazo && t.prazo < hoje ? 'text-bad' : 'text-muted'}`}>{diaMes(t.prazo)}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </Cartao>
        <Cartao titulo="Contato" acao={podeGerir && <Link href={`/clientes/${cliente.id}?aba=cadastro`} className="text-xs text-link hover:underline">Editar</Link>}>
          <dl className="flex flex-col gap-1">
            {contato.map(([rotulo, valor]) => <div key={rotulo} className="flex gap-2"><dt className="w-40 shrink-0 text-muted">{rotulo}</dt><dd className="min-w-0 wrap-anywhere">{valor || <span className="text-faint">Não informado</span>}</dd></div>)}
            <div className="flex gap-2"><dt className="w-40 shrink-0 text-muted">Equipe</dt><dd>{equipe.length ? <Pessoas pessoas={equipe} /> : <span className="text-faint">Ninguém nas tarefas abertas</span>}</dd></div>
          </dl>
        </Cartao>
        <Cartao>
          <Grafico titulo="Entregas por semana no mês" mostrarTitulo tipo="barras" altura={160} rotulos={['Dias 1 a 7', 'Dias 8 a 14', 'Dias 15 a 21', 'Dia 22 em diante']} series={[{ nome: 'Planejadas', valores: semanas.map((s) => s.planejadas) }, { nome: 'Entregues', valores: semanas.map((s) => s.feitas) }]} />
        </Cartao>
        <BibliotecaAnuncios paginaId={cliente.metaPaginaId} semPagina={podeGerir ? 'Cole o link da Biblioteca de Anúncios do cliente no cadastro para ver os anúncios ativos dele por aqui e no portal.' : undefined} />
      </div>
    </>
  )
}

/** Alcance do Instagram nos últimos 30 dias (Meta). Sem página ligada ou com erro, mostra traço. */
async function AlcanceIndicador({ paginaId, hoje }: { paginaId: string | null; hoje: string }) {
  const r = paginaId ? await instagramDoCliente(paginaId, atalhoPeriodo(30, hoje), false).catch(() => null) : null
  return <Indicador rotulo="Alcance em 30 dias" valor={r && !('erro' in r) ? r.alcance.toLocaleString('pt-BR') : '—'} />
}

/** Uma tabela por departamento (lista) em que o cliente tem trabalho. */
async function TarefasDoCliente({ clienteId, hoje, euId }: { clienteId: string; hoje: string; euId: string }) {
  const { sb, tarefas, statusPorLista, categoria } = await trabalhoDoCliente(clienteId, hoje)
  const ctx = { equipe: await listarEquipe(sb), hoje, statusPorLista, mostrarLista: false }
  const arvore = montarArvore(tarefas)
  const listas = [...new Map(arvore.map((t) => [t.listaId, t.listaNome])).entries()]
  return (
    <>
      <div className="flex flex-wrap items-center gap-2"><BotaoNovaTarefa /><span className="ml-auto text-muted">{arvore.length} {arvore.length === 1 ? 'tarefa' : 'tarefas'}</span></div>
      {listas.length === 0 && <Cartao><Vazio titulo="Sem tarefas" texto="As tarefas com este cliente aparecem aqui, separadas pela lista em que estão." /></Cartao>}
      {listas.map(([listaId, nome]) => {
        const daLista = arvore.filter((t) => t.listaId === listaId)
        return (
          <Secao key={listaId} titulo={nome} descricao={`${daLista.length} ${daLista.length === 1 ? 'tarefa' : 'tarefas'}`} acoes={<Link href={`/listas/${listaId}`} className="botao botao-mini">Abrir lista</Link>}>
            <VisaoLista grupos={CATEGORIAS.map((c) => ({ ...c, id: `${listaId}-${c.id}`, tarefas: daLista.filter((t) => categoria(t) === c.id) })).filter((g) => g.tarefas.length)} ctx={ctx} euId={euId} />
          </Secao>
        )
      })}
    </>
  )
}

/** Os posts como aparecem na rede. As tarefas principais das listas de conteúdo que não são posts vêm numa lista embaixo. */
async function PostsDoCliente({ cliente, hoje, todos }: { cliente: ClienteDaPagina; hoje: string; todos: boolean }) {
  const { sb, tarefas, status } = await trabalhoDoCliente(cliente.id, hoje)
  const [{ total, posts }, hashtags, listas] = await Promise.all([
    previasDosPosts(sb, cliente.id, todos ? 1000 : POSTS_POR_VEZ),
    hashtagsDoCliente(sb, cliente.id, 'instagram').catch(() => []),
    sb.from('lists').select('id').eq('kind', 'conteudo').in('id', [...new Set(tarefas.map((t) => t.listaId))]).then((q) => new Set((q.data ?? []).map((l) => l.id))),
  ])
  const mostrados = new Set(posts.map((p) => p.tarefaId))
  const outras = (todos || total <= POSTS_POR_VEZ ? tarefas.filter((t) => !t.paiId && listas.has(t.listaId) && !mostrados.has(t.id)) : []).sort((a, b) => (b.prazo ?? '').localeCompare(a.prazo ?? ''))
  if (!total && !outras.length) return <Cartao><Vazio titulo="Sem posts" texto="Os posts das tarefas de conteúdo aparecem aqui." /></Cartao>
  return (
    <>
      {posts.length > 0 && (
        <div className="grid gap-3" style={grade('17rem')}>
          {posts.map((p) => (
            <div key={p.tarefaId} className="flex min-w-0 flex-col gap-2">
              <div className="flex items-center justify-between gap-2"><Etiqueta tom={TOM_APROVACAO[p.aprovacao]}>{ROTULO_APROVACAO[p.aprovacao]}</Etiqueta><Link href={`/tarefas/${p.tarefaId}`} className="botao botao-mini" aria-label={`Abrir ${p.titulo}`}>Abrir</Link></div>
              <PreviaPost
                cliente={cliente} formato={ROTULO_FORMATO[p.formato]} titulo={p.titulo} legenda={p.legenda} hashtags={p.formato === 'tiktok' ? [] : hashtags.filter((h) => !p.legenda.toLowerCase().includes(h.toLowerCase()))} midia={p.midia ?? undefined}
                previsto={p.publicadoEm ? `Publicado em ${diaEHora.format(new Date(p.publicadoEm))}` : p.em ? `Previsto para ${diaEHora.format(new Date(p.em))}` : p.prazo ? `Previsto para ${diaMes(p.prazo)}` : null}
              />
            </div>
          ))}
        </div>
      )}
      {total > posts.length && <Link href={`/clientes/${cliente.id}?aba=posts&todos=1`} scroll={false} className="botao self-center">Mostrar todos ({total})</Link>}
      {outras.length > 0 && (
        <Cartao titulo="Tarefas de conteúdo sem post">
          <ul className="divide-y divide-line">
            {outras.map((t) => {
              const s = status(t)
              return (
                <li key={t.id} className="flex items-center gap-2 py-1.5">
                  <Link href={`/tarefas/${t.id}`} className="min-w-0 flex-1 truncate hover:text-link">{t.titulo}</Link>
                  <span className="text-xs text-faint max-sm:hidden">{t.listaNome}</span>
                  {s && <PilulaStatus nome={s.nome} cor={s.cor} categoria={s.categoria} />}
                  <span className="tabular-nums text-muted">{diaMes(t.prazo)}</span>
                </li>
              )
            })}
          </ul>
        </Cartao>
      )}
    </>
  )
}

async function ArquivosDoCliente({ clienteId }: { clienteId: string }) {
  const arquivos = (await listarDocumentos(await criarClienteServidor()).catch(() => null))?.filter((d) => d.clienteId === clienteId && !d.arquivadoEm)
  return (
    <Cartao titulo="Arquivos" acao={<Link href="/documentos" className="text-xs text-link hover:underline">Abrir Documentos</Link>}>
      {!arquivos ? <p role="alert" className="text-bad">Não foi possível carregar os documentos. Recarregue a página.</p> : arquivos.length === 0 ? <Vazio titulo="Sem arquivos" texto="Os documentos ligados a este cliente aparecem aqui." /> : (
        <ul className="divide-y divide-line">
          {arquivos.map((d) => (
            <li key={d.id} className="flex items-center gap-2 py-1.5">
              {d.icone ? <span aria-hidden="true" className="w-[15px] shrink-0 text-center">{d.icone}</span> : <FileText size={15} aria-hidden="true" className="shrink-0 text-faint" />}
              <Link href={`/documentos/${d.id}`} className="min-w-0 flex-1 truncate hover:text-link">{d.titulo}</Link>
              <span className="text-xs text-faint max-sm:hidden">{d.donoNome}</span>
              <span className="text-xs text-faint tabular-nums">{new Date(d.atualizadoEm).toLocaleDateString('pt-BR', { timeZone: 'America/Belem', day: '2-digit', month: '2-digit' })}</span>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  )
}

/** Tudo o que foi construído na aba Estratégia, reunido e só para leitura (edita-se lá). */
async function EstrategiaDoCliente({ clienteId }: { clienteId: string }) {
  const est = await estrategiaDoCliente(await criarClienteServidor(), clienteId)
  const total = Math.round((METODOS.reduce((s, m) => s + preenchimento(m.id, est[m.id]), 0) / METODOS.length) * 100)
  const comecadas = METODOS.filter((m) => preenchimento(m.id, est[m.id]) > 0).length
  return (
    <>
      <Cartao className="max-w-4xl">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">{total}% preenchido</span>
          <span className="text-xs text-muted">{comecadas} de {METODOS.length} partes começadas</span>
        </div>
        <Progresso valor={total} rotulo="Estratégia preenchida" />
      </Cartao>
      <nav aria-label="Partes da estratégia" className="flex flex-wrap items-center gap-2">
        {METODOS.map((m) => <a key={m.id} href={`#est-${m.id}`} className="botao botao-mini">{m.curto} <span className="text-muted">{Math.round(preenchimento(m.id, est[m.id]) * 100)}%</span></a>)}
      </nav>
      {METODOS.map((m) => (
        <div key={m.id} id={`est-${m.id}`} className="scroll-mt-3">
          <Secao titulo={m.rotulo} acoes={<Link href={`/estrategia?secao=${m.id}&cliente=${clienteId}`} className="botao botao-mini">{preenchimento(m.id, est[m.id]) > 0 ? 'Editar' : 'Começar'}</Link>}>
            {preenchimento(m.id, est[m.id]) > 0 || est[m.id].marcados.length ? (
              <QuadroEstrategia metodo={m.id} clienteId={clienteId} inicial={est[m.id]} leitura />
            ) : (
              <Cartao className="text-muted">Ainda não preenchido. Esta parte aparece aqui quando for preenchida.</Cartao>
            )}
          </Secao>
        </div>
      ))}
    </>
  )
}

async function AcessosDoCliente({ cliente, podeGerir }: { cliente: ClienteDaPagina; podeGerir: boolean }) {
  const slug = cliente.interno ? null : await linkDoCliente(await criarClienteServidor(), cliente.id)
  if (!slug) return <Cartao><Vazio titulo="Sem link do cliente" texto={cliente.interno ? 'O cliente interno não tem link de acesso.' : 'Este cliente ainda não tem um link de acesso.'} /></Cartao>
  const cabecalhos = await headers()
  const origem = `${cabecalhos.get('x-forwarded-proto') ?? 'https'}://${cabecalhos.get('host') ?? 'app.gruposrv.com.br'}`
  return (
    <Cartao titulo="Link do cliente" className="max-w-3xl">
      <p className="mb-3 text-muted">Sem login: o cliente aprova os posts e vê anúncios e documentos por este link.</p>
      <LinkDoCliente clienteId={cliente.id} url={`${origem}/cliente/${slug}`} podeGerir={podeGerir} />
    </Cartao>
  )
}

async function CarregarHashtags({ clienteId }: { clienteId: string }) {
  return <HashtagsCliente key={clienteId} clienteId={clienteId} iniciais={{ instagram: (await hashtagsDoCliente(await criarClienteServidor(), clienteId, 'instagram')).join(' ') }} />
}

async function CadastroDoCliente({ cliente, podeGerir, admin, imagens }: { cliente: ClienteDaPagina; podeGerir: boolean; admin: boolean; imagens: ReactNode }) {
  const sb = await criarClienteServidor()
  const [campos, valores] = await Promise.all([listarCamposCliente(sb), valoresDosClientes(sb)])
  return (
    <div className="flex max-w-3xl flex-col gap-3">
      <Cartao titulo="Dados de cadastro"><FormCliente key={cliente.id} acao={editarCliente.bind(null, cliente.id)} cliente={cliente} podeEditar={podeGerir} /></Cartao>
      <Cartao titulo="Dados do cliente">
        <p className="mb-3 text-xs text-muted">Campos criados pela agência. Os marcados aparecem no cartão da galeria.</p>
        <CamposCliente key={cliente.id} clienteId={cliente.id} campos={campos} valores={valores[cliente.id] ?? {}} podeEditar={podeGerir} />
      </Cartao>
      {podeGerir && <Cartao titulo="Capa e logo"><div className="flex flex-wrap items-center gap-2">{imagens}</div></Cartao>}
      {admin && !cliente.interno && <ExcluirCliente clienteId={cliente.id} nome={cliente.nome} />}
    </div>
  )
}

function RelatorioDoCliente({ cliente, hoje, podeGerir, periodo, base }: { cliente: ClienteDaPagina; hoje: string; podeGerir: boolean; periodo: ReturnType<typeof lerPeriodo>; base: string }) {
  const espera = (titulo: string) => <Cartao titulo={titulo} semRecuo><LinhasCarregando /></Cartao>
  const temFonte = !cliente.interno && (cliente.metaPaginaId || cliente.metaContaId || cliente.googleAdsId)
  // O período é um só para a aba inteira: fica na barra, e não repetido em cada parte.
  return (
    <>
      <div className="flex flex-wrap items-center gap-2"><SeletorPeriodo base={base} periodo={periodo} hoje={hoje} /></div>
      {!cliente.interno && (
        <Cartao titulo="Relatório para o cliente">
          <p className="mb-3 text-muted">Gera um link com os números do período (anúncios, Instagram e Google) e o texto pronto para o WhatsApp.</p>
          <EnviarRelatorio clienteId={cliente.id} hoje={hoje} temWhatsapp={!!cliente.whatsapp} />
          <Suspense fallback={null}><RelatoriosGerados clienteId={cliente.id} whatsapp={cliente.whatsapp} /></Suspense>
        </Cartao>
      )}
      {temFonte && <Suspense fallback={espera('Relatório do cliente')}><CarregarRelatorio cliente={cliente} periodo={periodo} seletor={null} /></Suspense>}
      {cliente.metaContaId && <Suspense fallback={espera('Anúncios ativos')}><GaleriaAnuncios contaId={cliente.metaContaId} periodo={periodo} mostrarGasto seletor={null} /></Suspense>}
      {cliente.googleAdsId && <Suspense fallback={espera('Google Ads')}><GoogleAds contaId={cliente.googleAdsId} periodo={periodo} seletor={null} /></Suspense>}
      {!cliente.interno && <Suspense fallback={espera('Google Meu Negócio')}><GoogleNegocio clienteId={cliente.id} perfil={cliente.googlePerfil} perfilNome={cliente.googlePerfilNome} periodo={periodo} seletor={null} podeGerir={podeGerir} /></Suspense>}
      {cliente.interno && <Cartao><Vazio titulo="Sem relatório" texto="O cliente interno não tem relatório próprio." /></Cartao>}
    </>
  )
}

/** Os últimos relatórios gerados (inclusive os automáticos do dia 1), com o WhatsApp e o link. */
async function RelatoriosGerados({ clienteId, whatsapp }: { clienteId: string; whatsapp: string | null }) {
  const lista = await relatoriosDoCliente(await criarClienteServidor(), { id: clienteId, whatsapp })
  if (!lista.length) return null
  return (
    <div className="mt-3 border-t border-line pt-3">
      <h3 className="text-xs font-medium text-muted">Relatórios gerados</h3>
      <ul className="divide-y divide-line">
        {lista.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-2 py-1.5">
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 tabular-nums">
              {diaMes(r.de)} a {diaMes(r.ate)}
              {r.automatico && <Etiqueta>Automático</Etiqueta>}
              {r.desatualizado && <span title="Há uma versão mais nova do cálculo e da separação entre pago e orgânico. Gere novamente antes de enviar."><Etiqueta tom="aviso">Desatualizado</Etiqueta></span>}
              {r.revogado && <Etiqueta tom="erro">Revogado</Etiqueta>}
              {r.avisos.length > 0 && <span title={r.avisos.join('\n')}><Etiqueta tom="aviso" icone={TriangleAlert}>{r.avisos.length} {r.avisos.length === 1 ? 'aviso' : 'avisos'}</Etiqueta></span>}
            </span>
            <span className="text-xs text-faint tabular-nums">{new Date(r.em).toLocaleDateString('pt-BR', { timeZone: 'America/Belem' })}</span>
            {!r.revogado && <a className="botao botao-mini" href={r.whatsapp ?? `https://wa.me/?text=${encodeURIComponent(r.texto)}`} target="_blank" rel="noreferrer" title={r.whatsapp ? 'Para o WhatsApp do cadastro' : 'Sem WhatsApp no cadastro: escolha o contato'}><MessageCircle aria-hidden="true" /> WhatsApp</a>}
            <a className="botao botao-mini" href={r.url} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" /> Abrir</a>
            {!r.revogado && <a className="botao botao-mini" href={`${r.url}?imprimir=1`} target="_blank" rel="noreferrer" title="Abre o relatório já na impressão: escolha Salvar como PDF">PDF</a>}
          </li>
        ))}
      </ul>
    </div>
  )
}
