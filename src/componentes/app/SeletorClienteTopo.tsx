'use client'

import { Check, ChevronDown } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover'
import { filtraPorCliente } from '@/dominio/modulos'
import { juntar, PontoCliente } from './pecas'

export type ClienteTopo = { id: string; nome: string; cor: string }

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Cliente em uso: o do filtro da tela (`?cliente=`) ou o da página dele. */
export function useClienteAtual(): string | null {
  const caminho = usePathname()
  const params = useSearchParams()
  if (filtraPorCliente(caminho)) return params.get('cliente')
  const id = /^\/clientes\/([^/]+)/.exec(caminho)?.[1]
  return id && id !== 'relatorio' ? id : null
}

/**
 * Seletor único de cliente, no topo. Nas telas que filtram por cliente ele troca o filtro da própria tela (os outros filtros ficam);
 * nas demais deixa claro que a tela não separa por cliente e abre a página do cliente escolhido.
 */
export function SeletorClienteTopo({ clientes }: { clientes: ClienteTopo[] }) {
  const router = useRouter()
  const caminho = usePathname()
  const params = useSearchParams()
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const filtra = filtraPorCliente(caminho)
  const atualId = useClienteAtual()
  const atual = clientes.find((c) => c.id === atualId) ?? null
  const achados = clientes.filter((c) => semAcento(c.nome).includes(semAcento(busca.trim())))

  const escolher = (id: string | null) => {
    setAberto(false)
    if (filtra) {
      const q = new URLSearchParams(params.toString())
      if (id) q.set('cliente', id)
      else q.delete('cliente')
      // O que estava aberto era de um cliente só (post, local do Google): não vale para o próximo.
      for (const chave of ['post', 'lugar', 'varredura']) q.delete(chave)
      const texto = q.toString()
      router.push(texto ? `${caminho}?${texto}` : caminho)
    } else {
      // De um cliente para outro, a mesma aba continua aberta.
      const aba = /^\/clientes\/[^/]+$/.test(caminho) ? params.get('aba') : null
      router.push(id ? `/clientes/${id}${aba ? `?aba=${encodeURIComponent(aba)}` : ''}` : '/clientes')
    }
  }
  const opcao = (id: string | null, nome: string, cor?: string) => {
    const marcado = (atual?.id ?? null) === id
    return (
      <button key={id ?? 'todos'} type="button" aria-current={marcado || undefined} onClick={() => escolher(id)} className={juntar('flex min-h-8 w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-hover max-md:min-h-11', marcado && 'bg-tint text-tint-ink')}>
        {id && <PontoCliente cor={cor} />}
        <span className="min-w-0 flex-1 truncate">{nome}</span>
        {marcado && <Check size={14} aria-hidden="true" />}
      </button>
    )
  }

  return (
    <Popover open={aberto} onOpenChange={(v) => { setAberto(v); if (v) setBusca('') }}>
      <PopoverTrigger className="flex h-8 w-full items-center gap-2 rounded-lg border border-line-strong bg-surface px-2.5 text-left hover:bg-hover max-md:h-10">
        <PontoCliente cor={atual?.cor} />
        <span className={juntar('min-w-0 flex-1 truncate font-medium', !atual && !filtra && 'text-muted')}><span className="sr-only">Cliente: </span>{atual?.nome ?? 'Todos os clientes'}</span>
        <ChevronDown size={14} aria-hidden="true" className="shrink-0 text-faint" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-1.5">
        <input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cliente" aria-label="Buscar cliente" className="campo" />
        {!filtra && <p className="px-2 pb-1 pt-2 text-xs text-faint">Esta tela não separa por cliente. Escolher um cliente abre a página dele.</p>}
        <div className="mt-1 max-h-64 overflow-y-auto">
          {!busca.trim() && opcao(null, 'Todos os clientes')}
          {achados.map((c) => opcao(c.id, c.nome, c.cor))}
          {achados.length === 0 && <p className="px-2 py-3 text-muted">{clientes.length ? 'Nenhum cliente com esse nome.' : 'Nenhum cliente cadastrado.'}</p>}
        </div>
      </PopoverContent>
    </Popover>
  )
}
