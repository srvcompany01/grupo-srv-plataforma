'use client'

import { Send } from 'lucide-react'
import { EnviarRelatorio } from '@/componentes/relatorios/EnviarRelatorio'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/componentes/ui/dialog'

/** Gera o relatório do cliente (link, texto do WhatsApp e PDF) numa janela. */
export function BotaoEnviar({ clienteId, nome, hoje, temWhatsapp }: { clienteId: string; nome: string; hoje: string; temWhatsapp: boolean }) {
  return (
    <Dialog>
      <DialogTrigger className="botao"><Send /> Enviar relatório</DialogTrigger>
      <DialogContent className="w-[min(680px,calc(100vw-32px))]">
        <DialogHeader>
          <DialogTitle>Enviar relatório</DialogTitle>
          <DialogDescription>{nome}: link e texto do WhatsApp para o cliente, com opção de PDF.</DialogDescription>
        </DialogHeader>
        <EnviarRelatorio clienteId={clienteId} hoje={hoje} temWhatsapp={temWhatsapp} />
      </DialogContent>
    </Dialog>
  )
}
