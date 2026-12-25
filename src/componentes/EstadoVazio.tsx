import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Vazio } from './ui/blocos'

/** Bloco padrão para lista sem itens: diz o que falta e, se houver, oferece a ação para preencher. */
export function EstadoVazio({ icone, titulo, descricao, children }: { icone?: LucideIcon; titulo: string; descricao?: string; children?: ReactNode }) {
  return <Vazio icone={icone} titulo={titulo} texto={descricao} acao={children} />
}
