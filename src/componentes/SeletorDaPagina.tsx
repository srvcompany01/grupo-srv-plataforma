'use client'

import { Suspense } from 'react'
import { useApp } from '@/components/shell/app-context'
import { ClienteNoEndereco } from '@/components/shell/ClienteNoEndereco'
import { ClientSelect } from '@/components/shell/ClientSelect'

/** A caixa de cliente das telas, nas páginas do servidor que filtram pelo endereço (?cliente=). */
export function SeletorDaPagina() {
  const { client, setClient } = useApp()
  return (
    <span className="w-64 max-sm:w-full">
      <ClientSelect />
      <Suspense><ClienteNoEndereco client={client} setClient={setClient} paginaEscolhe /></Suspense>
    </span>
  )
}
