'use client'

import { Check } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useOptimistic, useTransition } from 'react'
import { avisar } from '@/componentes/tarefas/avisar'
import { Button } from '@/components/ui/button'
import { marcarTrabalhadoHojeAcao } from '@/acoes/clientes'

/** Botão do cartão: "já trabalhei neste cliente hoje". Zera à meia-noite (a marca vale só para o dia). */
export function BotaoTrabalhado({ clienteId, nome, marcado, className }: { clienteId: string; nome: string; marcado: boolean; className?: string }) {
  const router = useRouter()
  const [exibido, definir] = useOptimistic(marcado)
  const [, iniciar] = useTransition()
  return (
    <Button
      variant={exibido ? 'secondary' : 'primary'}
      icon={exibido ? Check : undefined}
      aria-pressed={exibido}
      aria-label={exibido ? `Tirar a marca de hoje em ${nome}` : `Marcar que trabalhei hoje em ${nome}`}
      title={exibido ? 'Você já trabalhou neste cliente hoje (clique para desmarcar)' : 'Marcar: já trabalhei neste cliente hoje'}
      // Não deixa o clique virar arraste do cartão nem abrir o cliente.
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => iniciar(async () => {
        definir(!exibido)
        avisar(await marcarTrabalhadoHojeAcao(clienteId, !exibido))
        router.refresh()
      })}
      className={className}
    >
      {exibido ? 'Trabalhado hoje' : 'Trabalhei hoje'}
    </Button>
  )
}
