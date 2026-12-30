// Seção de um bloco no desenho novo: título, descrição e ações soltos, com os cartões abaixo (sem cartão dentro de cartão).
import type { ReactNode } from 'react'

export function Secao({ titulo, descricao, acoes, children }: { titulo: string; descricao?: ReactNode; acoes?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="flex min-w-0 flex-col gap-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-ink">{titulo}</h3>
          {descricao && <p className="text-xs text-muted">{descricao}</p>}
        </div>
        {acoes}
      </header>
      {children}
    </section>
  )
}
