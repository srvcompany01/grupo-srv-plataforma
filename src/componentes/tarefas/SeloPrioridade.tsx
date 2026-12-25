import { Prioridade as Bandeira } from '@/componentes/ui/blocos'
import type { Prioridade } from '@/dominio/tarefas'

/** Prioridade só para leitura: bandeira na cor do nível e o nome escrito, para a cor não ser o único sinal. */
export function SeloPrioridade({ prioridade }: { prioridade: Prioridade }) {
  return <Bandeira nivel={prioridade} />
}
