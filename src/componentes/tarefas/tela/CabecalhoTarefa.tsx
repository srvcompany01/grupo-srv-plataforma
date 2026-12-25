'use client'

import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { Archive, ArrowRightLeft, CornerDownRight, Link2, Maximize2, MoreHorizontal } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { arquivarTarefaAcao, atualizarTarefaAcao, moverParaListaAcao } from '@/app/(app)/tarefas/acoes'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/componentes/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/componentes/ui/dropdown-menu'
import { rotuloMes } from '@/dominio/formatar'
import type { TarefaCompleta } from '@/servicos/tarefas'
import { BotaoIcone } from '@/componentes/app/pecas'
import { avisar } from '../avisar'
import type { ListaOpcao } from './TelaTarefa'

export function CabecalhoTarefa({ tarefa: t, listas, podeGerir, emJanela }: { tarefa: TarefaCompleta; listas: ListaOpcao[]; podeGerir: boolean; emJanela: boolean }) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const confirmar = useConfirmar()
  const [titulo, setTitulo] = useState(t.titulo)
  const [movendo, setMovendo] = useState(false)
  const ehSubtarefa = !!t.paiId

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/tarefas/${t.id}`)
      toast.success('Link copiado')
    } catch {
      toast.error('Não foi possível copiar o link.')
    }
  }

  async function mover(destinoId: string) {
    const destino = listas.find((l) => l.id === destinoId)
    if (!destino || destino.id === t.lista.id) return
    const aviso = destino.clienteId !== t.lista.clienteId ? (destino.clienteNome ? `Atenção: a tag do cliente muda para @${destino.clienteNome}.` : 'Atenção: a tag do cliente será removida (a lista de destino não tem cliente).') : undefined
    if (!(await confirmar({ titulo: `Mover a tarefa (e as subtarefas) para "${destino.nome}"?`, descricao: aviso, confirmar: 'Mover' }))) return
    iniciar(async () => {
      if (avisar(await moverParaListaAcao(t.id, destino.id), true)) setMovendo(false)
    })
  }

  return (
    <div className="flex flex-col gap-1">
      {t.paiId && (
        <Link href={`/tarefas/${t.pai?.id ?? t.paiId}`} className="flex min-w-0 items-center gap-1 self-start px-1 text-xs text-muted hover:underline">
          <CornerDownRight size={13} aria-hidden="true" className="shrink-0" /><span className="truncate">{t.pai ? `Subtarefa de ${t.pai.titulo}` : 'Subtarefa de uma tarefa mãe'}</span>
        </Link>
      )}
      <div className="flex items-start gap-1.5">
        <input
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          onBlur={() => {
            if (titulo.trim() && titulo !== t.titulo) iniciar(async () => void avisar(await atualizarTarefaAcao(t.id, { titulo })))
          }}
          aria-label="Título da tarefa"
          className="ta-titulo"
        />
        {/* Link comum de propósito: recarrega e sai da janela para a página inteira. */}
        {emJanela && <a href={`/tarefas/${t.id}`} className="botao botao-mini" aria-label="Abrir como página"><Maximize2 size={14} aria-hidden="true" /><span className="max-sm:hidden">Abrir como página</span></a>}
        <BotaoIcone rotulo="Copiar link da tarefa" icone={Link2} onClick={copiarLink} />
        {(!ehSubtarefa || podeGerir) && (
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Mais ações" className="botao botao-fantasma botao-icone"><MoreHorizontal size={16} aria-hidden="true" /></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {!ehSubtarefa && <DropdownMenuItem onSelect={() => setMovendo(true)}><ArrowRightLeft /> Mover para lista</DropdownMenuItem>}
              {podeGerir && (
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={async () =>
                    (await confirmar({ titulo: 'Arquivar esta tarefa?', descricao: 'Ela some das listas.', confirmar: 'Arquivar', perigo: true })) &&
                    iniciar(async () => {
                      if (!avisar(await arquivarTarefaAcao(t.id), true)) return
                      if (emJanela) router.back()
                      else router.push(`/listas/${t.lista.id}`)
                    })
                  }
                >
                  <Archive /> Arquivar tarefa
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <p className="px-1 text-xs text-faint">
        SRV-{t.id.slice(0, 4).toUpperCase()} em <Link href={`/listas/${t.lista.id}`} className="hover:underline">{t.lista.nome}</Link>
        {t.lista.mes && `, ${rotuloMes(t.lista.mes)}`}
      </p>

      <Dialog open={movendo} onOpenChange={setMovendo}>
        <DialogContent>
          <DialogTitle>Mover para lista</DialogTitle>
          <DialogDescription>A tarefa e as subtarefas vão para a lista escolhida.</DialogDescription>
          <select aria-label="Lista de destino" className="w-full" value={t.lista.id} disabled={pendente} onChange={(e) => mover(e.target.value)}>
            {listas.map((l) => (
              <option key={l.id} value={l.id}>
                {l.espacoNome} › {l.nome}{l.clienteNome ? ` · @${l.clienteNome}` : ''}
                {l.mes ? ` · ${rotuloMes(l.mes)}` : ''}
              </option>
            ))}
          </select>
          <div className="flex justify-end"><button type="button" className="botao" onClick={() => setMovendo(false)}>Cancelar</button></div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
