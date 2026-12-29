'use client'

import { Layers3 } from 'lucide-react'
import { SeletorDeIcone } from '@/components/ui/seletor-icone'
import { ICONE_PADRAO } from '@/dominio/aparencia'
import { rotulo } from '@/lib/ui'
import { SeletorCor } from './SeletorCor'

/** Cor (paleta ou #HEX livre) e ícone do campo, com a opção de ficar sem ícone (só o nome, na cor escolhida). */
export function AparenciaCampo({ cor, aoMudarCor, icone, aoMudarIcone, iconePadrao }: { cor: string; aoMudarCor: (cor: string) => void; icone: string; aoMudarIcone: (icone: string) => void; iconePadrao: string }) {
  return (
    <>
      <div className="space-y-1"><span className={rotulo}>Cor</span><SeletorCor cor={cor} onChange={aoMudarCor} /></div>
      <div className="space-y-1">
        <span className={rotulo}>Ícone</span>
        <SeletorDeIcone icone={icone || iconePadrao} padrao={Layers3} aoMudar={(i) => aoMudarIcone(i === ICONE_PADRAO ? iconePadrao : i)} />
      </div>
    </>
  )
}
