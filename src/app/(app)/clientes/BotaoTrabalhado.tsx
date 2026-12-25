'use client'

import { Check } from 'lucide-react'
import { useOptimistic, useTransition } from 'react'
import { avisar } from '@/componentes/tarefas/avisar'
import { marcarTrabalhadoHojeAcao } from './acoes'

/**
 * "Já trabalhei neste cliente hoje". Zera à meia-noite (a marca vale só para o dia).
 * No cartão da galeria é só o ícone, no canto; na página do cliente (`texto`) é um botão normal.
 */
export function BotaoTrabalhado({ clienteId, nome, marcado, texto = false }: { clienteId: string; nome: string; marcado: boolean; texto?: boolean }) {
  const [exibido, definir] = useOptimistic(marcado)
  const [, iniciar] = useTransition()
  const alternar = () => iniciar(async () => {
    definir(!exibido)
    avisar(await marcarTrabalhadoHojeAcao(clienteId, !exibido))
  })
  if (texto) return <button type="button" aria-pressed={exibido} onClick={alternar} className={exibido ? 'botao' : 'botao botao-primario'}>{exibido ? 'Marcado hoje' : 'Trabalhei hoje'}</button>
  return (
    <button
      type="button"
      aria-pressed={exibido}
      aria-label={exibido ? `Tirar a marca de hoje em ${nome}` : `Marcar que trabalhei hoje em ${nome}`}
      title={exibido ? 'Você já trabalhou neste cliente hoje (clique para desmarcar)' : 'Marcar: já trabalhei neste cliente hoje'}
      // Não deixa o clique virar arraste do cartão nem abrir o cliente.
      onPointerDown={(e) => e.stopPropagation()}
      onClick={alternar}
      className={`absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full shadow-sm transition ${exibido ? 'bg-sucesso text-claro' : 'bg-white/90 text-texto-3 hover:bg-white hover:text-sucesso'}`}
    >
      <Check className="h-3.5 w-3.5" strokeWidth={3} />
    </button>
  )
}
