import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Tom } from '@/dominio/insights'

/**
 * Cores de status (verde / amarelo / vermelho / cinza), sempre com ícone e texto: quem não distingue vermelho de
 * verde lê pelo ícone (✓, triângulo, círculo com !) e pelo rótulo.
 */
export const ESTILO_TOM: Record<Tom, { icone: LucideIcon; rotulo: string; acao: string; fundo: string; borda: string; texto: string; forte: string }> = {
  bom: { icone: CircleCheck, rotulo: 'Bom', acao: 'Oportunidade', fundo: 'bg-ok-bg', borda: 'border-transparent', texto: 'text-ok', forte: 'bg-ok' },
  atencao: { icone: TriangleAlert, rotulo: 'Atenção', acao: 'Melhorar', fundo: 'bg-warn-bg', borda: 'border-transparent', texto: 'text-warn', forte: 'bg-warn' },
  ruim: { icone: CircleAlert, rotulo: 'Crítico', acao: 'Corrigir', fundo: 'bg-bad-bg', borda: 'border-transparent', texto: 'text-bad', forte: 'bg-bad' },
  neutro: { icone: Info, rotulo: 'Info', acao: 'Dica', fundo: 'bg-subtle', borda: 'border-line', texto: 'text-muted', forte: 'bg-faint' },
}

export const ORDEM_TOM: Record<Tom, number> = { ruim: 0, atencao: 1, bom: 2, neutro: 3 }

/** Selo pequeno: ícone + rótulo na cor do tom. `rotulo` troca o texto padrão. */
export function SeloTom({ tom, rotulo }: { tom: Tom; rotulo?: ReactNode }) {
  const e = ESTILO_TOM[tom]
  const Icone = e.icone
  return (
    <span className={`inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-xs font-medium ${e.fundo} ${e.texto}`}>
      <Icone className="h-3 w-3" aria-hidden /> {rotulo ?? e.rotulo}
    </span>
  )
}
