'use client'

import { usePathname } from 'next/navigation'
import { CabecalhoPagina } from '@/componentes/CabecalhoPagina'
import { MODULOS } from '@/dominio/modulos'

const TELAS = MODULOS.find((m) => m.id === 'config')?.telas ?? []

/** Título da tela de configuração aberta. A troca entre elas é feita no painel lateral. */
export function TituloConfig() {
  const caminho = usePathname()
  return <CabecalhoPagina titulo={TELAS.find((t) => caminho === t.href || caminho.startsWith(`${t.href}/`))?.rotulo ?? 'Configurações'} />
}
