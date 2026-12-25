'use client'

import { Paperclip, Upload } from 'lucide-react'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { comentarAcao, prepararEnvioAnexoAcao } from '@/app/(app)/tarefas/acoes'
import { Cartao } from '@/componentes/ui/blocos'
import { MAX_ANEXOS, validarAnexo } from '@/dominio/anexos'
import type { Comentario, NovoAnexo } from '@/servicos/comentarios'
import { avisar } from '../avisar'
import { enviarAnexo } from './enviarAnexo'
import { tamanhoLegivel } from './ListaAnexos'

/** Todos os arquivos da tarefa num lugar só. Eles moram nos comentários; o que entra por aqui vira um comentário interno. */
export function SecaoAnexos({ tarefaId, comentarios }: { tarefaId: string; comentarios: Comentario[] }) {
  const [sobre, setSobre] = useState(false)
  const [progresso, setProgresso] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const anexos = comentarios.flatMap((c) => c.anexos.map((a) => ({ ...a, autor: c.autorNome })))
  const ocupado = pendente || progresso !== null

  const enviar = async (arquivos: File[]) => {
    if (!arquivos.length || ocupado) return
    if (arquivos.length > MAX_ANEXOS) return void toast.error(`Máximo de ${MAX_ANEXOS} arquivos por vez.`)
    const prontos: NovoAnexo[] = []
    for (const [i, arquivo] of arquivos.entries()) {
      try {
        const invalido = validarAnexo({ mime: arquivo.type, tamanho: arquivo.size })
        if (invalido) throw new Error(invalido)
        const vez = arquivos.length > 1 ? ` (${i + 1} de ${arquivos.length})` : ''
        setProgresso(`Enviando${vez}…`)
        prontos.push(await enviarAnexo((a) => prepararEnvioAnexoAcao(tarefaId, a), arquivo, arquivo.name, (pct) => setProgresso(`Enviando${vez} ${pct}%`)))
      } catch (e) {
        toast.error(`${arquivo.name}: ${(e as Error).message}`)
      }
    }
    setProgresso(null)
    if (prontos.length) iniciar(async () => void avisar(await comentarAcao(tarefaId, '', true, [], prontos)))
  }

  return (
    <Cartao titulo="Anexos">
      {anexos.map((a) => (
        <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="flex min-h-10 items-center gap-2 border-b border-line py-1 hover:bg-hover" title={`Enviado por ${a.autor}`}>
          <Paperclip size={14} aria-hidden="true" className="shrink-0 text-faint" /><span className="min-w-0 flex-1 truncate">{a.nome}</span><span className="shrink-0 text-xs text-faint">{tamanhoLegivel(a.tamanho)}</span>
        </a>
      ))}
      <label
        onDragOver={(e) => { e.preventDefault(); setSobre(true) }}
        onDragLeave={() => setSobre(false)}
        onDrop={(e) => { e.preventDefault(); setSobre(false); void enviar([...e.dataTransfer.files]) }}
        className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed px-4 py-5 text-center text-muted hover:bg-hover focus-within:outline-2 focus-within:outline-action ${anexos.length ? 'mt-2' : ''} ${sobre ? 'border-action bg-tint' : 'border-line-strong'}`}
      >
        <Upload size={18} aria-hidden="true" />
        <span className="font-medium text-ink" role="status">{progresso ?? (pendente ? 'Salvando…' : 'Anexar arquivo')}</span>
        <span className="text-xs">Arraste para cá ou clique para escolher. Entra como comentário interno.</span>
        <input type="file" multiple disabled={ocupado} className="sr-only" onChange={(e) => { void enviar([...(e.target.files ?? [])]); e.target.value = '' }} />
      </label>
    </Cartao>
  )
}
