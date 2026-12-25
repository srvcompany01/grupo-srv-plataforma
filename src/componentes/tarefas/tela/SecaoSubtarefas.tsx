'use client'

import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { criarTarefaAcao } from '@/app/(app)/tarefas/acoes'
import { Cartao } from '@/componentes/ui/blocos'
import type { StatusLista } from '@/dominio/tarefas'
import type { TarefaCompleta } from '@/servicos/tarefas'
import { avisar } from '../avisar'
import { EditorVencimento } from '../EditorVencimento'
import { SeletorStatus } from '../SeletorStatus'

export function SecaoSubtarefas({ tarefa: t, status, euId, hoje }: { tarefa: TarefaCompleta; status: StatusLista[]; euId: string; hoje: string }) {
  const [titulo, setTitulo] = useState('')
  const [pendente, iniciar] = useTransition()
  const feitas = t.subtarefas.filter((s) => s.concluidaEm).length
  return (
    <Cartao titulo="Subtarefas" acao={<span className="text-xs text-muted">{feitas} de {t.subtarefas.length}</span>}>
      <ul className="flex flex-col">
        {t.subtarefas.map((s) => (
          <li key={s.id} className="flex min-h-10 items-center gap-2 border-b border-line py-1 last:border-0">
            <SeletorStatus tarefaId={s.id} statusId={s.statusId} opcoes={status} />
            <Link href={`/tarefas/${s.id}`} className={`min-w-0 flex-1 truncate hover:underline ${s.concluidaEm ? 'text-muted' : ''}`}>{s.titulo}</Link>
            <EditorVencimento tarefaId={s.id} prazo={s.prazo} horario={s.horario} concluida={!!s.concluidaEm} hoje={hoje} />
          </li>
        ))}
      </ul>
      <form
        className={`flex gap-2 ${t.subtarefas.length ? 'mt-2' : ''}`}
        onSubmit={(e) => {
          e.preventDefault()
          if (!titulo.trim()) return
          iniciar(async () => {
            if (avisar(await criarTarefaAcao({ listaId: t.lista.id, titulo, responsaveis: [euId], paiId: t.id }))) setTitulo('')
          })
        }}
      >
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Nova subtarefa" aria-label="Nova subtarefa" className="min-w-0 flex-1" />
        <button className="botao" disabled={pendente || !titulo.trim()}><Plus size={15} aria-hidden="true" />Adicionar</button>
      </form>
    </Cartao>
  )
}
