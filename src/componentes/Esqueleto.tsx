import { LinhasCarregando } from './ui/blocos'

/** Bloco cinza pulsante. Dê o tamanho por `className` (ex.: `h-4 w-40`). */
export function Esqueleto({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />
}

/** Esqueleto de uma página com título e linhas, usado nos `loading.tsx`. */
export function EsqueletoPagina({ linhas = 8 }: { linhas?: number }) {
  return (
    <div className="page-shell">
      <Esqueleto className="h-6 w-48" />
      <div className="surface-card overflow-hidden"><LinhasCarregando linhas={linhas} /></div>
    </div>
  )
}
