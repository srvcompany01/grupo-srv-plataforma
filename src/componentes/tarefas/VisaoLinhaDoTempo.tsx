'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Cartao, Vazio } from '@/componentes/ui/blocos'
import { somarDias } from '@/dominio/filtros'
import type { TarefaResumo } from '@/dominio/tarefas'
import type { Contexto } from './LinhaTarefa'

const DIAS = 28
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
/** Domingo da semana da data (YYYY-MM-DD). */
const domingoDe = (iso: string) => somarDias(iso, -new Date(`${iso}T00:00:00Z`).getUTCDay())

/** Linha do tempo de 4 semanas: cada tarefa com vencimento vira uma barra (do início, quando há, até o vencimento) na cor do cliente; as sem vencimento ficam numa lista abaixo. */
export function VisaoLinhaDoTempo({ tarefas, ctx }: { tarefas: TarefaResumo[]; ctx: Contexto }) {
  const [semanas, setSemanas] = useState(0)
  const inicio = somarDias(domingoDe(ctx.hoje), semanas * 7)
  const dias = Array.from({ length: DIAS }, (_, i) => somarDias(inicio, i))
  const comPrazo = tarefas.filter((t) => t.prazo).sort((a, b) => (a.prazo as string).localeCompare(b.prazo as string))
  const semPrazo = tarefas.filter((t) => !t.prazo)
  const visiveis = comPrazo.filter((t) => (t.prazo as string) >= dias[0] && (t.prazo as string) <= dias[DIAS - 1])
  const fora = comPrazo.length - visiveis.length
  const rotuloPeriodo = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' })
  const cor = (t: TarefaResumo) => t.clienteCor || 'var(--primary)'
  const dataCurta = (d: string) => rotuloPeriodo.format(new Date(`${d}T00:00:00Z`)).replace('.', '')
  const colunas = { gridTemplateColumns: '14rem repeat(28, minmax(1.25rem, 1fr))' }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1">
        <button type="button" aria-label="Quatro semanas antes" onClick={() => setSemanas((s) => s - 4)} className="botao botao-fantasma botao-icone botao-mini"><ChevronLeft aria-hidden="true" /></button>
        <button type="button" aria-label="Quatro semanas depois" onClick={() => setSemanas((s) => s + 4)} className="botao botao-fantasma botao-icone botao-mini"><ChevronRight aria-hidden="true" /></button>
        <button type="button" onClick={() => setSemanas(0)} className="botao botao-mini">Hoje</button>
        <span className="ml-1 font-semibold">{dataCurta(dias[0])} a {dataCurta(dias[DIAS - 1])}</span>
        {fora > 0 && <span className="ml-1 text-xs text-faint">{fora} tarefa{fora > 1 ? 's' : ''} fora deste período</span>}
      </div>
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <div className="min-w-[50rem]">
          <div className="grid h-9 items-center border-b border-line text-center text-xs text-faint" style={colunas}>
            <span className="px-3 text-left font-medium text-muted">Tarefa</span>
            {dias.map((d) => (
              <span key={d} title={SEMANA[new Date(`${d}T00:00:00Z`).getUTCDay()]} className={`tabular-nums ${d === ctx.hoje ? 'font-semibold text-link' : ''}`}>{Number(d.slice(8))}</span>
            ))}
          </div>
          {visiveis.length === 0 && <Vazio titulo="Nada vence neste período" texto="Use as setas para ver outras semanas." />}
          {visiveis.map((t) => {
            const fim = dias.indexOf(t.prazo as string)
            const comeco = t.inicio && t.inicio <= (t.prazo as string) ? Math.max(0, dias.findIndex((d) => d >= (t.inicio as string))) : fim
            return (
              <div key={t.id} className="relative grid h-9 items-center border-b border-line last:border-0 hover:bg-hover" style={colunas}>
                <Link href={`/tarefas/${t.id}`} scroll={false} className={`truncate px-3 hover:text-link hover:underline ${t.concluidaEm ? 'text-faint line-through' : ''}`}>{t.titulo}</Link>
                {dias.includes(ctx.hoje) && <span aria-hidden="true" className="row-start-1 mx-auto h-full w-px bg-action" style={{ gridColumn: dias.indexOf(ctx.hoje) + 2 }} />}
                <span title={`${t.titulo} · vence ${dataCurta(t.prazo as string)}`} className="relative row-start-1 mx-0.5 h-4 rounded" style={{ gridColumn: `${comeco + 2} / ${fim + 3}`, background: cor(t) }} />
              </div>
            )
          })}
        </div>
      </div>
      {semPrazo.length > 0 && (
        <Cartao titulo={`Sem vencimento (${semPrazo.length})`}>
          <ul className="flex flex-wrap gap-1.5">
            {semPrazo.map((t) => <li key={t.id}><Link href={`/tarefas/${t.id}`} scroll={false} className="botao botao-mini"><span aria-hidden="true" className="size-2 rounded-full" style={{ background: cor(t) }} />{t.titulo}</Link></li>)}
          </ul>
        </Cartao>
      )}
    </div>
  )
}
