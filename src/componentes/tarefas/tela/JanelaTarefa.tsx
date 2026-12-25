'use client'

import { X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Dialog as Janela } from 'radix-ui'
import { BotaoIcone } from '@/componentes/app/pecas'
import './tarefa.css'

/**
 * Janela larga no centro para a rota interceptada da tarefa. A tela de trás continua clicável:
 * abrir outra tarefa só troca o conteúdo. Esc ou o botão fecham e voltam para a página de origem.
 */
export function JanelaTarefa({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  return (
    <Janela.Root open modal={false} onOpenChange={(aberto) => !aberto && router.back()}>
      <Janela.Portal>
        <Janela.Content
          className="ta-janela"
          // Clicar na lista atrás não fecha o painel (abrir outra tarefa só troca o conteúdo).
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <div className="flex shrink-0 items-center gap-2 border-b border-line py-2 pl-4 pr-2">
            <Janela.Title className="min-w-0 flex-1 truncate text-base font-semibold">Tarefa</Janela.Title>
            <Janela.Description className="sr-only">Campos, descrição, comentários e histórico da tarefa</Janela.Description>
            <BotaoIcone rotulo="Fechar" icone={X} onClick={() => router.back()} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
        </Janela.Content>
      </Janela.Portal>
    </Janela.Root>
  )
}
