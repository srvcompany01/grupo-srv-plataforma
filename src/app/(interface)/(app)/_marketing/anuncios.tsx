// Anúncios ativos do Meta no desenho novo (telas internas). O portal do cliente usa componentes/anuncios/GaleriaAnuncios.
import { ExternalLink, PlayCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/states'
import { totaisAnuncios, type AnuncioAvaliado, type Desempenho, type Ranking } from '@/dominio/anuncios-meta'
import { rotuloPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { cn } from '@/lib/cn'
import { anunciosAtivos, nomeDaConta } from '@/servicos/meta-anuncios'
import { Alerta, Aviso, Numeros, type Numero } from './blocos'
import { Secao } from './secao'

const numero = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`

const SELO: Record<Desempenho, { rotulo: string; classe: string }> = {
  bom: { rotulo: 'Bom desempenho', classe: 'bg-ok-bg text-ok' },
  medio: { rotulo: 'Na média', classe: 'bg-warn-bg text-warn' },
  fraco: { rotulo: 'Fraco', classe: 'bg-bad-bg text-bad' },
  'poucos-dados': { rotulo: 'Poucos dados ainda', classe: 'bg-subtle text-muted' },
}
const RANK: Record<NonNullable<Ranking>, string> = { acima: 'acima da média', media: 'na média', abaixo: 'abaixo da média' }
const SELINHO = 'inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded-md px-1.5 text-xs font-medium'

function Anuncio({ a, mostrarGasto }: { a: AnuncioAvaliado; mostrarGasto: boolean }) {
  const diag = [['Qualidade', a.qualidade], ['Engajamento', a.engajamento], ['Conversão', a.conversao]].filter(([, v]) => v) as [string, NonNullable<Ranking>][]
  const metricas: [string, string][] = [
    ['Impressões', numero.format(a.impressoes)],
    ['Alcance', numero.format(a.alcance)],
    ['CTR', pct(a.ctr)],
    ['Cliques', numero.format(a.cliques)],
    a.video ? ['Visualizações', numero.format(a.visualizacoesVideo)] : ['Frequência', a.frequencia.toLocaleString('pt-BR', { maximumFractionDigits: 1 })],
    mostrarGasto ? ['Investido', reais.format(a.gasto)] : ['CPM', reais.format(a.cpm)],
    ['Resultados', numero.format(a.resultados)],
    ...(mostrarGasto ? [['Custo por resultado', a.custoPorResultado === null ? '—' : reais.format(a.custoPorResultado)] as [string, string]] : []),
    ['Cliques no link', numero.format(a.cliquesLink)],
  ]
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-surface">
      <div className="relative aspect-square bg-subtle">
        {a.imagem && (
          // eslint-disable-next-line @next/next/no-img-element -- imagem do CDN do Meta (URL assinada que expira)
          <img src={a.imagem} alt="" className="h-full w-full object-cover" loading="lazy" />
        )}
        {a.video && <PlayCircle className="absolute right-2 top-2 h-6 w-6 text-white drop-shadow" aria-label="Vídeo" />}
        <span className={cn(SELINHO, 'absolute left-2 top-2', SELO[a.desempenho].classe)} title={a.motivos.join('\n')}>{SELO[a.desempenho].rotulo}</span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div>
          <p className="truncate font-semibold text-ink" title={a.nome}>{a.titulo || a.nome}</p>
          <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
            <span className={cn(SELINHO, a.papel === 'lead' ? 'bg-ok-bg text-ok' : 'bg-tint text-tint-ink')} title={a.papel === 'lead' ? 'Gera conversas/leads: avaliado pelo custo por resultado' : 'Tráfego/conteúdo para o Instagram: traz seguidores e visitas que viram lead depois; avaliado pelo custo do clique, não por leads'}>
              {a.papel === 'lead' ? 'Leads' : 'Marca'}
            </span>
            {(a.campanha || a.conjunto) && <span className="truncate" title={`${a.campanha} › ${a.conjunto}`}>{a.conjunto || a.campanha}</span>}
          </p>
          {a.texto && <p className="mt-1 line-clamp-2 text-xs text-muted">{a.texto}</p>}
        </div>
        <dl className="flex flex-col gap-0.5 border-t border-line pt-2">
          {metricas.map(([k, v]) => <div key={k} className="flex justify-between gap-2"><dt className="text-muted">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}
        </dl>
        {(a.motivos.length > 0 || diag.length > 0) && (
          <ul className="flex flex-col gap-0.5 text-xs text-muted">
            {a.motivos.map((m) => <li key={m}>• {m}</li>)}
            {diag.length > 0 && <li className="text-faint">Meta: {diag.map(([k, v]) => `${k} ${RANK[v]}`).join(' · ')}</li>}
          </ul>
        )}
        {a.link && (
          <a href={a.link} target="_blank" rel="noreferrer" className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-link hover:underline">
            Ver o anúncio publicado <ExternalLink size={12} aria-hidden />
          </a>
        )}
      </div>
    </li>
  )
}

function resumo(anuncios: AnuncioAvaliado[], mostrarGasto: boolean): Numero[] {
  const t = totaisAnuncios(anuncios)
  const captacao = totaisAnuncios(anuncios.filter((a) => a.papel === 'lead'))
  const reconhecimento = totaisAnuncios(anuncios.filter((a) => a.papel === 'marca'))
  const bons = anuncios.filter((a) => a.desempenho === 'bom').length
  const fracos = anuncios.filter((a) => a.desempenho === 'fraco').length
  return [
    { rotulo: 'Anúncios ativos', valor: String(anuncios.length) },
    ...(mostrarGasto ? [
      { rotulo: 'Captação · investido', valor: reais.format(captacao.gasto) },
      { rotulo: 'Captação · resultados', valor: numero.format(captacao.resultados) },
      { rotulo: 'Captação · CPL', valor: captacao.custoPorResultado === null ? '—' : reais.format(captacao.custoPorResultado) },
      { rotulo: 'Reconhecimento · investido', valor: reais.format(reconhecimento.gasto) },
      { rotulo: 'Reconhecimento · cliques', valor: numero.format(reconhecimento.cliquesLink) },
      { rotulo: 'Reconhecimento · CPC', valor: reconhecimento.cliquesLink ? reais.format(reconhecimento.gasto / reconhecimento.cliquesLink) : '—' },
    ] : []),
    { rotulo: 'Impressões', valor: numero.format(t.impressoes) },
    { rotulo: 'CTR geral', valor: pct(t.ctr) },
    ...(t.visualizacoesVideo ? [{ rotulo: 'Visualizações de vídeo', valor: numero.format(t.visualizacoesVideo) }] : []),
    { rotulo: 'Bons / fracos', valor: `${bons} / ${fracos}` },
  ]
}

/** Anúncios ativos da conta do cliente com os resultados do período. `mostrarGasto` só para a equipe. */
export async function GaleriaAnuncios({ contaId, periodo, mostrarGasto, seletor }: { contaId: string; periodo: PeriodoAnuncios; mostrarGasto: boolean; seletor: ReactNode }) {
  const [r, conta] = await Promise.all([anunciosAtivos(contaId, periodo), mostrarGasto ? nomeDaConta(contaId) : Promise.resolve(null)])
  return (
    <Secao titulo="Anúncios ativos" descricao={`${conta ? `Conta "${conta}" (act_${contaId}) · ` : ''}Facebook e Instagram · ${rotuloPeriodo(periodo)}`} acoes={seletor}>
      {'erro' in r ? <Alerta erro>{r.erro}</Alerta> : r.anuncios.length === 0 ? <Aviso>Nenhum anúncio ativo nesta conta agora.</Aviso> : (
        <>
          <Numeros itens={resumo(r.anuncios, mostrarGasto)} />
          <Card title="Criativos no ar">
            <ul className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(16rem, 100%), 1fr))' }}>{r.anuncios.map((a) => <Anuncio key={a.id} a={a} mostrarGasto={mostrarGasto} />)}</ul>
          </Card>
          <p className="text-xs text-faint">
            {periodo.atalho === 'hoje' ? 'Dados consultados agora na Meta; a própria Meta pode levar alguns minutos para consolidar o dia. ' : 'Dados do Meta, atualizados a cada 30 minutos. '}Cada anúncio é avaliado pelo objetivo da campanha, comparando só com os do mesmo tipo (com 500+ impressões):{' '}
            <strong>Leads</strong> (conversas no WhatsApp/Direct, formulário) pelo custo por resultado;{' '}
            <strong>Marca</strong> (tráfego e conteúdo para o Instagram) pelo custo do clique e CTR no link, porque o papel dela é levar pessoas ao perfil, que viram lead depois.
          </p>
        </>
      )}
    </Secao>
  )
}
