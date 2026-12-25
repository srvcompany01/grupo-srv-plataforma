import { ExternalLink, Heart, PlayCircle } from 'lucide-react'
import { engajamentoOrganico, metricasOrganicas, porFormato, separarSeguidores, tomAlcanceBase, tomEngajamento, tomFrequencia, tomVariacao, type ResumoInstagram } from '@/dominio/insights'
import { Cartao, Tabela } from '@/componentes/ui/blocos'
import { Numeros } from './BlocoAnalise'
import { SeguidoresDoPeriodo } from './SeguidoresDoPeriodo'
import { GraficoDiario } from './GraficoDiario'
import { SeloTom } from './tom'

/** Cor de cada formato (identidade fixa, a mesma em todos os clientes). */
export const COR_FORMATO_IG: Record<string, string> = { Reels: '#db2777', Carrossel: '#7c3aed', Foto: '#1d6fe0', 'Vídeo': '#e0620d' }

const numero = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
const quando = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Belem' })

/** Números do Instagram no período, alcance por dia, desempenho por formato e os melhores posts. */
export function InstagramInsights({ ig, dias, cliquesLinkBio, seguidoresPagos }: { ig: ResumoInstagram; dias: string[]; cliquesLinkBio?: number | null; /** Seguidores atribuídos aos anúncios no período; undefined = não separar, null = sem dado dos anúncios. */ seguidoresPagos?: number | null }) {
  const organico = metricasOrganicas(ig)
  const seg = seguidoresPagos === undefined ? null : separarSeguidores({ ganhos: ig.seguidoresGanhos, perdidos: ig.seguidoresPerdidos, pagos: seguidoresPagos })
  const porDia = new Map<string, number>()
  const diaLocal = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Belem' })
  for (const p of ig.posts) {
    const dia = diaLocal.format(new Date(p.em))
    porDia.set(dia, (porDia.get(dia) ?? 0) + p.alcance)
  }
  const formatos = porFormato(ig.posts)
  const melhores = [...ig.posts].sort((a, b) => b.interacoes - a.interacoes).slice(0, 6)
  const porSemana = (ig.posts.length / Math.max(1, dias.length)) * 7
  return (
    <div className="@container space-y-3">
      {seg && <SeguidoresDoPeriodo s={seg} />}
      <Numeros
        itens={[
          { rotulo: 'Seguidores', valor: numero.format(ig.seguidores), extra: ig.novosSeguidores ? `${ig.novosSeguidores > 0 ? '▲ +' : '▼ '}${numero.format(ig.novosSeguidores)} no período` : undefined, tom: tomVariacao(ig.novosSeguidores), rotuloTom: ig.novosSeguidores > 0 ? 'Crescendo' : 'Caindo' },
          { rotulo: 'Alcance dos posts', valor: numero.format(organico.alcance), extra: ig.seguidores && organico.posts ? `${pct((organico.alcance / organico.posts / ig.seguidores) * 100)} da base por post` : undefined, tom: organico.posts ? tomAlcanceBase(organico.alcance / organico.posts, ig.seguidores) : undefined },
          { rotulo: 'Visualizações dos posts', valor: numero.format(organico.visualizacoes) },
          { rotulo: 'Interações nos posts', valor: numero.format(organico.interacoes), extra: engajamentoOrganico(ig) === null ? 'sem posts no período' : `${pct(engajamentoOrganico(ig)!)} de engajamento`, tom: engajamentoOrganico(ig) === null ? undefined : tomEngajamento(engajamentoOrganico(ig)!) },
          { rotulo: 'Posts', valor: String(ig.posts.length), extra: `${porSemana.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por semana`, tom: tomFrequencia(porSemana) },
          ...(cliquesLinkBio === undefined ? [] : [{ rotulo: 'Cliques no link da bio', valor: cliquesLinkBio === null ? '—' : numero.format(cliquesLinkBio), extra: cliquesLinkBio === null ? 'sem link rastreado na bio' : 'pelo link da plataforma' }]),
          { rotulo: 'Toques nos botões de contato', valor: numero.format(ig.cliquesPerfil), extra: 'ligar, rota e e-mail do perfil' },
        ]}
      />
      <Cartao titulo="Alcance dos posts pela data de publicação"><GraficoDiario titulo="Alcance dos posts pela data de publicação" semTitulo dias={dias} series={[{ nome: 'Posts orgânicos', valores: dias.map((d) => porDia.get(d) ?? 0) }]} formato={(n) => numero.format(n)} tipo="barras" /></Cartao>
      {formatos.length > 0 && (
        <Tabela
          rotulo="Desempenho por formato"
          colunas={['Formato', ...['Posts', 'Alcance médio', 'Interações médias', 'Engajamento'].map((nome) => ({ nome, direita: true as const }))]}
          linhas={formatos.map((f) => ({
            id: f.formato,
            celulas: [
              <span key="formato" className="inline-flex items-center gap-1.5 font-medium"><span className="size-2.5 rounded-full" style={{ background: COR_FORMATO_IG[f.formato] }} />{f.formato}</span>,
              f.posts, numero.format(f.alcance), numero.format(f.interacoes),
              <span key="engajamento" className="inline-flex items-center gap-1.5">{pct(f.engajamento)} {tomEngajamento(f.engajamento) !== 'neutro' && <SeloTom tom={tomEngajamento(f.engajamento)} />}</span>,
            ],
          }))}
        />
      )}
      {melhores.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-muted">Melhores posts do período</p>
          <ul className="grid grid-cols-2 gap-2 @xl:grid-cols-3 @4xl:grid-cols-6">
            {melhores.map((p) => (
              <li key={p.id} className="rounded-xl border border-line bg-surface overflow-hidden">
                <a href={p.link} target="_blank" rel="noreferrer" className="block">
                  <div className="relative aspect-square bg-subtle">
                    {p.imagem && (
                      // eslint-disable-next-line @next/next/no-img-element -- imagem do CDN do Instagram (URL que expira)
                      <img src={p.imagem} alt="" className="h-full w-full object-cover" loading="lazy" />
                    )}
                    {p.formato === 'Reels' && <PlayCircle className="absolute right-1.5 top-1.5 h-5 w-5 text-[#fff] drop-shadow" aria-label="Reels" />}
                    <span className="absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-xs font-semibold text-[#fff]" style={{ background: COR_FORMATO_IG[p.formato] }}>{p.formato}</span>
                  </div>
                  <div className="space-y-0.5 p-2">
                    <p className="flex items-center justify-between text-xs text-faint"><span>{quando.format(new Date(p.em))}</span><ExternalLink className="h-3 w-3" /></p>
                    <p className="flex items-center gap-1 font-semibold tabular-nums text-ink"><Heart className="h-3.5 w-3.5" style={{ color: '#db2777' }} aria-hidden />{numero.format(p.interacoes)} interações</p>
                    <p className="text-xs text-faint">{numero.format(p.alcance)} de alcance · {numero.format(p.salvamentos)} salvos</p>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
