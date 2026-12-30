'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Cloud, Settings } from 'lucide-react'
import { Toolbar } from '@/components/blocks'
import { useApp } from '@/components/shell/app-context'
import { ClientSelect } from '@/components/shell/ClientSelect'
import { Button } from '@/components/ui/button'
import { Card, EmptyState } from '@/components/ui/states'
import { Segmented } from '@/components/ui/tabs'
import type { ItemDaCaixa } from '@/servicos/caixa-de-entrada'
import { EnviarVideos } from './EnviarVideos'
import type { EspacoParaDestino } from '@/dominio/destino-caixa'
import { ListaDaCaixa } from './ListaDaCaixa'
import { PainelDrive } from './PainelDrive'

/** A caixa em si: escolher de qual cliente é o material e arrastar. O Drive é a outra entrada; ficha e Drive ficam nas configurações. */
export function AreaDeEntrada({ arvore, clientes, itens, driveConfigurado, emailDaConta }: { arvore: EspacoParaDestino[]; clientes: { id: string; nome: string }[]; itens: ItemDaCaixa[]; driveConfigurado: boolean; emailDaConta: string | null }) {
  const router = useRouter()
  const { client } = useApp()
  const [aba, setAba] = useState('computador')
  // Só cliente ativo recebe material.
  const clienteId = clientes.some((c) => c.id === client) ? client : ''
  const visiveis = client === 'all' ? itens : itens.filter((i) => i.clienteId === client)
  return (
    <div className="flex flex-col gap-3">
      <Toolbar>
        <span className="w-64 max-sm:w-full"><ClientSelect /></span>
        <Segmented label="Origem do material" value={aba} onChange={setAba} items={[{ id: 'computador', name: 'Do computador' }, { id: 'drive', name: 'Do Google Drive' }]} />
        <Button variant="ghost" icon={Settings} className="ml-auto" onClick={() => router.push('/caixa-de-videos/configuracoes')}>Configurações da caixa</Button>
      </Toolbar>
      {aba === 'computador' ? (
        <EnviarVideos clienteId={clienteId} />
      ) : clienteId ? (
        <PainelDrive key={clienteId} clienteId={clienteId} configurado={driveConfigurado} emailDaConta={emailDaConta} />
      ) : (
        <Card><EmptyState icon={Cloud} title="Escolha o cliente" text="Escolha o cliente acima para procurar na pasta dele no Google Drive." /></Card>
      )}
      <ListaDaCaixa arvore={arvore} itens={visiveis} />
    </div>
  )
}
