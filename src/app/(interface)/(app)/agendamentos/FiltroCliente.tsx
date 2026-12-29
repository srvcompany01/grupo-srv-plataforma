'use client'

import { useRouter } from 'next/navigation'
import { Select } from '@/components/ui/field'

/** Filtro por cliente em caixa seletora: cada opção já traz o endereço (mantém a visão e o mês). */
export function FiltroCliente({ atual, opcoes }: { atual: string; opcoes: { valor: string; nome: string; href: string }[] }) {
  const router = useRouter()
  return (
    <span className="w-64 max-sm:w-full">
      <Select value={atual} aria-label="Filtrar por cliente" onChange={(e) => { const o = opcoes.find((x) => x.valor === e.target.value); if (o) router.push(o.href) }}>
        {opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.nome}</option>)}
      </Select>
    </span>
  )
}
