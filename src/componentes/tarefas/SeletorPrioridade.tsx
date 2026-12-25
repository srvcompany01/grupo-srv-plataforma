'use client'

import { useTransition } from 'react'
import { atualizarTarefaAcao } from '@/app/(app)/tarefas/acoes'
import { Check } from 'lucide-react'
import { Prioridade as SeloPrioridade } from '@/componentes/ui/blocos'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/componentes/ui/dropdown-menu'
import { PRIORIDADES, ROTULO_PRIORIDADE, type Prioridade } from '@/dominio/tarefas'
import { avisar } from './avisar'

/** Prioridade da tarefa: bandeira colorida + nome; ao clicar abre a lista no padrão dos campos (título, opções com bandeira, visto). */
export function SeletorPrioridade({ tarefaId, prioridade, className = '' }: { tarefaId: string; prioridade: Prioridade; className?: string }) {
  const [pendente, iniciar] = useTransition()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger disabled={pendente} aria-label={`Prioridade: ${ROTULO_PRIORIDADE[prioridade]}`} className={`flex h-7 items-center rounded-lg px-1.5 hover:bg-hover ${className}`}>
        <SeloPrioridade nivel={prioridade} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        <DropdownMenuLabel>Prioridade</DropdownMenuLabel>
        {PRIORIDADES.map((p) => (
          <DropdownMenuItem key={p} onSelect={() => p !== prioridade && iniciar(async () => void avisar(await atualizarTarefaAcao(tarefaId, { prioridade: p })))}>
            <span className="min-w-0 flex-1"><SeloPrioridade nivel={p} /></span>
            {p === prioridade && <Check size={15} aria-hidden="true" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
