import { BarChart3, Combine, Megaphone, Sprout, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Modulo } from '@/componentes/Modulo'
import { Tabela } from '@/componentes/ui/blocos'
import { analisarCombinado, analisarOrganico, analisarPago, engajamentoOrganico, metricasOrganicas, tomCtrMeta, tomEngajamento, type Tom } from '@/dominio/insights'
import { diasDoPeriodo, rotuloPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import type { DadosDoCliente } from '@/servicos/relatorio-cliente'
import { BlocoAnalise, Numeros } from './BlocoAnalise'
import { EmBreve } from './EmBreve'
import { GraficoDiario } from './GraficoDiario'
import { InstagramInsights } from './InstagramInsights'
import { SeloTom } from './tom'

const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const reaisCurto = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 })
const numero = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

function Secao({ icone: Icone, titulo, descricao, children }: { icone: typeof Megaphone; titulo: string; descricao: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-4 first:border-t-0 first:pt-0">
      <header className="flex items-start gap-2">
        <Icone size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
        <div><h3 className="font-semibold">{titulo}</h3><p className="text-xs text-muted">{descricao}</p></div>
      </header>
      {children}
    </section>
  )
}

/** Relatório do cliente em três partes: tráfego pago, orgânico e os dois juntos (com gráficos e recomendações). */
export function RelatorioCliente({ dados, periodo, seletor, extraOrganico, cliquesLinkBio, seguidoresPagos }: { dados: DadosDoCliente; periodo: PeriodoAnuncios; seletor: ReactNode; extraOrganico?: ReactNode; cliquesLinkBio?: number | null; seguidoresPagos?: number | null }) {
  const { ig, pago, pagoPorDia } = dados
  const dias = diasDoPeriodo(periodo)
  const total = (pago.meta?.gasto ?? 0) + (pago.google?.custo ?? 0)
  const pagoDia = new Map(pagoPorDia.map((d) => [d.dia, d]))
  const organico = ig ? metricasOrganicas(ig) : null
  const igDia = new Map<string, number>()
  const diaLocal = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Belem' })
  for (const post of ig?.posts ?? []) {
    const dia = diaLocal.format(new Date(post.em))
    igDia.set(dia, (igDia.get(dia) ?? 0) + post.alcance)
  }
  const cliquesPagos = (pago.meta?.cliques ?? 0) + (pago.google?.cliques ?? 0)
  const tomConversao: Tom | undefined = !pago.google ? undefined : pago.google.conversoes > 0 ? 'bom' : pago.google.custo > 0 ? 'ruim' : 'neutro'
  return (
    <Modulo icone={BarChart3} titulo="Relatório do cliente" descricao={`Tráfego pago, orgânico e os dois juntos · ${rotuloPeriodo(periodo)}`} acoes={seletor}>
      <div className="flex flex-col gap-4">
        {dados.erros.length > 0 && (
          <ul className="space-y-1 rounded-lg bg-warn-bg px-3 py-2 text-xs text-warn">
            {dados.erros.map((e) => <li key={e} className="flex gap-1.5"><TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" />{e}</li>)}
          </ul>
        )}

        <Secao icone={Megaphone} titulo="Tráfego pago" descricao="Meta (Facebook e Instagram) e Google Ads">
          {(pago.meta || pago.google) && (
            <Numeros
              itens={[
                { rotulo: 'Investido', valor: reais.format(total) },
                { rotulo: 'Meta', valor: pago.meta ? reais.format(pago.meta.gasto) : '—', extra: pago.meta ? `${pago.meta.anuncios} anúncios ativos` : 'sem conta', tom: pago.meta ? (pago.meta.fracos ? 'atencao' : 'bom') : undefined },
                { rotulo: 'Google Ads', valor: pago.google ? reais.format(pago.google.custo) : '—', extra: pago.google ? `${pago.google.campanhas} campanhas` : 'sem conta' },
                { rotulo: 'Impressões (Meta)', valor: numero.format(pago.meta?.impressoes ?? 0) },
                { rotulo: 'Cliques', valor: numero.format(cliquesPagos), extra: pago.meta ? `CTR Meta ${pct(pago.meta.ctr)}` : undefined, tom: pago.meta ? tomCtrMeta(pago.meta.ctr) : undefined },
                { rotulo: 'Conversões (Google)', valor: pago.google ? pago.google.conversoes.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '—', tom: tomConversao },
              ]}
            />
          )}
          <BlocoAnalise analise={analisarPago(pago)} />
          <EmBreve itens={['TikTok Ads', 'LinkedIn Ads']} />
        </Secao>

        <Secao icone={Sprout} titulo="Orgânico" descricao="Instagram (e, quando liberados, Google Meu Negócio e TikTok)">
          {ig ? (
            <>
              <InstagramInsights ig={ig} dias={dias} cliquesLinkBio={cliquesLinkBio} seguidoresPagos={seguidoresPagos} />
              <BlocoAnalise analise={analisarOrganico(ig, dias.length)} />
            </>
          ) : (
            <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-faint">Sem Instagram ligado: preencha a Página do Facebook do cliente no cadastro (o Instagram profissional precisa estar ligado a ela).</p>
          )}
          {extraOrganico}
          <EmBreve itens={['TikTok', 'YouTube', 'Facebook (Página)']} />
        </Secao>

        <Secao icone={Combine} titulo="Pago + orgânico" descricao="Como o investimento e o perfil andam juntos no período">
          {(pago.meta || pago.google) && ig ? (
            <>
              <div className="grid gap-4 xl:grid-cols-2">
                <GraficoDiario titulo="Investimento por dia (Meta + Google)" dias={dias} series={[{ nome: 'Investido', valores: dias.map((d) => pagoDia.get(d)?.gasto ?? 0) }]} formato={(n) => reaisCurto.format(n)} tipo="barras" />
                <GraficoDiario
                  titulo="Alcance por dia"
                  dias={dias}
                  series={[
                    { nome: 'Anúncios (Meta)', valores: dias.map((d) => pagoDia.get(d)?.alcance ?? 0) },
                    { nome: 'Posts orgânicos', valores: dias.map((d) => igDia.get(d) ?? 0) },
                  ]}
                  formato={(n) => numero.format(n)}
                />
              </div>
              <Tabela
                rotulo="Comparativo entre pago e orgânico"
                colunas={['Comparativo', { nome: 'Pago', direita: true }, { nome: 'Orgânico (Instagram)', direita: true }]}
                linhas={([
                  ['Alcance', numero.format(pagoPorDia.reduce((s, d) => s + d.alcance, 0)), numero.format(organico?.alcance ?? 0)],
                  ['Impressões / visualizações', numero.format(pagoPorDia.reduce((s, d) => s + d.impressoes, 0)), numero.format(organico?.visualizacoes ?? 0)],
                  ['Cliques / interações', numero.format(cliquesPagos), numero.format(organico?.interacoes ?? 0)],
                  ['Taxa (CTR / engajamento)', pago.meta ? <span key="pago" className="inline-flex items-center gap-1.5">{pct(pago.meta.ctr)} <SeloTom tom={tomCtrMeta(pago.meta.ctr)} /></span> : '—', engajamentoOrganico(ig) === null ? '—' : <span key="organico" className="inline-flex items-center gap-1.5">{pct(engajamentoOrganico(ig)!)} <SeloTom tom={tomEngajamento(engajamentoOrganico(ig)!)} /></span>],
                  ['Investimento', reais.format(total), 'R$ 0,00'],
                ] as [string, ReactNode, ReactNode][]).map((celulas) => ({ id: celulas[0], celulas }))}
              />
            </>
          ) : null}
          <BlocoAnalise analise={analisarCombinado(ig, pagoPorDia, pago)} />
        </Secao>
      </div>
    </Modulo>
  )
}
