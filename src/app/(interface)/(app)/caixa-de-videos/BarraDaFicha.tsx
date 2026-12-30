'use client'

import { useRouter } from 'next/navigation'
import { Toolbar } from '@/components/blocks'
import { Button } from '@/components/ui/button'
import { SeletorDaPagina } from '@/componentes/SeletorDaPagina'

export function BarraDaFicha() {
  const router = useRouter()
  return <Toolbar><SeletorDaPagina /><Button variant="ghost" className="ml-auto" onClick={() => router.push('/caixa-de-videos')}>Voltar à caixa</Button></Toolbar>
}
