'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

export function CopiarTexto({ texto, rotulo = 'Copiar' }: { texto: string; rotulo?: string }) {
  const [copiado, setCopiado] = useState(false)
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      window.prompt('Copie o texto:', texto)
    }
  }
  return (
    <button
      type="button"
      onClick={copiar}
      className={`botao botao-mini botao-fantasma ${copiado ? 'text-ok' : ''}`}
    >
      {copiado ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {copiado ? 'Copiado' : rotulo}
    </button>
  )
}
