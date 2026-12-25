'use client'

import { ChartColumn, Keyboard, Settings, Sparkles } from 'lucide-react'
import Link from 'next/link'
import type { IdModulo, Modulo } from '@/dominio/modulos'
import { ICONE_MODULO } from './icones-modulos'
import { juntar } from './pecas'

type Props = { modulos: Modulo[]; ativo: IdModulo; emInsights: boolean; insights: string; aoEscolher: (id: IdModulo) => void }

const ITEM = 'on-rail cs-faixa-item flex size-10 items-center justify-center rounded-xl'

/** Faixa de ícones: cinco módulos, Insights em item próprio, Emma e atalhos. A cor vem de dominio/barra.ts. */
export function Faixa({ modulos, ativo, emInsights, insights, aoEscolher, emma, aoAbrirAjuda }: Props & { /** null = a pessoa não usa a Emma. */ emma: { aberta: boolean; alternar: () => void } | null; aoAbrirAjuda: () => void }) {
  const doMeio = modulos.filter((m) => m.id !== 'config')
  const config = modulos.find((m) => m.id === 'config')
  return (
    <nav aria-label="Módulos" className="cs-faixa dock no-print flex w-14 shrink-0 flex-col items-center gap-1.5 overflow-y-auto py-2.5 max-md:hidden">
      <Link href="/home" aria-label="Grupo SRV, ir para a Home" title="Grupo SRV" className="on-rail mb-2 flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#fff] text-xs font-bold text-[#a3174f]">SRV</Link>
      {doMeio.map((m) => {
        const Icone = ICONE_MODULO[m.id]
        const marcado = ativo === m.id && !emInsights
        return (
          <div key={m.id} className="contents">
            <button type="button" aria-label={m.nome} title={m.nome} aria-pressed={marcado} data-ativo={marcado || undefined} onClick={() => aoEscolher(m.id)} className={ITEM}><Icone size={19} aria-hidden="true" /></button>
            {m.id === 'marketing' && <Link href={insights} aria-label="Insights" title="Insights" aria-current={emInsights ? 'page' : undefined} data-ativo={emInsights || undefined} className={ITEM}><ChartColumn size={19} aria-hidden="true" /></Link>}
          </div>
        )
      })}
      <div className="mt-auto flex flex-col items-center gap-1.5">
        {config && <button type="button" aria-label={config.nome} title={config.nome} aria-pressed={ativo === 'config'} data-ativo={ativo === 'config' || undefined} onClick={() => aoEscolher('config')} className={ITEM}><Settings size={19} aria-hidden="true" /></button>}
        {emma && <button type="button" aria-label="Emma (E)" title="Emma (E)" aria-pressed={emma.aberta} data-ativo={emma.aberta || undefined} onClick={emma.alternar} className={ITEM}><Sparkles size={19} aria-hidden="true" /></button>}
        <button type="button" aria-label="Atalhos de teclado (?)" title="Atalhos de teclado (?)" onClick={aoAbrirAjuda} className={ITEM}><Keyboard size={19} aria-hidden="true" /></button>
      </div>
    </nav>
  )
}

const CELULA = 'on-rail cs-faixa-item flex min-h-12 min-w-0 flex-auto flex-col items-center justify-center gap-0.5 rounded-lg text-xs'

/** Celular: os mesmos módulos na barra de baixo. Tocar num módulo abre a gaveta com as telas dele. */
export function BarraDeBaixo({ modulos, ativo, emInsights, insights, aoEscolher }: Props) {
  return (
    <nav aria-label="Módulos" className="cs-faixa no-print flex shrink-0 justify-around px-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] pt-1 md:hidden">
      {modulos.map((m) => {
        const Icone = ICONE_MODULO[m.id]
        const marcado = ativo === m.id && !emInsights
        return (
          <div key={m.id} className="contents">
            <button type="button" aria-label={m.nome} aria-pressed={marcado} data-ativo={marcado || undefined} onClick={() => aoEscolher(m.id)} className={juntar(CELULA, marcado && 'font-semibold')}>
              <Icone size={19} aria-hidden="true" /><span className="max-w-full truncate px-0.5">{m.curto}</span>
            </button>
            {m.id === 'marketing' && <Link href={insights} aria-current={emInsights ? 'page' : undefined} data-ativo={emInsights || undefined} className={juntar(CELULA, emInsights && 'font-semibold')}><ChartColumn size={19} aria-hidden="true" /><span className="max-w-full truncate px-0.5">Insights</span></Link>}
          </div>
        )
      })}
    </nav>
  )
}
