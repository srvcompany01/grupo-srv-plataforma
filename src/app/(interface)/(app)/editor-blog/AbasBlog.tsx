'use client'

import { useState, type ReactNode } from 'react'

const ABAS = [['artigos', 'Artigos'], ['autores', 'Autores'], ['marca', 'Contexto da marca'], ['news', 'Newsletter']] as const
type Aba = (typeof ABAS)[number][0]

/** Seções do blog em abas. Todas ficam montadas: o que foi digitado num formulário não se perde ao trocar de aba. */
export function AbasBlog(paineis: Record<Aba, ReactNode>) {
  const [aba, setAba] = useState<Aba>('artigos')
  return (
    <div className="space-y-3">
      <div className="abas" role="tablist" aria-label="Seções do blog">
        {ABAS.map(([a, rotulo]) => <button key={a} type="button" role="tab" id={`blog-aba-${a}`} aria-controls={`blog-painel-${a}`} aria-selected={aba === a} onClick={() => setAba(a)} className="aba border-x-0 border-t-0 bg-transparent">{rotulo}</button>)}
      </div>
      {ABAS.map(([a]) => <div key={a} role="tabpanel" id={`blog-painel-${a}`} aria-labelledby={`blog-aba-${a}`} hidden={aba !== a}>{paineis[a]}</div>)}
    </div>
  )
}
