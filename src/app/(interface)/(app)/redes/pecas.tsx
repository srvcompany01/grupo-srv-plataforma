'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { LayoutGrid } from 'lucide-react'
import { NetLogo, Table, Toolbar } from '@/components/blocks'
import { useApp } from '@/components/shell/app-context'
import { Badge, ClientDot } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Select } from '@/components/ui/field'
import { Card } from '@/components/ui/states'
import { SeletorDaPagina } from '@/componentes/SeletorDaPagina'

export function BarraDasRedes({ panorama }: { panorama: ReactNode }) {
  const [aberto, setAberto] = useState(false)
  return (
    <Toolbar>
      <SeletorDaPagina />
      <Button variant="ghost" icon={LayoutGrid} className="ml-auto" onClick={() => setAberto(true)}>Panorama dos clientes</Button>
      <Dialog open={aberto} onClose={() => setAberto(false)} title="Panorama dos clientes" variant="medium">{panorama}</Dialog>
    </Toolbar>
  )
}

export function BarraDaRede({ slug, nome, redes }: { slug: string; nome: string; redes: { slug: string; nome: string; conectada: boolean }[] }) {
  const router = useRouter()
  const { client } = useApp()
  return (
    <Toolbar>
      <NetLogo name={nome === 'X (Twitter)' ? 'X' : nome} size={32} />
      <span className="w-56">
        <Select aria-label="Rede" value={slug} onChange={(e) => router.push(`/redes/${e.target.value}${client === 'all' ? '' : `?cliente=${client}`}`)}>
          {redes.map((r) => <option key={r.slug} value={r.slug}>{r.nome}{r.conectada ? '' : ' (em breve)'}</option>)}
        </Select>
      </span>
      <span className="ml-auto max-sm:w-full"><SeletorDaPagina /></span>
    </Toolbar>
  )
}

export function BotaoIr({ para, children }: { para: string; children: ReactNode }) {
  const router = useRouter()
  return <Button className="self-start" onClick={() => router.push(para)}>{children}</Button>
}

export function ClientesDaRede({ rede, conectavel, clientes }: { rede: string; conectavel: boolean; clientes: { id: string; nome: string; on: boolean }[] }) {
  const { setClient } = useApp()
  return (
    <Card title="Clientes">
      <ul className="divide-y divide-line">
        {clientes.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-2 py-1.5">
            <ClientDot id={c.id} /><span className="min-w-0 flex-1 truncate">{c.nome}</span>
            <Badge tone={c.on ? 'ok' : 'neutral'}>{c.on ? 'Conectado' : conectavel ? 'Não conectado' : 'Aguardando integração'}</Badge>
            {c.on && rede === 'instagram' && <Link href={`/insights?cliente=${c.id}`} className="text-xs font-medium text-link hover:underline">Ver insights</Link>}
            {c.on && rede === 'gmn' && <Link href={`/gmn?cliente=${c.id}`} className="text-xs font-medium text-link hover:underline">Ver perfil</Link>}
            <Button size="sm" onClick={() => setClient(c.id)}>Ver resultados</Button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function Publicacoes({ posts }: { posts: { id: string; titulo: string; formato: string; data: string; ordem: string; situacao: string; tom: 'ok' | 'bad' | 'warn' | 'neutral' }[] }) {
  const router = useRouter()
  return (
    <Card title="Publicações">
      <Table label="Publicações" rows={posts} onOpen={(p) => router.push(`/tarefas/${p.id}`)} empty="Ainda não há posts deste cliente nesta rede." columns={[
        { id: 't', name: 'Post', render: (p) => p.titulo },
        { id: 'f', name: 'Formato', render: (p) => p.formato },
        { id: 'd', name: 'Data', render: (p) => p.data, sort: (p) => p.ordem },
        { id: 's', name: 'Situação', render: (p) => <Badge tone={p.tom}>{p.situacao}</Badge> },
      ]} />
    </Card>
  )
}
