'use client'

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/componentes/ui/dialog'
import { ATALHOS_DE_NAVEGACAO } from '@/dominio/paleta'
import { Tecla } from './pecas'

const atalhos = (comEmma: boolean): { teclas: string[]; rotulo: string }[] => [
  { teclas: ['Ctrl', 'K'], rotulo: 'Busca rápida' },
  { teclas: ['C'], rotulo: 'Criar tarefa' },
  ...(comEmma ? [{ teclas: ['E'], rotulo: 'Abrir ou fechar a Emma' }] : []),
  { teclas: ['['], rotulo: 'Mostrar ou ocultar o painel lateral' },
  ...ATALHOS_DE_NAVEGACAO.map((a) => ({ teclas: ['G', a.tecla.toUpperCase()], rotulo: a.rotulo })),
  { teclas: ['Shift', 'D'], rotulo: 'Alternar tema claro e escuro' },
  { teclas: ['?'], rotulo: 'Ver estes atalhos' },
  { teclas: ['Esc'], rotulo: 'Fechar janela ou menu' },
]

/** Lista dos atalhos de teclado (aparece com "?", pela faixa de ícones e pelo menu do perfil). */
export function AtalhosDialog({ aberto, aoMudar, comEmma }: { aberto: boolean; aoMudar: (aberto: boolean) => void; comEmma: boolean }) {
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Atalhos de teclado</DialogTitle></DialogHeader>
        <dl className="flex flex-col divide-y divide-line overflow-y-auto">
          {atalhos(comEmma).map((a) => (
            <div key={a.rotulo} className="flex items-center gap-3 py-1.5">
              <dt className="min-w-0 flex-1">{a.rotulo}</dt>
              <dd className="flex shrink-0 gap-1">{a.teclas.map((t) => <Tecla key={t}>{t}</Tecla>)}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-faint">No Mac, use ⌘ no lugar de Ctrl.</p>
      </DialogContent>
    </Dialog>
  )
}
