import { Avatar } from '@/componentes/Avatar'
import type { Pessoa } from '@/dominio/tarefas'

/** Avatares lado a lado (até 3 + contador). */
export function Pessoas({ pessoas, tamanho = 'size-[22px] text-[10px]' }: { pessoas: Pessoa[]; tamanho?: string }) {
  return (
    <span className="flex shrink-0 gap-1" title={pessoas.map((p) => p.nome).join(', ')}>
      {pessoas.slice(0, 3).map((p) => <Avatar key={p.id} nome={p.nome || '?'} tamanho={tamanho} />)}
      {pessoas.length > 3 && <span className="self-center text-xs text-faint">+{pessoas.length - 3}</span>}
    </span>
  )
}
