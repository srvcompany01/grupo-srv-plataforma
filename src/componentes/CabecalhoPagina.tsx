import type { ReactNode } from 'react'
import { BotaoPainel } from './app/TituloTela'

/**
 * Topo de toda página da área logada, numa linha só: botão do painel lateral, título e, à direita, filtros e o botão principal.
 * `trilha` é o link de volta das páginas de detalhe.
 */
export function CabecalhoPagina({ trilha, titulo, descricao, antes, children }: { trilha?: ReactNode; titulo: ReactNode; descricao?: ReactNode; antes?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center gap-2">
      <BotaoPainel />
      {antes}
      <div className="min-w-0 flex-1">
        {trilha && <p className="text-xs text-muted">{trilha}</p>}
        <h1 className="page-title">{titulo}</h1>
        {descricao && <p className="text-xs text-muted">{descricao}</p>}
      </div>
      {children && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}
