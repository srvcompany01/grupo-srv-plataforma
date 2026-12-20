import type { ReactNode } from 'react'

/** Topo de toda página da área logada: assunto em cima, título grande e, à direita, filtros e o botão principal. */
export function CabecalhoPagina({ assunto, titulo, descricao, antes, children }: { assunto: ReactNode; titulo: ReactNode; descricao?: ReactNode; antes?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {antes}
        <div className="min-w-0">
          <p className="eyebrow">{assunto}</p>
          <h1 className="page-title mt-1">{titulo}</h1>
          {descricao && <p className="mt-1 text-corpo text-texto-2">{descricao}</p>}
        </div>
      </div>
      {children && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}
