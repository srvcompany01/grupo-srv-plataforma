'use client'

import { MOTIVOS_DE_AJUSTE } from '@/dominio/ajuste'

export function MotivosDeAjuste({ escolhidos, mudar }: { escolhidos: string[]; mudar: (m: string[]) => void }) {
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="mb-2 text-sm font-medium">Por qual motivo você quer pedir ajuste?</legend>
      {MOTIVOS_DE_AJUSTE.map((m) => {
        const ligado = escolhidos.includes(m)
        return (
          <button key={m} type="button" aria-pressed={ligado} onClick={() => mudar(ligado ? escolhidos.filter((x) => x !== m) : [...escolhidos, m])}
            className={`rounded-full border px-3 py-1.5 text-sm ${ligado ? 'border-transparent bg-neutral-700 text-white' : 'border-neutral-300'}`}>
            {m}
          </button>
        )
      })}
    </fieldset>
  )
}
