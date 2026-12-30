import { ChevronRight, PlugZap, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { Suspense } from 'react'
import { ConexaoGoogle } from '@/componentes/anuncios/ConexaoGoogle'
import { Criativos, Propostas } from '@/componentes/anuncios/ControleAnuncios'
import { GaleriaAnuncios } from '../_marketing/anuncios'
import { GoogleAds } from '../_marketing/google-ads'
import { Grid, Toolbar } from '@/components/blocks'
import { ClientSelect } from '@/components/shell/ClientSelect'
import { Card, EmptyState } from '@/components/ui/states'
import { Alerta, BlocoAnalise, FunilConversao } from '../_marketing/blocos'
import { MelhoresAnuncios } from '../_marketing/melhores-anuncios'
import { CartoesNumero, Logo } from '../_marketing/pecas'
import { somarDias } from '@/dominio/agenda'
import { Abas, Grafico, Periodo, Segmentos, Tabela } from '../_marketing/interativos'
import { analisarPago } from '@/dominio/insights'
import { lerAbaAnuncios, lerCanalAnuncios, resumirContasAnuncios, serieContasAnuncios, somarDisponiveis, urlAnuncios, type AbaAnuncios, type CanalAnuncios } from '@/dominio/central-anuncios'
import { podeGerirAnuncios } from '@/dominio/controle-anuncios'
import { dataDeHoje } from '@/dominio/filtros'
import { lerPeriodo, rotuloPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { urlLeitura } from '@/infra/r2'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { campanhasGoogleCentral, contaCentralAnuncios } from '@/servicos/central-anuncios'
import { listarClientes, type Cliente } from '@/servicos/clientes-plataforma'
import { estruturaMeta, historico, listarCriativos, propostasPendentes, type Proposta } from '@/servicos/controle-anuncios'
import { situacaoGoogle } from '@/servicos/google-agencia'
import { dadosDoCliente } from '@/servicos/relatorio-cliente'
import { CampanhasAnuncios, type ContaCampanhas } from './CampanhasAnuncios'
import { NovaCampanha } from './NovaCampanha'

export const maxDuration = 60
const reais = (n: number | null) => n === null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const numero = (n: number | null) => n === null ? '—' : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const data = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
const ABAS = [['visao', 'Visão geral'], ['campanhas', 'Campanhas'], ['criativos', 'Criativos'], ['aprovacoes', 'Aprovações']] as const
const AVISO_GOOGLE: Record<string, string> = { ok: 'Google da agência conectado.', cancelado: 'Conexão com o Google cancelada.', erro: 'Não foi possível conectar o Google. Tente de novo.', 'sem-config': 'A conexão do Google ainda não foi configurada. Fale com o administrador.' }

type Contexto = { clientes: Cliente[]; escolhido: Cliente | null; periodo: PeriodoAnuncios; canal: CanalAnuncios; aba: AbaAnuncios; googleConectado: boolean; podeGerir: boolean; propostas: Proposta[] }
const link = (ctx: Pick<Contexto, 'escolhido' | 'periodo' | 'canal'>, aba: AbaAnuncios, cliente = ctx.escolhido?.id) => urlAnuncios({ cliente, periodo: ctx.periodo, canal: ctx.canal, aba })

export default async function Anuncios({ searchParams }: PageProps<'/anuncios'>) {
  const eu = await exigirEquipe()
  const sp = await searchParams
  const hoje = dataDeHoje(new Date()), periodo = lerPeriodo(sp, hoje)
  const canal = lerCanalAnuncios(sp.canal), aba = lerAbaAnuncios(sp.aba)
  const sb = await criarClienteServidor()
  const [todos, google] = await Promise.all([listarClientes(sb), situacaoGoogle()])
  const ativos = todos.filter(c => !c.interno && c.status !== 'encerrado')
  const clientes = ativos.filter(c => c.metaContaId || c.googleAdsId)
  // A caixa seletora lista todos os clientes: sem conta de anúncios, a tela avisa em vez de mostrar o panorama.
  const escolhido = ativos.find(c => c.id === sp.cliente) ?? null
  const propostas = (await propostasPendentes(sb, escolhido?.id)).filter(p => canal === 'todos' || p.plataforma === canal)
  const ctx: Contexto = { clientes: escolhido ? clientes.filter(c => c.id === escolhido.id) : clientes, escolhido, periodo, canal, aba, googleConectado: google.conectado, podeGerir: podeGerirAnuncios(eu.papel), propostas }
  const aviso = typeof sp.google === 'string' ? AVISO_GOOGLE[sp.google] : undefined
  const base = urlAnuncios({ cliente: escolhido?.id, periodo: { de: '', ate: '', atalho: 7 }, canal, aba })
  return <div data-estilo="novo" className="flex flex-col gap-3">
    <div data-barra><Toolbar>
      <span className="w-64 max-sm:w-full"><ClientSelect /></span>
      <Periodo key={`${periodo.de}:${periodo.ate}`} base={base} periodo={periodo} hoje={hoje} />
      <Segmentos rotulo="Plataforma de anúncios" atual={canal} itens={([['todos', 'Todas'], ['meta', 'Meta Ads'], ['google', 'Google Ads']] as const).map(([id, name]) => ({ id, name, mark: id === 'meta' ? <Logo rede="facebook" tamanho={16} /> : id === 'google' ? <Logo rede="google" tamanho={16} /> : undefined, href: urlAnuncios({ cliente: escolhido?.id, periodo, canal: id, aba }) }))} />
      <span className="ml-auto"><NovaCampanha key={escolhido?.id ?? 'todos'} clientes={clientes.map(c => ({ id: c.id, nome: c.nome }))} clienteInicial={escolhido?.id ?? null} /></span>
    </Toolbar></div>
    {aviso && <Alerta>{aviso}</Alerta>}
    <Abas rotulo="Seções de anúncios" atual={aba} itens={ABAS.map(([id, name]) => ({ id, name, count: id === 'aprovacoes' ? propostas.length : undefined, href: link(ctx, id) }))} />
    <Suspense key={`${escolhido?.id}:${periodo.de}:${periodo.ate}:${canal}:${aba}`} fallback={<Carregando />}><Resultados ctx={ctx} /></Suspense>
    <details className="rounded-xl border border-line bg-surface p-3">
      <summary className="flex cursor-pointer items-center gap-2"><PlugZap size={15} aria-hidden className={google.conectado ? 'text-ok' : 'text-muted'} />{google.conectado ? 'Google da agência conectado' : 'Conectar Google da agência'}<span className="ml-auto flex items-center text-xs text-muted">Gerenciar conexão<ChevronRight size={13} aria-hidden /></span></summary>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-muted">
        <p>{google.conectado ? <>Conectado como <strong>{google.email || 'conta Google'}</strong>.</> : 'Conecte a conta da agência para acessar o Google Ads e os perfis do Meu Negócio.'}</p>
        {google.conectado && !google.adsPronto && <p>O Google Ads ainda precisa da configuração da MCC. Fale com o administrador.</p>}
        {eu.papel === 'admin' ? <ConexaoGoogle email={google.conectado ? google.email || 'conta Google' : null} /> : <p>A conexão é gerenciada pelo administrador.</p>}
      </div>
    </details>
    <p className="flex flex-wrap items-center gap-1.5 text-xs text-faint"><ShieldCheck size={13} aria-hidden />Alterações e aprovações ficam registradas na plataforma. Período: {data(periodo.de)} a {data(periodo.ate)} · horário de Belém.</p>
  </div>
}

function Carregando() {
  return <Card><p role="status" className="py-6 text-center text-muted">Consultando resultados nas contas de anúncios…</p></Card>
}

function carregarContas(ctx: Contexto) {
  return Promise.all(ctx.clientes.map(c => contaCentralAnuncios(c.id, c.nome, c.metaContaId, c.googleAdsId, ctx.periodo.de, ctx.periodo.ate, ctx.googleConectado, ctx.canal)))
}

function Resultados({ ctx }: { ctx: Contexto }) {
  if (ctx.escolhido && !ctx.clientes.length && ctx.aba !== 'aprovacoes') return <Card><EmptyState title="Sem conta de anúncios" text={`${ctx.escolhido.nome} não tem conta Meta nem Google Ads no cadastro. Vincule na página do cliente.`} action={<Link className="text-link hover:underline" href={`/clientes/${ctx.escolhido.id}`}>Abrir o cliente</Link>} /></Card>
  return <Suspense fallback={<Carregando />}>
    {ctx.aba === 'visao' ? <VisaoGeral ctx={ctx} /> : ctx.aba === 'campanhas' ? <ControleCampanhas ctx={ctx} /> : ctx.aba === 'criativos' ? <Bibliotecas ctx={ctx} /> : <Aprovacoes ctx={ctx} />}
  </Suspense>
}

function Aprovacoes({ ctx, resumo }: { ctx: Contexto; resumo?: boolean }) {
  const n = ctx.propostas.length
  return <Card title={resumo ? 'Aguardando sua decisão' : 'Aprovações'}>
    <p className="mb-2 text-xs text-muted">{resumo ? `${n} ${n === 1 ? 'solicitação pendente' : 'solicitações pendentes'}` : 'Revise antes de ativar campanhas ou alterar orçamentos pela IA.'}</p>
    {n ? <Propostas propostas={resumo ? ctx.propostas.slice(0, 2) : ctx.propostas} podeGerir={ctx.podeGerir} mostrarCliente={!ctx.escolhido} /> : <p className="py-2 text-muted">Tudo revisado por aqui. Nenhuma solicitação pendente para este filtro.</p>}
    {resumo && <Link className="mt-2 inline-block text-xs font-medium text-link hover:underline" href={link(ctx, 'aprovacoes')} scroll={false} prefetch={false}>{n ? 'Revisar solicitações' : 'Ver aprovações'}</Link>}
  </Card>
}

async function VisaoGeral({ ctx }: { ctx: Contexto }) {
  // Comparação com o período anterior (mesmo número de dias): só com um cliente escolhido, para não dobrar as consultas do panorama.
  const dias = serieContasAnuncios([], ctx.periodo).length
  const ate = somarDias(ctx.periodo.de, -1)
  const periodoAnterior: PeriodoAnuncios = { de: somarDias(ate, -(dias - 1)), ate, atalho: null }
  const [contas, contasAntes] = await Promise.all([carregarContas(ctx), ctx.escolhido ? carregarContas({ ...ctx, periodo: periodoAnterior }).catch(() => null) : null])
  const antes = contasAntes && !resumirContasAnuncios(contasAntes).erros.length ? resumirContasAnuncios(contasAntes) : null
  const serieAntes = contasAntes && antes ? serieContasAnuncios(contasAntes, periodoAnterior) : null
  /** Etiqueta de variação; em custo, cair é bom. */
  const variou = (agora: number | null, era: number | null | undefined, menorEhMelhor = false) => {
    if (agora === null || !era) return {}
    const d = ((agora - era) / era) * 100
    return { delta: `${d < 0 ? '-' : '+'}${Math.abs(d).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`, bom: menorEhMelhor ? d <= 0 : d >= 0 }
  }
  const t = resumirContasAnuncios(contas), serie = serieContasAnuncios(contas, ctx.periodo)
  const ordenadas = [...contas].sort((a, b) => (somarDisponiveis([b.meta?.gasto, b.google?.gasto]) ?? 0) - (somarDisponiveis([a.meta?.gasto, a.google?.gasto]) ?? 0))
  const meta = ctx.canal !== 'google', google = ctx.canal !== 'meta'
  return <>
    <CartoesNumero itens={[
      { rotulo: 'Investimento no período', valor: reais(t.gasto), destaque: true, serie: t.gasto !== null ? serie.map(d => (meta ? d.meta ?? 0 : 0) + (google ? d.google ?? 0 : 0)) : null },
      { rotulo: 'Leads Meta', valor: numero(t.leads), ...variou(t.leads, antes?.leads), extra: ctx.canal === 'google' ? 'Selecione Meta para consultar' : 'Conversas e formulários' },
      { rotulo: 'Conversões Google', valor: numero(t.conversoes), ...variou(t.conversoes, antes?.conversoes), extra: ctx.canal === 'meta' ? 'Selecione Google para consultar' : 'Ações no Google Ads' },
      { rotulo: 'Custo por contato', valor: reais(t.cpl), ...variou(t.cpl, antes?.cpl, true), extra: 'leads Meta de captação' },
      { rotulo: 'Campanhas ativas', valor: numero(t.ativas), extra: t.pausadas !== null ? `${numero(t.pausadas)} pausadas · status atual` : 'Status indisponível' },
    ]} />
    {serieAntes && t.gasto !== null && <Card title="Evolução do investimento">
      <Grafico titulo="Investimento: este período e o anterior" unidade="reais" rotulos={serie.map(d => data(d.dia).slice(0, 5))} series={[
        { name: 'Este período', values: serie.map(d => (meta ? d.meta ?? 0 : 0) + (google ? d.google ?? 0 : 0)) },
        { name: 'Período anterior', values: serieAntes.map(d => (meta ? d.meta ?? 0 : 0) + (google ? d.google ?? 0 : 0)) },
      ]} />
    </Card>}
    {t.erros.length > 0 && <Alerta><details><summary className="cursor-pointer">Alguns dados não puderam ser carregados. Os totais disponíveis podem estar parciais.</summary><ul>{t.erros.map((erro, i) => <li key={i}>{erro}</li>)}</ul></details></Alerta>}
    <Grid min="24rem">
      <Card title="Investimento por dia">
        {t.gasto !== null ? <Grafico titulo="Investimento por dia" tipo="bar" unidade="reais" rotulos={serie.map(d => data(d.dia).slice(0, 5))} series={[...(meta ? [{ name: 'Meta', values: serie.map(d => d.meta) }] : []), ...(google ? [{ name: 'Google Ads', values: serie.map(d => d.google) }] : [])]} /> : <p className="py-6 text-center text-muted">Sem dados de investimento para este filtro.</p>}
      </Card>
      <Card title="Investimento por plataforma">
        <ul className="flex flex-col gap-4">
          {[...(meta ? [{ nome: 'Meta Ads', valor: t.meta ?? 0, logos: ['facebook', 'instagram'] as const }] : []), ...(google ? [{ nome: 'Google Ads', valor: t.google ?? 0, logos: ['google'] as const }] : [])].map((l) => <li key={l.nome} className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5">{l.logos.map((r) => <Logo key={r} rede={r} tamanho={20} />)}<span className="ml-1">{l.nome}</span><strong className="ml-auto tabular-nums">{reais(l.valor)}</strong></span>
            <span className="h-2 overflow-hidden rounded-full bg-subtle"><span className="block h-full rounded-full bg-action" style={{ width: `${Math.round((l.valor / Math.max(t.meta ?? 0, t.google ?? 0, 1)) * 100)}%` }} /></span>
          </li>)}
        </ul>
      </Card>
    </Grid>
    {ctx.escolhido?.metaContaId && ctx.canal !== 'google' && <Suspense fallback={null}><MelhoresAnuncios contaId={ctx.escolhido.metaContaId} periodo={ctx.periodo} /></Suspense>}
    <Aprovacoes ctx={ctx} resumo />
    <Card title={ctx.escolhido ? 'Resultados do cliente' : 'Resultados por cliente'} action={<Link className="text-xs font-medium text-link hover:underline" href={link(ctx, 'campanhas')} scroll={false} prefetch={false}>Ver campanhas</Link>}>
      {ordenadas.length ? <Tabela rotulo="Resultados por cliente" cabecalho={['Cliente', 'Investido', 'Leads Meta', 'Conv. Google', 'Campanhas ativas']} linhas={ordenadas.map(c => {
        const gasto = somarDisponiveis([c.meta?.gasto, c.google?.gasto]), ativas = somarDisponiveis([c.meta?.ativas, c.google?.ativas])
        return { id: c.id, ordem: [c.nome, gasto ?? 0, c.meta?.resultados ?? 0, c.google?.resultados ?? 0, ativas ?? 0], celulas: [
          <span key="c"><Link className="font-medium hover:text-link hover:underline" href={link(ctx, 'visao', c.id)} prefetch={false}>{c.nome}</Link><span className="block text-xs text-faint">{c.erros.length ? 'Dados parciais · confira os avisos' : [c.meta && 'Meta Ads', c.google && 'Google Ads'].filter(Boolean).join(' · ') || 'Sem conta neste canal'}</span></span>,
          reais(gasto), numero(c.meta?.resultados ?? null), numero(c.google?.resultados ?? null),
          <Link key="a" className="text-link hover:underline" href={link(ctx, 'campanhas', c.id)} prefetch={false} aria-label={`Ver campanhas de ${c.nome}`}>{numero(ativas)}</Link>,
        ] }
      })} /> : <EmptyState title="Nenhuma conta de anúncios cadastrada" text="Vincule a conta Meta ou Google Ads na página do cliente para acompanhar os resultados." action={<Link className="text-link hover:underline" href="/clientes">Ver clientes</Link>} />}
      <p className="mt-2 flex justify-between text-xs text-faint"><span>{contas.length} cliente{contas.length === 1 ? '' : 's'} no filtro</span><span>{numero(t.cliques)} cliques no período</span></p>
    </Card>
    {ctx.escolhido && <details className="rounded-xl border border-line bg-surface p-3"><summary className="cursor-pointer font-semibold">Funil, insights e recomendações</summary><Suspense fallback={<p className="py-4 text-muted">Analisando os resultados…</p>}><AnaliseCliente ctx={ctx} cliente={ctx.escolhido} /></Suspense></details>}
  </>
}

async function ControleCampanhas({ ctx }: { ctx: Contexto }) {
  const erros: string[] = []
  const contas: ContaCampanhas[] = await Promise.all(ctx.clientes.map(async c => {
    const [meta, google] = await Promise.all([
      c.metaContaId && ctx.canal !== 'google' ? estruturaMeta(c.metaContaId, ctx.periodo).catch((e: Error) => ({ erro: e.message })) : null,
      c.googleAdsId && ctx.googleConectado && ctx.canal !== 'meta' ? campanhasGoogleCentral(c.googleAdsId, ctx.periodo.de, ctx.periodo.ate) : null,
    ])
    if (meta && 'erro' in meta) erros.push(`${c.nome} · Meta: ${meta.erro}`)
    if (google && 'erro' in google) erros.push(`${c.nome} · Google: ${google.erro}`)
    return { id: c.id, nome: c.nome, meta: meta && !('erro' in meta) ? meta : [], google: google && !('erro' in google) ? google : [] }
  }))
  return <>{erros.length > 0 && <Alerta>{erros.map(e => <p key={e}>{e}</p>)}</Alerta>}<CampanhasAnuncios contas={contas} podeGerir={ctx.podeGerir} />{ctx.escolhido && <details className="rounded-xl border border-line bg-surface p-3"><summary className="cursor-pointer font-semibold">Histórico de alterações</summary><HistoricoCliente clienteId={ctx.escolhido.id} /></details>}</>
}

async function Bibliotecas({ ctx }: { ctx: Contexto }) {
  const clientes = ctx.canal === 'google' ? [] : ctx.clientes.filter(c => c.metaContaId)
  if (!clientes.length) return <Card><EmptyState title={ctx.canal === 'google' ? 'A biblioteca reúne os criativos da Meta' : 'Nenhuma conta Meta neste filtro'} text={ctx.canal === 'google' ? 'Selecione Meta ou Todas para consultar e enviar arquivos.' : 'Vincule uma conta de anúncios da Meta ao cliente para começar.'} /></Card>
  return <>{clientes.map(c => <Card key={c.id} title={`${c.nome} · biblioteca de criativos (Meta Ads)`}>
    <Suspense fallback={<p className="py-4 text-muted">Carregando arquivos…</p>}><BibliotecaCliente clienteId={c.id} /></Suspense>
    {ctx.escolhido && <details className="mt-3 border-t border-line pt-3"><summary className="cursor-pointer font-semibold">Anúncios ativos e desempenho</summary><Suspense fallback={<p className="py-4 text-muted">Buscando anúncios…</p>}><GaleriaAnuncios contaId={c.metaContaId!} periodo={ctx.periodo} mostrarGasto seletor={null} /></Suspense></details>}
  </Card>)}</>
}
async function BibliotecaCliente({ clienteId }: { clienteId: string }) {
  const lista = await listarCriativos(await criarClienteServidor(), clienteId)
  const criativos = await Promise.all(lista.map(async c => ({ id: c.id, nome: c.nome, tipo: c.tipo, url: await urlLeitura(c.chave) })))
  return <Criativos clienteId={clienteId} criativos={criativos} />
}
async function HistoricoCliente({ clienteId }: { clienteId: string }) {
  const itens = await historico(await criarClienteServidor(), clienteId)
  return itens.length ? <ul className="mt-2 divide-y divide-line">{itens.map(a => <li key={a.id} className="flex flex-wrap justify-between gap-2 py-1.5"><span><strong>{a.nome}</strong><span className="ml-2 text-xs text-muted">{a.plataforma === 'meta' ? 'Meta' : 'Google'} · {a.acao} · {a.por || 'Equipe'}{a.origem === 'ia' ? ' · IA' : ''}</span></span><span className="text-xs text-muted">{a.antes}{a.antes && a.depois ? ' → ' : ''}{a.depois} · {new Date(a.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Belem' })}</span></li>)}</ul> : <p className="py-3 text-muted">Nenhuma alteração registrada ainda.</p>
}
async function AnaliseCliente({ ctx, cliente }: { ctx: Contexto; cliente: Cliente }) {
  const d = await dadosDoCliente(cliente, ctx.periodo, ctx.googleConectado && ctx.canal !== 'meta', { organico: false })
  const anuncios = d.anuncios ?? []
  const pago = { meta: ctx.canal === 'google' ? null : d.pago.meta, google: ctx.canal === 'meta' ? null : d.pago.google }
  return <div className="mt-3 flex flex-col gap-4"><BlocoAnalise analise={analisarPago(pago)} />{ctx.canal !== 'google' && anuncios.length > 0 && <section><h3 className="mb-2 text-xs font-semibold">Funil Meta · anúncios ativos</h3><FunilConversao principal="lead ou mensagem" etapas={[{ rotulo: 'Impressões', valor: anuncios.reduce((s, a) => s + a.impressoes, 0) }, { rotulo: 'Cliques no link', valor: anuncios.reduce((s, a) => s + a.cliquesLink, 0) }, { rotulo: 'Leads e mensagens', valor: anuncios.reduce((s, a) => s + a.resultados, 0) }]} /></section>}{cliente.googleAdsId && ctx.googleConectado && ctx.canal !== 'meta' && <GoogleAds contaId={cliente.googleAdsId} periodo={ctx.periodo} seletor={null} />}<p className="text-xs text-muted">Período analisado: {rotuloPeriodo(ctx.periodo)}. <Link className="text-link hover:underline" href={`/clientes/${cliente.id}`}>Ver relatório do cliente</Link></p></div>
}
