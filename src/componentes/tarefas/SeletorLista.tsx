'use client'

import { useRouter } from 'next/navigation'
import { useCasca } from '@/componentes/app/contexto-casca'
import { itensDaNavegacao } from '@/dominio/paleta'

/** Troca a lista aberta. As opções são as mesmas listas da árvore de espaços (a pessoa só vê as que pode abrir). */
export function SeletorLista({ listaId, nome }: { listaId: string; nome: string }) {
  const router = useRouter()
  const { navegacao } = useCasca()
  const listas = itensDaNavegacao(navegacao).filter((i) => i.tipo === 'lista')
  return (
    <select aria-label="Lista aberta" value={listaId} onChange={(e) => router.push(`/listas/${e.target.value}`)} className="campo w-56 max-sm:grow max-sm:basis-1/2">
      {!listas.some((l) => l.id === listaId) && <option value={listaId}>{nome}</option>}
      {listas.map((l) => <option key={l.id} value={l.id}>{l.rotulo}</option>)}
    </select>
  )
}
