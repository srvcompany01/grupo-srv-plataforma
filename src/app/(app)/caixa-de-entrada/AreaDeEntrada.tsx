'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Ic } from '@/componentes/app/Ic'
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
    <div className="mx-auto max-w-[900px] space-y-4 p-3">
      <section className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-borda-fraca px-3 py-2">
          <label className="flex items-center gap-2 text-[13px] font-semibold">
            De qual cliente é este material?
            <select value={clienteId} onChange={(e) => setClienteId(e.target.value)} aria-label="Cliente do material" className="campo min-w-48 w-auto font-semibold text-cliente">
              <option value="">Selecione o cliente…</option>
              {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
          <div role="tablist" className="segmentos ml-auto">
            {([['computador', 'Do computador', 'upload_file'], ['drive', 'Do Google Drive', 'cloud']] as const).map(([k, r, ic]) => (
              <button key={k} type="button" role="tab" aria-selected={aba === k} onClick={() => setAba(k)}><Ic n={ic} s={16} />{r}</button>
            ))}
          </div>
        </div>
        {aba === 'computador' ? (
          <EnviarVideos clienteId={clienteId} />
        ) : clienteId ? (
          <PainelDrive key={clienteId} clienteId={clienteId} configurado={driveConfigurado} emailDaConta={emailDaConta} />
        ) : (
          <p className="p-4 text-[13px] text-texto-3">Escolha o cliente acima para procurar na pasta dele no Google Drive.</p>
        )}
      </section>
      <ListaDaCaixa arvore={arvore} itens={visiveis} mostrarCliente={!clienteId} />
      <p className="text-center text-[12px] text-texto-3"><Link href="/caixa-de-entrada/configuracoes" className="inline-flex items-center gap-1 hover:underline font-medium text-cliente"><Ic n="settings" s={14} />Ficha de conteúdo e Google Drive</Link></p>
    </div>
  )
}
