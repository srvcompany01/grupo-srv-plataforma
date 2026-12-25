import { Lightbulb, Target, type LucideIcon } from 'lucide-react'
import type { Analise, Item, Tom } from '@/dominio/insights'
import { Cartao } from '@/componentes/ui/blocos'
import { ESTILO_TOM, ORDEM_TOM, SeloTom } from './tom'

function Lista({ titulo, icone: Icone, itens, comAcao }: { titulo: string; icone: LucideIcon; itens: Item[]; comAcao: boolean }) {
  const ordenados = comAcao ? [...itens].sort((a, b) => ORDEM_TOM[a.tom] - ORDEM_TOM[b.tom]) : itens
  return (
    <Cartao titulo={<span className="flex items-center gap-2"><Icone size={15} aria-hidden="true" className="text-muted" />{titulo}</span>}>
      <ul className="space-y-1.5">
        {ordenados.map((i) => {
          const e = ESTILO_TOM[i.tom]
          const IconeTom = e.icone
          return (
            <li key={i.texto} className={`flex gap-2 rounded-lg px-2.5 py-2 ${e.fundo}`}>
              <IconeTom className={`mt-0.5 h-4 w-4 shrink-0 ${e.texto}`} aria-label={e.rotulo} />
              <span className="min-w-0 flex-1">
                {comAcao && <span className={`mr-1.5 font-semibold ${e.texto}`}>{e.acao}:</span>}
                {i.texto}
              </span>
            </li>
          )
        })}
      </ul>
    </Cartao>
  )
}

/** Insights (o que os números mostram) e recomendações (o que fazer), coloridos pelo tom, com um placar no topo. */
export function BlocoAnalise({ analise }: { analise: Analise }) {
  const todos = [...analise.destaques, ...analise.recomendacoes]
  const conta = (t: Tom) => todos.filter((i) => i.tom === t).length
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {conta('ruim') > 0 && <SeloTom tom="ruim" rotulo={`${conta('ruim')} crítico${conta('ruim') > 1 ? 's' : ''}`} />}
        {conta('atencao') > 0 && <SeloTom tom="atencao" rotulo={`${conta('atencao')} de atenção`} />}
        {conta('bom') > 0 && <SeloTom tom="bom" rotulo={`${conta('bom')} positivo${conta('bom') > 1 ? 's' : ''}`} />}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Lista titulo="Insights" icone={Lightbulb} itens={analise.destaques} comAcao={false} />
        <Lista titulo="Recomendações" icone={Target} itens={analise.recomendacoes} comAcao />
      </div>
    </div>
  )
}

export type Numero = { rotulo: string; valor: string; extra?: string; tom?: Tom; rotuloTom?: string }

/** Cartões de números do topo. `tom` = situação (selo verde, amarelo ou vermelho, sempre com texto). */
export function Numeros({ itens }: { itens: Numero[] }) {
  return (
    <div className="grid gap-3 max-sm:grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(min(11rem,100%),1fr))]">
      {itens.map((n) => (
        <div key={n.rotulo} className="@container min-w-0 rounded-xl border border-line bg-surface p-3">
          <p className="text-xs text-muted">{n.rotulo}</p>
          {/* O número encolhe junto com o cartão: um valor longo nunca passa da borda. */}
          <p className="font-semibold tabular-nums text-[clamp(16px,14cqi,24px)] leading-[1.35]">{n.valor}</p>
          {(n.extra || (n.tom && n.tom !== 'neutro')) && (
            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-muted">
              {n.tom && n.tom !== 'neutro' && <SeloTom tom={n.tom} rotulo={n.rotuloTom} />}
              {n.extra && <span>{n.extra}</span>}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
