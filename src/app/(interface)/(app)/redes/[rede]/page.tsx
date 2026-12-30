import '../../_marketing/cores-plataforma.css'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { Grid } from '@/components/blocks'
import { Chart } from '@/components/blocks/chart'
import { Card, EmptyState, Stat } from '@/components/ui/states'
import { somarDias } from '@/dominio/agenda'
import { ROTULO_FORMATO } from '@/dominio/conteudo'
import { dataDeHoje } from '@/dominio/filtros'
import { situacaoPublicacao } from '@/dominio/publicacao'
import { REDES, ligadaNoCliente, redePorSlug, type SlugRede } from '@/dominio/redes-sociais'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes, type Cliente } from '@/servicos/clientes-plataforma'
import { listarAgendamentos } from '@/servicos/conteudo'
import { metricasDoNegocio } from '@/servicos/google-agencia'
import { instagramDoCliente } from '@/servicos/insights-instagram'
import { BarraDaRede, BotaoIr, ClientesDaRede, Publicacoes } from '../pecas'

const numero = (n: number) => n.toLocaleString('pt-BR')
const rotulos = (dias: { dia: string }[]) => dias.map((d) => `${Number(d.dia.slice(8))}/${d.dia.slice(5, 7)}`)

/** Os quatro números e o gráfico dos últimos 25 dias do cliente nesta rede. */
async function Numeros({ rede, cliente }: { rede: SlugRede; cliente: Cliente }) {
  if (rede !== 'instagram' && rede !== 'gmn') return null
  if (!ligadaNoCliente(cliente, rede)) return <Card><p className="text-muted">{cliente.nome} ainda não tem esta rede conectada.</p></Card>
  const ate = dataDeHoje(new Date())
  const de = somarDias(ate, -24)
  let stats: [string, string][]
  let dias: { dia: string; valor: number }[]
  let nome: string
  if (rede === 'instagram') {
    const r = await instagramDoCliente(cliente.metaPaginaId!, { de, ate }, true)
    if ('erro' in r) return <Card><p className="text-bad">{r.erro}</p></Card>
    stats = [['Seguidores', numero(r.seguidores)], ['Alcance', numero(r.alcance)], ['Interações', numero(r.interacoes)], ['Toques nos links do perfil', numero(r.cliquesPerfil)]]
    dias = r.alcancePorDia
    nome = 'Alcance por dia'
  } else {
    const r = await metricasDoNegocio(cliente.googlePerfil!, de, ate)
    if ('erro' in r) return <Card><p className="text-bad">{r.erro}</p></Card>
    stats = [['Visualizações', numero(r.visualizacoes)], ['Ligações', numero(r.ligacoes)], ['Rotas', numero(r.rotas)], ['Nota média', r.avaliacoes?.notaMedia == null ? '—' : r.avaliacoes.notaMedia.toLocaleString('pt-BR', { maximumFractionDigits: 1 })]]
    dias = r.porDia.map((d) => ({ dia: d.dia, valor: d.visualizacoes }))
    nome = 'Visualizações por dia'
  }
  return (
    <>
      <Grid min="11rem">{stats.map(([r, v]) => <Stat key={r} label={r} value={v} />)}</Grid>
      {dias.length > 0 && <Card title="Últimos 25 dias"><Chart title={nome} type="bar" labels={rotulos(dias)} series={[{ name: nome, values: dias.map((d) => d.valor) }]} /></Card>}
    </>
  )
}

export default async function PaginaRede({ params, searchParams }: { params: Promise<{ rede: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirEquipe()
  const rede = redePorSlug((await params).rede)
  if (!rede) notFound()
  const sp = await searchParams
  const sb = await criarClienteServidor()
  const clientes = (await listarClientes(sb)).filter((c) => !c.interno && c.status !== 'encerrado')
  const escolhido = clientes.find((c) => c.id === sp.cliente) ?? null
  const agora = new Date()
  // Só o Instagram tem posts na fila de publicação (os outros alvos ainda não existem).
  const fila = escolhido && rede.slug === 'instagram' ? await listarAgendamentos(sb).catch(() => null) : null
  const posts = fila?.filter((a) => a.cliente?.id === escolhido?.id && (!a.alvos.length || a.alvos.includes('instagram'))).map((a) => {
    const quando = a.status === 'publicado' ? a.publicadoEm ?? a.em : a.em
    return {
      id: a.id,
      titulo: a.titulo,
      formato: ROTULO_FORMATO[a.formato],
      data: quando ? `${dataDeHoje(new Date(quando)).slice(8)}/${dataDeHoje(new Date(quando)).slice(5, 7)}` : '—',
      ordem: quando ?? '',
      situacao: situacaoPublicacao({ status: a.status, em: a.em, modo: a.modo, aprovacao: a.aprovacao }, agora),
      tom: a.status === 'publicado' ? ('ok' as const) : a.status === 'falhou' || a.aprovacao === 'ajuste' ? ('bad' as const) : a.modo === 'aprovacao' && a.aprovacao !== 'aprovado' ? ('warn' as const) : ('neutral' as const),
    }
  })
  // As telas que filtram por cliente já abrem no cliente escolhido.
  const comCliente = (href: string) => (escolhido && /^\/(insights|gmn|agendamentos|performance)/.test(href) ? `${href}${href.includes('?') ? '&' : '?'}cliente=${escolhido.id}` : href)
  const cartao = 'rounded-xl border border-line bg-surface p-3'
  return (
    <div data-estilo="novo" data-plataforma={rede.slug} className="flex flex-col gap-3">
      <div aria-hidden className="painel-topo h-2 rounded-full" />
      <BarraDaRede slug={rede.slug} nome={rede.nome} redes={[...REDES].sort((a, b) => Number(b.conectada) - Number(a.conectada)).map((r) => ({ slug: r.slug, nome: r.nome, conectada: r.conectada }))} />
      {!rede.conectada ? (
        <Card><EmptyState title={`${rede.nome}: em breve`} text={`Esta rede ainda não está disponível na plataforma. Previsto: ${rede.funcoes.map((f) => f.rotulo.toLowerCase()).join(', ')}.`} action={<Link href="/redes" className="font-medium text-link hover:underline">Ver as redes ativas</Link>} /></Card>
      ) : (
        <>
          <Grid min="14rem">
            {rede.funcoes.map((f) => {
              const corpo = <><span className="block font-semibold">{f.rotulo}</span><span className="text-xs text-muted">{f.descricao}</span></>
              return f.externo
                ? <a key={f.id} href={f.href} target="_blank" rel="noreferrer" className={`${cartao} hover:border-line-strong`}>{corpo}</a>
                : <Link key={f.id} href={comCliente(f.href ?? '/redes')} className={`${cartao} hover:border-line-strong`}>{corpo}</Link>
            })}
          </Grid>
          {!escolhido ? (
            <ClientesDaRede rede={rede.slug} conectavel={rede.conectada} clientes={clientes.map((c) => ({ id: c.id, nome: c.nome, on: ligadaNoCliente(c, rede.slug) }))} />
          ) : (
            <>
              <Suspense key={`${rede.slug}-${escolhido.id}`} fallback={<Card><p className="text-muted">Buscando os resultados…</p></Card>}>
                <Numeros rede={rede.slug} cliente={escolhido} />
              </Suspense>
              {rede.slug === 'gmn' && <BotaoIr para={`/gmn?cliente=${escolhido.id}`}>Perfil, mapa e prospecção</BotaoIr>}
              {rede.slug === 'blog' && <BotaoIr para="/editor-blog">Gerenciar o blog</BotaoIr>}
              {posts && <Publicacoes posts={posts} />}
            </>
          )}
        </>
      )}
    </div>
  )
}
