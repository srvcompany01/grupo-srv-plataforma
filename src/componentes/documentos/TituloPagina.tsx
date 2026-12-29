'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { atualizarPaginaAcao } from '@/acoes/documentos'
import { avisar } from '@/componentes/tarefas/avisar'

/** Título da página: salva ao sair do campo. */
export function TituloPagina({ id, inicial, podeEditar }: { id: string; inicial: string; podeEditar: boolean }) {
  const router = useRouter()
  const [valor, setValor] = useState(inicial)
  const [, iniciar] = useTransition()
  return (
    <input
      value={valor}
      readOnly={!podeEditar}
      maxLength={200}
      onChange={(e) => setValor(e.target.value)}
      onBlur={() => {
        if (valor === inicial) return
        iniciar(async () => {
          if (avisar(await atualizarPaginaAcao(id, { titulo: valor }))) router.refresh()
        })
      }}
      placeholder="Sem título"
      className="mx-auto block w-full max-w-3xl bg-transparent px-10 pt-5 text-2xl font-semibold text-ink outline-none placeholder:text-faint"
    />
  )
}
