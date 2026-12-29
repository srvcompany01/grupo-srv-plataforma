'use client'

import { SeletorDeCor } from '@/components/ui/seletor-cor'

/** Só a cor (paleta e Hex), no mesmo seletor usado no resto da plataforma. */
export function SeletorCor({ cor, onChange }: { cor: string; onChange: (cor: string) => void }) {
  return <SeletorDeCor cor={cor} semEfeito aoMudar={(nova) => onChange(nova)} />
}
