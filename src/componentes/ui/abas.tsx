'use client'

import type { LucideIcon } from 'lucide-react'
import type { KeyboardEvent } from 'react'

export type ItemAba = { id: string; nome: string; icone?: LucideIcon; contagem?: number }

const mover = (e: KeyboardEvent<HTMLElement>, itens: ItemAba[], valor: string, aoMudar: (id: string) => void) => {
  const passo = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!passo) return
  e.preventDefault()
  const proximo = (itens.findIndex((i) => i.id === valor) + passo + itens.length) % itens.length
  aoMudar(itens[proximo].id)
  e.currentTarget.querySelectorAll<HTMLElement>('button')[proximo]?.focus()
}

/** Abas de página: texto com traço embaixo da ativa. As setas do teclado trocam de aba. */
export function Abas({ itens, valor, aoMudar, rotulo }: { itens: ItemAba[]; valor: string; aoMudar: (id: string) => void; rotulo: string }) {
  return (
    <div role="tablist" aria-label={rotulo} onKeyDown={(e) => mover(e, itens, valor, aoMudar)} className="abas">
      {itens.map(({ id, nome, icone: Icone, contagem }) => (
        <button key={id} type="button" role="tab" aria-selected={valor === id} tabIndex={valor === id ? 0 : -1} onClick={() => aoMudar(id)} className="aba focus-visible:-outline-offset-2">
          {Icone && <Icone size={15} aria-hidden="true" />}{nome}
          {contagem !== undefined && <span className="rounded bg-subtle px-1 text-xs text-muted">{contagem}</span>}
        </button>
      ))}
    </div>
  )
}

/** Escolha em bloco, para duas a cinco opções curtas. */
export function Segmentado({ itens, valor, aoMudar, rotulo }: { itens: ItemAba[]; valor: string; aoMudar: (id: string) => void; rotulo: string }) {
  return (
    <div role="group" aria-label={rotulo} className="segmentos max-w-full self-start overflow-x-auto">
      {itens.map((i) => <button key={i.id} type="button" aria-pressed={valor === i.id} onClick={() => aoMudar(i.id)}>{i.nome}</button>)}
    </div>
  )
}
