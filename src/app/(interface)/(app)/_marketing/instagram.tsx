// Instagram orgânico de um cliente no desenho novo: usado em Insights e em Performance › Orgânico.
import { Grid } from '@/components/blocks'
import { Card } from '@/components/ui/states'
import { NomeCliente } from '@/componentes/NomeCliente'
import { somarDias } from '@/dominio/agenda'
import { analisarOrganico, metricasOrganicas, porFormato, saudeDaConta, separarSeguidores, tomEngajamento } from '@/dominio/insights'
import { dataDeHoje } from '@/dominio/filtros'
import { diasDoPeriodo, rotuloPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import type { Cliente } from '@/servicos/clientes-plataforma'
import { instagramDoCliente, publicoDoCliente } from '@/servicos/insights-instagram'
import { seguidoresPagosNoPeriodo } from '@/servicos/meta-anuncios'
import { cliquesLinkBioNoPeriodo } from '@/servicos/performance'
import { Alerta, BlocoAnalise, FunilOrganico, Numeros } from './blocos'
import { Barras, Grafico, Tabela } from './interativos'
import { RelatorioInstagram } from './instagram-relatorio'
import { Logo } from './pecas'

const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
const diaLocal = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Belem' })
const inteiro = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
const curto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
/** Variação contra o período anterior; sem base de comparação, sem linha. */
function variacao(atual: number, anterior: number | undefined) {
  if (!anterior || anterior <= 0) return {}
  const d = ((atual - anterior) / anterior) * 100
  return { tom: d < 0 ? ('ruim' as const) : ('bom' as const), rotuloTom: `${pct(Math.abs(d))} ${d < 0 ? 'abaixo' : 'acima'}` }
}

export async function DetalheInstagram({ cliente, periodo, novo }: { cliente: Cliente; periodo: PeriodoAnuncios; /** Desenho novo (Insights). */ novo?: boolean }) {
  const [ig, cliquesLinkBio, seguidoresPagos] = await Promise.all([instagramDoCliente(cliente.metaPaginaId!, periodo, true), criarClienteServidor().then((sb) => cliquesLinkBioNoPeriodo(sb, cliente.id, periodo.de, periodo.ate)), seguidoresPagosNoPeriodo(cliente.metaContaId, periodo)])
  const dias = diasDoPeriodo(periodo)
  const fimAnterior = somarDias(periodo.de, -1)
  if ('erro' in ig) return <Alerta erro>{ig.erro}</Alerta>
  const previo = await instagramDoCliente(cliente.metaPaginaId!, { de: somarDias(fimAnterior, -(dias.length - 1)), ate: fimAnterior }, false)
  const ant = 'erro' in previo ? undefined : previo
  const cliquesAntes = novo ? await criarClienteServidor().then((sb) => cliquesLinkBioNoPeriodo(sb, cliente.id, somarDias(fimAnterior, -(dias.length - 1)), fimAnterior)) : null
  const publico = novo ? await publicoDoCliente(cliente.metaPaginaId!) : null
  // Só dá para saber quantos seguidores havia no começo se o período chega até ontem ou hoje.
  const seguidoresAntes = periodo.ate >= somarDias(dataDeHoje(new Date()), -1) ? ig.seguidores - ig.novosSeguidores : null
  const org = metricasOrganicas(ig)
  const saude = saudeDaConta(ig, dias.length)
  const seg = seguidoresPagos === undefined ? null : separarSeguidores({ ganhos: ig.seguidoresGanhos, perdidos: ig.seguidoresPerdidos, pagos: seguidoresPagos })
  const porDia = (lista?: { dia: string; valor: number }[]) => {
    if (!lista?.length) return null
    const m = new Map(lista.map((d) => [d.dia, d.valor]))
    return dias.map((d) => m.get(d) ?? 0)
  }
  const posts = new Map<string, number>()
  for (const p of ig.posts) { const d = diaLocal.format(new Date(p.em)); posts.set(d, (posts.get(d) ?? 0) + 1) }
  const graficos = ([
    ['Alcance por dia', porDia(ig.alcancePorDia), 'line'],
    ['Contas engajadas por dia', porDia(ig.seriesPorDia?.contasEngajadas), 'bar'],
    ['Visualizações por dia', porDia(ig.seriesPorDia?.visualizacoes), 'line'],
    ['Novos seguidores por dia', porDia(ig.seriesPorDia?.novosSeguidores), 'bar'],
    ['Posts por dia', dias.map((d) => posts.get(d) ?? 0), 'bar'],
  ] as const).filter(([, valores]) => valores)
  const formatos = porFormato(ig.posts)
  const melhores = [...ig.posts].sort((a, b) => b.alcance - a.alcance).slice(0, 5)
  const base = ig.seguidores - ig.novosSeguidores
  if (novo) {
    const maiores = [...ig.posts].sort((a, b) => b.alcance - a.alcance).slice(0, 6)
    return (
      <RelatorioInstagram cliente={cliente} periodo={periodo} ig={ig} ant={ant} org={org} seg={seg} formatos={formatos} graficos={graficos.map(([titulo, valores, tipo]) => ({ titulo, tipo, valores: valores! }))} rotulos={dias.map(curto)}
        publico={publico} seguidoresAntes={seguidoresAntes} cliques={cliquesLinkBio} cliquesAntes={cliquesAntes} saude={saude ? saude.nota : null} >
        {maiores.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-semibold">Publicações com mais alcance</h2>
            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(26rem, 100%), 1fr))' }}>
              {maiores.map((p) => (
                <article key={p.id} className="flex flex-wrap gap-4 rounded-3xl bg-surface p-4 shadow-[0_10px_30px_rgb(20_20_35/0.07)]">
                  <a href={p.link} target="_blank" rel="noreferrer" aria-label="Abrir no Instagram" className="h-40 w-28 shrink-0 overflow-hidden rounded-2xl bg-subtle">
                    {/* eslint-disable-next-line @next/next/no-img-element -- imagem do CDN da Meta */}
                    {p.imagem && <img src={p.imagem} alt="" loading="lazy" className="h-full w-full object-cover" />}
                  </a>
                  <div className="flex min-w-52 flex-1 flex-col gap-2">
                    <div className="flex items-center gap-2"><Logo rede="instagram" tamanho={28} /><span className="min-w-0 flex-1"><a href={p.link} target="_blank" rel="noreferrer" className="block truncate font-semibold hover:text-link">{p.legenda.split('\n')[0] || `${p.formato} sem legenda`}</a><span className="text-xs text-muted">{p.formato} · {curto(diaLocal.format(new Date(p.em)))}{p.alcance ? ` · ${pct((p.interacoes / p.alcance) * 100)} de engajamento` : ''}</span></span></div>
                    <dl className="grid grid-cols-3 gap-2">
                      {([['Alcance', p.alcance], ['Visualizações', p.visualizacoes], ['Curtidas', p.curtidas], ['Comentários', p.comentarios], ['Envios', p.compartilhamentos], ['Salvos', p.salvamentos]] as const).map(([k, v]) => <div key={k} className="rounded-2xl bg-subtle px-2.5 py-2"><dt className="truncate text-xs text-muted">{k}</dt><dd className="font-bold tabular-nums">{inteiro(v)}</dd></div>)}
                    </dl>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </RelatorioInstagram>
    )
  }
  return (
    <>
      <p className="text-xs text-muted"><NomeCliente nome={cliente.nome} href={`/clientes/${cliente.id}`} /> · @{ig.usuario} · {rotuloPeriodo(periodo)}</p>
      <Numeros itens={[
        { rotulo: 'Alcance', valor: inteiro(ig.alcance), ...variacao(ig.alcance, ant?.alcance), extra: 'inclui anúncios' },
        { rotulo: 'Interações', valor: inteiro(ig.interacoes), ...variacao(ig.interacoes, ant?.interacoes) },
        { rotulo: 'Contas engajadas', valor: inteiro(ig.contasEngajadas), ...variacao(ig.contasEngajadas, ant?.contasEngajadas) },
        { rotulo: 'Visualizações', valor: inteiro(ig.visualizacoes), ...variacao(ig.visualizacoes, ant?.visualizacoes) },
        { rotulo: 'Seguidores', valor: inteiro(ig.seguidores), extra: base > 0 && ig.novosSeguidores ? `${pct((ig.novosSeguidores / base) * 100)} no período` : undefined },
        { rotulo: 'Novos seguidores', valor: inteiro(ig.novosSeguidores), ...variacao(ig.novosSeguidores, ant?.novosSeguidores), extra: 'saldo no período' },
        { rotulo: 'Toques no perfil', valor: inteiro(ig.cliquesPerfil), ...variacao(ig.cliquesPerfil, ant?.cliquesPerfil), extra: 'ligar, rota e e-mail' },
        { rotulo: 'Posts publicados', valor: String(ig.posts.length), ...variacao(ig.posts.length, ant?.posts.length) },
        { rotulo: 'Cliques no link', valor: cliquesLinkBio === null ? '—' : inteiro(cliquesLinkBio), extra: cliquesLinkBio === null ? 'sem link rastreado na bio' : 'pelo link da plataforma' },
        { rotulo: 'Saúde da conta', valor: saude ? String(saude.nota) : '—', extra: `de 0 a 100 · ${dias.length} dias` },
      ]} />
      <Grid min="24rem">
        {graficos.map(([titulo, valores, tipo]) => <Card key={titulo} title={titulo}><Grafico titulo={titulo} tipo={tipo} rotulos={dias.map(curto)} series={[{ name: titulo.replace(' por dia', ''), values: valores! }]} /></Card>)}
        {formatos.length > 0 && <Card title="Por formato">
          <Tabela rotulo="Desempenho por formato (média por post)" cabecalho={['Formato', 'Posts', 'Alcance médio', 'Interações médias', 'Engajamento']} linhas={formatos.map((f) => ({ id: f.formato, ordem: [f.formato, f.posts, f.alcance, f.interacoes, f.engajamento], celulas: [f.formato, f.posts, inteiro(f.alcance), inteiro(f.interacoes), <span key="e" className={{ bom: 'text-ok', atencao: 'text-warn', ruim: 'text-bad', neutro: '' }[tomEngajamento(f.engajamento)]}>{pct(f.engajamento)}</span>] }))} />
        </Card>}
        <Card title="Como as pessoas interagem">
          <p className="mb-2 text-xs text-muted">{inteiro(org.interacoes)} interações nos posts do período</p>
          <Barras linhas={[{ label: 'Curtidas', value: org.curtidas }, { label: 'Comentários', value: org.comentarios }, { label: 'Compartilhamentos', value: org.compartilhamentos }, { label: 'Salvamentos', value: org.salvamentos }]} />
        </Card>
        {seg && <Card title="Seguidores ganhos no período">
          <p className="mb-2 text-2xl font-semibold tabular-nums">{inteiro(seg.ganhos)}</p>
          <dl className="flex flex-col gap-1">{([['Pelos anúncios', seg.pagos], ['Orgânicos', seg.organicos], ['Deixaram de seguir', seg.perdidos]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-2"><dt className="text-muted">{k}</dt><dd className="font-semibold tabular-nums">{v === null ? 'sem dado dos anúncios' : inteiro(v)}</dd></div>)}</dl>
          <p className="mt-2 text-xs text-faint">Saldo do período: {seg.saldo >= 0 ? '+' : ''}{inteiro(seg.saldo)}</p>
        </Card>}
        <Card title="Funil do orgânico"><FunilOrganico ig={ig} cliquesLinkBio={cliquesLinkBio} /></Card>
      </Grid>
      {melhores.length > 0 && <Card title="Posts de melhor desempenho">
        <Tabela rotulo="Posts de melhor desempenho" cabecalho={['Post', 'Formato', 'Alcance', 'Engajamento']} linhas={melhores.map((p) => {
          const titulo = p.legenda.split('\n')[0].slice(0, 80) || `${p.formato} sem legenda`
          const eng = p.alcance ? (p.interacoes / p.alcance) * 100 : null
          return { id: p.id, ordem: [titulo, p.formato, p.alcance, eng ?? -1], celulas: [<a key="l" href={p.link} target="_blank" rel="noreferrer" className="font-medium hover:text-link hover:underline">{titulo}</a>, p.formato, inteiro(p.alcance), eng === null ? '—' : pct(eng)] }
        })} />
      </Card>}
      <Card title="Insights e recomendações do orgânico"><BlocoAnalise analise={analisarOrganico(ig, dias.length)} /></Card>
      {periodo.atalho === 'hoje' && <p className="text-xs text-faint">Dados consultados agora no Instagram; a própria Meta pode levar alguns minutos para consolidar o dia.</p>}
    </>
  )
}
