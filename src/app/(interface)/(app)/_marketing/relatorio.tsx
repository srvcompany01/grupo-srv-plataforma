// Relatório do período na página do cliente, no desenho novo: tráfego pago, orgânico e os dois juntos.
import type { ReactNode } from 'react'
import { Grid } from '@/components/blocks'
import { Card } from '@/components/ui/states'
import { analisarCombinado, analisarOrganico, analisarPago, engajamentoOrganico, metricasOrganicas, porFormato, separarSeguidores, tomEngajamento, type Tom } from '@/dominio/insights'
import { diasDoPeriodo, rotuloPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import type { DadosDoCliente } from '@/servicos/relatorio-cliente'
import { Alerta, Aviso, BlocoAnalise, FunilOrganico, GraficoDiario, Numeros } from './blocos'
import { Tabela } from './interativos'
import { Secao } from './secao'

const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const inteiro = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
const decimal = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const pct = (n: number) => `${decimal(n)}%`
const diaLocal = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Belem' })
const COR_TOM: Record<Tom, string> = { bom: 'text-ok', atencao: 'text-warn', ruim: 'text-bad', neutro: '' }

export function RelatorioCliente({ dados, periodo, seletor, cliquesLinkBio, seguidoresPagos }: { dados: DadosDoCliente; periodo: PeriodoAnuncios; seletor: ReactNode; cliquesLinkBio: number | null; seguidoresPagos: number | null | undefined }) {
  const { ig, pago, pagoPorDia } = dados
  const dias = diasDoPeriodo(periodo)
  const total = (pago.meta?.gasto ?? 0) + (pago.google?.custo ?? 0)
  const pagoDia = new Map(pagoPorDia.map((d) => [d.dia, d]))
  const organico = ig ? metricasOrganicas(ig) : null
  const engajamento = ig ? engajamentoOrganico(ig) : null
  const alcancePosts = new Map<string, number>()
  for (const p of ig?.posts ?? []) {
    const dia = diaLocal.format(new Date(p.em))
    alcancePosts.set(dia, (alcancePosts.get(dia) ?? 0) + p.alcance)
  }
  const cliquesPagos = (pago.meta?.cliques ?? 0) + (pago.google?.cliques ?? 0)
  const formatos = ig ? porFormato(ig.posts) : []
  const melhores = ig ? [...ig.posts].sort((a, b) => b.interacoes - a.interacoes).slice(0, 6) : []
  const seg = !ig || seguidoresPagos === undefined ? null : separarSeguidores({ ganhos: ig.seguidoresGanhos, perdidos: ig.seguidoresPerdidos, pagos: seguidoresPagos })
  const comTom = (valor: number) => <span className={COR_TOM[tomEngajamento(valor)]}>{pct(valor)}</span>

  return (
    <Secao titulo="Relatório do período" descricao={`Tráfego pago, orgânico e os dois juntos · ${rotuloPeriodo(periodo)}`} acoes={seletor}>
      {dados.erros.map((e) => <Alerta key={e}>{e}</Alerta>)}

      <Secao titulo="Tráfego pago" descricao="Meta (Facebook e Instagram) e Google Ads">
        {(pago.meta || pago.google) && (
          <Numeros itens={[
            { rotulo: 'Investido', valor: reais.format(total) },
            { rotulo: 'Meta', valor: pago.meta ? reais.format(pago.meta.gasto) : '—', extra: pago.meta ? `${pago.meta.anuncios} anúncios ativos` : 'sem conta' },
            { rotulo: 'Google Ads', valor: pago.google ? reais.format(pago.google.custo) : '—', extra: pago.google ? `${pago.google.campanhas} campanhas` : 'sem conta' },
            { rotulo: 'Impressões (Meta)', valor: inteiro(pago.meta?.impressoes ?? 0) },
            { rotulo: 'Cliques', valor: inteiro(cliquesPagos), extra: pago.meta ? `CTR Meta ${pct(pago.meta.ctr)}` : undefined },
            { rotulo: 'Conversões (Google)', valor: pago.google ? decimal(pago.google.conversoes) : '—' },
          ]} />
        )}
        <Card title="Insights e recomendações do tráfego pago"><BlocoAnalise analise={analisarPago(pago)} /></Card>
      </Secao>

      <Secao titulo="Orgânico" descricao="Instagram no período">
        {ig ? (
          <>
            <Numeros itens={[
              { rotulo: 'Seguidores', valor: inteiro(ig.seguidores), extra: ig.novosSeguidores ? `${ig.novosSeguidores > 0 ? '+' : ''}${inteiro(ig.novosSeguidores)} no período` : undefined },
              { rotulo: 'Alcance dos posts', valor: inteiro(organico!.alcance) },
              { rotulo: 'Visualizações dos posts', valor: inteiro(organico!.visualizacoes) },
              { rotulo: 'Interações nos posts', valor: inteiro(organico!.interacoes), extra: engajamento === null ? 'sem posts no período' : `${pct(engajamento)} de engajamento` },
              { rotulo: 'Posts', valor: String(ig.posts.length), extra: `${decimal((ig.posts.length / Math.max(1, dias.length)) * 7)} por semana` },
              { rotulo: 'Cliques no link da bio', valor: cliquesLinkBio === null ? '—' : inteiro(cliquesLinkBio), extra: cliquesLinkBio === null ? 'sem link rastreado na bio' : 'pelo link da plataforma' },
              { rotulo: 'Toques no perfil', valor: inteiro(ig.cliquesPerfil), extra: 'ligar, rota e e-mail' },
            ]} />
            <Grid min="24rem">
              <Card title="Alcance dos posts por data"><GraficoDiario titulo="Posts orgânicos" dias={dias} series={[{ nome: 'Posts orgânicos', valores: dias.map((d) => alcancePosts.get(d) ?? 0) }]} formato={inteiro} tipo="barras" /></Card>
              {formatos.length > 0 && <Card title="Por formato">
                <Tabela rotulo="Desempenho por formato (média por post)" cabecalho={['Formato', 'Posts', 'Alcance médio', 'Interações médias', 'Engajamento']} linhas={formatos.map((f) => ({ id: f.formato, ordem: [f.formato, f.posts, f.alcance, f.interacoes, f.engajamento], celulas: [f.formato, f.posts, inteiro(f.alcance), inteiro(f.interacoes), comTom(f.engajamento)] }))} />
              </Card>}
              {seg && <Card title="Seguidores ganhos no período">
                <p className="mb-2 text-2xl font-semibold tabular-nums">{inteiro(seg.ganhos)}</p>
                <dl className="flex flex-col gap-1">{([['Pelos anúncios', seg.pagos], ['Orgânicos', seg.organicos], ['Deixaram de seguir', seg.perdidos]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-2"><dt className="text-muted">{k}</dt><dd className="font-semibold tabular-nums">{v === null ? 'sem dado dos anúncios' : inteiro(v)}</dd></div>)}</dl>
              </Card>}
              <Card title="Funil do orgânico"><FunilOrganico ig={ig} cliquesLinkBio={cliquesLinkBio} /></Card>
            </Grid>
            {melhores.length > 0 && <Card title="Melhores posts do período">
              <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                {melhores.map((p) => (
                  <li key={p.id} className="overflow-hidden rounded-lg border border-line bg-surface">
                    <a href={p.link} target="_blank" rel="noreferrer" className="block">
                      <div className="aspect-square bg-subtle">
                        {p.imagem && (
                          // eslint-disable-next-line @next/next/no-img-element -- imagem do CDN do Instagram (URL que expira)
                          <img src={p.imagem} alt="" className="h-full w-full object-cover" loading="lazy" />
                        )}
                      </div>
                      <div className="p-2">
                        <p className="text-xs text-muted">{p.formato} · {diaLocal.format(new Date(p.em)).split('-').reverse().slice(0, 2).join('/')}</p>
                        <p className="font-semibold tabular-nums">{inteiro(p.interacoes)} interações</p>
                        <p className="text-xs text-muted">{inteiro(p.alcance)} de alcance · {inteiro(p.salvamentos)} salvos</p>
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            </Card>}
            <Card title="Insights e recomendações do orgânico"><BlocoAnalise analise={analisarOrganico(ig, dias.length)} /></Card>
          </>
        ) : (
          <Aviso>Sem Instagram ligado: preencha a Página do Facebook do cliente no cadastro (o Instagram profissional precisa estar ligado a ela).</Aviso>
        )}
      </Secao>

      <Secao titulo="Pago + orgânico" descricao="Como o investimento e o perfil andam juntos no período">
        {(pago.meta || pago.google) && ig && (
          <>
            <Grid min="24rem">
              <Card title="Investimento por dia"><GraficoDiario titulo="Meta + Google" dias={dias} series={[{ nome: 'Investido', valores: dias.map((d) => pagoDia.get(d)?.gasto ?? 0) }]} formato={(n) => reais.format(n)} tipo="barras" /></Card>
              <Card title="Alcance por dia"><GraficoDiario titulo="Anúncios e posts" dias={dias} series={[{ nome: 'Anúncios (Meta)', valores: dias.map((d) => pagoDia.get(d)?.alcance ?? 0) }, { nome: 'Posts orgânicos', valores: dias.map((d) => alcancePosts.get(d) ?? 0) }]} formato={inteiro} /></Card>
            </Grid>
            <Card title="Comparativo">
              <Tabela rotulo="Comparativo entre pago e orgânico" cabecalho={['Métrica', 'Pago', 'Orgânico (Instagram)']} linhas={([
                ['Alcance', inteiro(pagoPorDia.reduce((s, d) => s + d.alcance, 0)), inteiro(organico!.alcance)],
                ['Impressões / visualizações', inteiro(pagoPorDia.reduce((s, d) => s + d.impressoes, 0)), inteiro(organico!.visualizacoes)],
                ['Cliques / interações', inteiro(cliquesPagos), inteiro(organico!.interacoes)],
                ['Taxa (CTR / engajamento)', pago.meta ? pct(pago.meta.ctr) : '—', engajamento === null ? '—' : comTom(engajamento)],
                ['Investimento', reais.format(total), reais.format(0)],
              ] as [string, ReactNode, ReactNode][]).map(([r, a, b]) => ({ id: r, celulas: [r, a, b] }))} />
            </Card>
          </>
        )}
        <Card title="Leitura combinada"><BlocoAnalise analise={analisarCombinado(ig, pagoPorDia, pago)} /></Card>
      </Secao>
      <p className="text-xs text-faint">Em breve: TikTok, YouTube, Facebook (Página), TikTok Ads e LinkedIn Ads.</p>
    </Secao>
  )
}
