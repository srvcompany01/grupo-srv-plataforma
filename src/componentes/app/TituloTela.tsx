'use client'

import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import type { ReactNode } from 'react'
import { useCasca } from './contexto-casca'
import { BotaoIcone } from './pecas'

export function BotaoPainel() {
  const { painelAberto, alternarPainel } = useCasca()
  return <BotaoIcone rotulo={painelAberto ? 'Ocultar painel lateral' : 'Mostrar painel lateral'} icone={painelAberto ? PanelLeftClose : PanelLeftOpen} aria-pressed={painelAberto} onClick={alternarPainel} className="-ml-1 max-md:hidden" />
}

/** Título de tela: botão do painel lateral + nome, na mesma linha em todas as telas. `children` são os botões da direita. */
export function TituloTela({ children, titulo }: { titulo: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <BotaoPainel />
      <h1 className="min-w-0 flex-1 text-xl font-semibold leading-tight">{titulo}</h1>
      {children}
    </div>
  )
}
