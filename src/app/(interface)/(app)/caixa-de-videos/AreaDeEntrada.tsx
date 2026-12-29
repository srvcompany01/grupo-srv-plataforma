'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Cloud, Settings, Upload } from 'lucide-react'
import { Select } from '@/components/ui/field'
import { Card, EmptyState } from '@/components/ui/states'
import type { ItemDaCaixa } from '@/servicos/caixa-de-entrada'
import { EnviarVideos } from './EnviarVideos'
import type { EspacoParaDestino } from '@/dominio/destino-caixa'
import { ListaDaCaixa } from './ListaDaCaixa'
import { PainelDrive } from './PainelDrive'

/** A caixa em si: escolher de qual cliente é o material e arrastar. O Drive é a outra entrada; ficha e Drive ficam nas configurações. */
export function AreaDeEntrada({ arvore, clientes, itens, driveConfigurado, emailDaConta }: { arvore: EspacoParaDestino[]; clientes: { id: string; nome: string }[]; itens: ItemDaCaixa[]; driveConfigurado: boolean; emailDaConta: string | null }) {
  const [clienteId, setClienteId] = useState('')
  const [aba, setAba] = useState<'computador' | 'drive'>('computador')
  const visiveis = clienteId ? itens.filter((i) => i.clienteId === clienteId) : itens
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex flex-wrap items-center gap-2 font-medium max-sm:w-full">
          De qual cliente é este material?
          <span className="w-64 max-sm:w-full">
            <Select value={clienteId} onChange={(e) => setClienteId(e.target.value)} aria-label="Cliente do material">
              <option value="">Selecione o cliente…</option>
              {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </Select>
          </span>
        </label>
        <div role="tablist" className="inline-flex max-w-full overflow-x-auto rounded-lg bg-subtle p-0.5">
          {([['computador', 'Do computador', Upload], ['drive', 'Do Google Drive', Cloud]] as const).map(([k, r, Icone]) => (
            <button key={k} type="button" role="tab" aria-selected={aba === k} onClick={() => setAba(k)} className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium max-md:min-h-9 ${aba === k ? 'bg-surface text-ink ring-1 ring-line' : 'text-muted hover:text-ink'}`}><Icone className="h-3.5 w-3.5" aria-hidden />{r}</button>
          ))}
        </div>
        <Link href="/caixa-de-videos/configuracoes" className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-medium text-muted hover:bg-hover hover:text-ink"><Settings className="h-4 w-4" aria-hidden />Configurações</Link>
      </div>
      {aba === 'computador' ? (
        <EnviarVideos clienteId={clienteId} />
      ) : clienteId ? (
        <PainelDrive key={clienteId} clienteId={clienteId} configurado={driveConfigurado} emailDaConta={emailDaConta} />
      ) : (
        <Card><EmptyState icon={Cloud} title="Escolha o cliente" text="Escolha o cliente acima para procurar na pasta dele no Google Drive." /></Card>
      )}
      <ListaDaCaixa arvore={arvore} itens={visiveis} mostrarCliente={!clienteId} />
      <p className="text-center text-xs text-faint"><Link href="/caixa-de-videos/configuracoes" className="inline-flex items-center gap-1 font-medium text-link hover:underline"><Settings className="h-3.5 w-3.5" aria-hidden />Ficha de conteúdo e Google Drive</Link></p>
    </div>
  )
}
