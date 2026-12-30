// Insights e recomendações em cartões: o número na frente, a explicação embaixo e, quando há meta, a barra até ela.
import { CalendarDays, CircleAlert, CircleCheck, Images, Info, Megaphone, MessageSquare, Repeat2, Send, Sparkles, TriangleAlert, Users, Eye, type LucideIcon } from 'lucide-react'
import type { Analise, Item, TemaDeItem, Tom } from '@/dominio/insights'
import { cn } from '@/lib/cn'
import { CAIXA } from './relatorio-pecas'

const ICONE: Record<TemaDeItem, LucideIcon> = { seguidores: Users, alcance: Eye, engajamento: MessageSquare, frequencia: Repeat2, formato: Images, post: Sparkles, anuncio: Megaphone, dia: CalendarDays, salvar: Send }
const SELO: Record<Tom, { texto: string; icone: LucideIcon; cor: string; barra: string }> = {
  bom: { texto: 'Indo bem', icone: CircleCheck, cor: 'bg-ok-bg text-ok', barra: 'bg-ok' },
  atencao: { texto: 'Atenção', icone: TriangleAlert, cor: 'bg-warn-bg text-warn', barra: 'bg-warn' },
  ruim: { texto: 'Precisa agir', icone: CircleAlert, cor: 'bg-bad-bg text-bad', barra: 'bg-bad' },
  neutro: { texto: 'Para saber', icone: Info, cor: 'bg-subtle text-muted', barra: 'bg-muted' },
}
const PRIORIDADE: Record<Tom, number> = { ruim: 0, atencao: 1, bom: 2, neutro: 3 }

function Selo({ tom }: { tom: Tom }) {
  const { texto, icone: Icone, cor } = SELO[tom]
  return <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', cor)}><Icone size={12} aria-hidden />{texto}</span>
}

const Marca = ({ item }: { item: Item }) => {
  const Icone = ICONE[item.tema ?? 'post']
  return <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-tint text-tint-ink"><Icone size={17} /></span>
}

export function AnaliseVisual({ analise }: { analise: Analise }) {
  const acoes = [...analise.recomendacoes].sort((a, b) => PRIORIDADE[a.tom] - PRIORIDADE[b.tom])
  return (
    <>
      {analise.destaques.length > 0 && <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">Insights do período</h2>
        <ul className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(15rem, 100%), 1fr))' }}>
          {analise.destaques.map((i) => (
            <li key={i.texto} className={cn('flex min-w-0 flex-col gap-2 p-4', CAIXA)}>
              <span className="flex items-center justify-between gap-2"><Marca item={i} /><Selo tom={i.tom} /></span>
              {i.valor && <strong className="text-2xl font-bold tabular-nums tracking-tight">{i.valor}</strong>}
              {i.titulo && <span className="font-semibold leading-tight">{i.titulo}</span>}
              <span className="text-xs text-muted">{i.texto}</span>
              {i.meta && <span className="mt-auto flex flex-col gap-1 pt-1">
                <span aria-hidden className="h-2 overflow-hidden rounded-full bg-subtle"><span className={cn('block h-full rounded-full', SELO[i.tom].barra)} style={{ width: `${Math.min(100, (i.meta.atual / i.meta.alvo) * 100)}%` }} /></span>
                <span className="text-xs text-faint">{i.meta.rotulo}</span>
              </span>}
            </li>
          ))}
        </ul>
      </section>}

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">O que fazer agora</h2>
        {acoes.length ? <ol className="grid gap-3 md:grid-cols-2">
          {acoes.map((i, n) => (
            <li key={i.texto} className={cn('flex gap-3 p-4', CAIXA)}>
              <span aria-hidden className="painel-destaque flex size-9 shrink-0 items-center justify-center rounded-full font-bold text-white">{n + 1}</span>
              <span className="flex min-w-0 flex-col items-start gap-1">
                <span className="font-semibold leading-tight">{i.titulo ?? 'Recomendação'}</span>
                <span className="text-muted">{i.texto}</span>
                <Selo tom={i.tom} />
              </span>
            </li>
          ))}
        </ol> : <p className={cn('flex items-center gap-3 p-4', CAIXA)}><span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ok-bg text-ok"><CircleCheck size={18} /></span>Nada urgente neste período. Mantenha o ritmo.</p>}
      </section>
    </>
  )
}
