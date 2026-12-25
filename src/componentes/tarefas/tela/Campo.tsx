import type { ReactNode } from 'react'

/** Caixa com cara de campo de seleção, para o que abre menu ou painel em vez de lista do navegador. */
export const CAIXA_CAMPO = 'campo flex items-center gap-1.5 px-2.5 text-left'

/** Rótulo pequeno em cima do campo. `solto` = conteúdo com vários controles (não vira `<label>`). */
export function Campo({ rotulo, dica, solto, className = '', children }: { rotulo: ReactNode; dica?: ReactNode; solto?: boolean; className?: string; children: ReactNode }) {
  const Caixa = solto ? 'div' : 'label'
  return (
    <Caixa className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <span className="text-xs font-medium text-muted">{rotulo}</span>
      {children}
      {dica && <span className="text-xs text-faint">{dica}</span>}
    </Caixa>
  )
}
