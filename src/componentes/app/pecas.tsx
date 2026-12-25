'use client'

import type { LucideIcon } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

/** Peças pequenas da casca, com as medidas da referência aprovada (components/ui e components/blocks). */

const juntar = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function BotaoIcone({ rotulo, icone: Icone, ativo, tamanho = 17, className, children, ...resto }: { rotulo: string; icone: LucideIcon; ativo?: boolean; tamanho?: number; children?: ReactNode } & Omit<ComponentProps<'button'>, 'children'>) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      className={juntar('relative inline-flex size-8 shrink-0 items-center justify-center rounded-lg max-md:size-10', ativo ? 'bg-tint text-tint-ink' : 'text-muted hover:bg-hover hover:text-ink', className)}
      {...resto}
    >
      <Icone size={tamanho} aria-hidden="true" />
      {children}
    </button>
  )
}

export const Tecla = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-line bg-subtle px-1 font-sans text-xs text-muted">{children}</kbd>
)

export const PontoCliente = ({ cor }: { cor?: string | null }) => <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: cor || 'var(--primary)' }} />

/** Contagem no canto de um ícone (avisos). */
export const Contagem = ({ n }: { n: number }) =>
  n > 0 ? <span aria-hidden="true" className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-action px-1 text-[10px] font-semibold text-white">{n > 99 ? '99+' : n}</span> : null

export const iniciais = (nome: string) => (nome || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()

export const gravarPreferencia = (chave: string, valor: string) => {
  document.cookie = `${chave}=${valor}; path=/; max-age=31536000; samesite=lax`
}

export { juntar }
