'use client'

import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { BarChart3 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, useTransition } from 'react'
import { criarCliente, ordenarGaleriaAcao } from '@/acoes/clientes'
import { avisar } from '@/componentes/tarefas/avisar'
import { Grid, Toolbar } from '@/components/blocks'
import { useApp } from '@/components/shell/app-context'
import { ClientSelect } from '@/components/shell/ClientSelect'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { SearchInput } from '@/components/ui/field'
import { Card, EmptyState } from '@/components/ui/states'
import { estiloPreenchido, fundoSimples, type Aparencia } from '@/dominio/aparencia'
import { iniciais } from '@/dominio/clientes-galeria'
import type { Capa } from '@/servicos/clientes-galeria'
import { ROTULO_STATUS_CLIENTE, type StatusCliente } from '@/servicos/clientes-plataforma'
import { BotaoTrabalhado } from './BotaoTrabalhado'
import { FormCliente } from './FormCliente'

type Info = { id: string; nome: string; texto: string; cor?: string; aparencia?: Aparencia }
export type ItemDaGaleria = { id: string; nome: string; cor: string; status: StatusCliente; aparencia?: Aparencia; segmento: string | null; capa?: Capa; diasNoMes: number; trabalhadoHoje: boolean; info: Info[] }

function Cartao({ c, abertas, podeOrdenar, suprimirClique }: { c: ItemDaGaleria; abertas: number; podeOrdenar: boolean; suprimirClique: () => boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: c.id, disabled: !podeOrdenar })
  return (
    <article
      ref={setNodeRef}
      {...(podeOrdenar ? { ...attributes, ...listeners } : {})}
      tabIndex={-1}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      // Soltar depois de arrastar não pode abrir o cliente.
      onClickCapture={(e) => { if (suprimirClique()) { e.preventDefault(); e.stopPropagation() } }}
      className={`flex flex-col overflow-hidden rounded-xl border border-line bg-surface ${podeOrdenar ? 'cursor-grab touch-manipulation' : ''}`}
    >
      <div className="relative flex h-16 items-end justify-between gap-2 p-2" style={{ background: `linear-gradient(120deg, ${fundoSimples(c.cor, c.aparencia)}, #1c1d22 150%)` }}>
        {c.capa?.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- origem externa (Unsplash) ou URL assinada do R2
          <img src={c.capa.url} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
        ) : null}
        {c.capa?.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2
          <img src={c.capa.logo} alt={`Logo de ${c.nome}`} width={36} height={36} loading="lazy" className="relative size-9 rounded-lg bg-surface object-cover" />
        ) : (
          <span aria-hidden className="relative flex size-9 items-center justify-center rounded-lg bg-surface text-xs font-semibold">{iniciais(c.nome)}</span>
        )}
        {c.capa?.credito ? <span className="relative min-w-0 truncate text-[10px] text-white [text-shadow:0_1px_2px_rgb(0_0_0/.7)]">{c.capa.credito}</span> : null}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div>
          <Link href={`/clientes/${c.id}`} className="text-lg font-semibold hover:text-link">{c.nome}</Link>
          {c.segmento ? <p className="text-muted">{c.segmento}</p> : null}
        </div>
        <p><Badge tone={c.status === 'ativo' ? 'ok' : 'neutral'}>{ROTULO_STATUS_CLIENTE[c.status]}</Badge></p>
        {c.info.length ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-2 text-xs">
            {c.info.map((i) => (
              <div key={i.id} className="contents">
                <dt className="text-faint">{i.nome}</dt>
                <dd className="truncate" title={i.texto}>
                  {i.cor ? <span className="rounded-md px-1.5 font-medium" style={i.aparencia ? estiloPreenchido(i.cor, i.aparencia) : { background: `${i.cor}26`, color: i.cor }}>{i.texto}</span> : i.texto}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        <p className="flex flex-wrap gap-1.5"><Badge>{abertas} {abertas === 1 ? 'tarefa aberta' : 'tarefas abertas'}</Badge><Badge tone="tint">{c.diasNoMes} {c.diasNoMes === 1 ? 'dia' : 'dias'} no mês</Badge></p>
        <BotaoTrabalhado clienteId={c.id} nome={c.nome} marcado={c.trabalhadoHoje} className="mt-auto" />
      </div>
    </article>
  )
}

/** Galeria de clientes. Admin e gestores reorganizam segurando e arrastando; a ordem vale para toda a equipe. */
export function Galeria({ itens, podeCriar, hoje }: { itens: ItemDaGaleria[]; podeCriar: boolean; hoje: string }) {
  const app = useApp()
  const router = useRouter()
  const idContexto = useId()
  const [busca, setBusca] = useState('')
  const [novo, setNovo] = useState(false)
  const [ordem, setOrdem] = useState(itens.map((i) => i.id))
  const [, iniciar] = useTransition()
  const acabou = useRef(false)
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const porId = new Map(itens.map((i) => [i.id, i]))
  // Cliente novo (criado depois do arrasto) entra no fim; o que sumiu é ignorado.
  const ids = [...ordem.filter((id) => porId.has(id)), ...itens.map((i) => i.id).filter((id) => !ordem.includes(id))]
  const lista = ids.map((id) => porId.get(id)!).filter((c) => (app.client === 'all' || c.id === app.client) && c.nome.toLowerCase().includes(busca.trim().toLowerCase()))
  // Aba deixada aberta de um dia para o outro: ao voltar a ela depois da meia-noite, recarrega para as marcas de "hoje" zerarem.
  useEffect(() => {
    const aoVoltar = () => {
      if (document.visibilityState === 'visible' && new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belem' }).format(new Date()) !== hoje) router.refresh()
    }
    document.addEventListener('visibilitychange', aoVoltar)
    window.addEventListener('focus', aoVoltar)
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar)
      window.removeEventListener('focus', aoVoltar)
    }
  }, [hoje, router])

  const soltar = ({ active, over }: DragEndEvent) => {
    acabou.current = true
    setTimeout(() => { acabou.current = false }, 250)
    if (!over || active.id === over.id) return
    const proxima = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
    const anterior = ids
    setOrdem(proxima)
    iniciar(async () => {
      if (!avisar(await ordenarGaleriaAcao(proxima))) setOrdem(anterior)
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <Toolbar>
        <span className="w-64 max-sm:w-full"><ClientSelect /></span>
        <SearchInput aria-label="Buscar na galeria" placeholder="Buscar" className="w-52 max-sm:w-full" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <Button className="ml-auto" icon={BarChart3} onClick={() => router.push('/clientes/relatorio')}>Relatório de trabalho</Button>
        {podeCriar ? <Button variant="primary" onClick={() => setNovo(true)}>Novo cliente</Button> : null}
      </Toolbar>
      {lista.length === 0 ? (
        <Card><EmptyState title="Nenhum cliente" text={itens.length ? 'Mude a busca ou a seleção.' : podeCriar ? 'Use "Novo cliente" para cadastrar o primeiro.' : 'Nenhum cliente cadastrado ainda.'} /></Card>
      ) : null}
      <DndContext id={idContexto} sensors={sensores} collisionDetection={closestCenter} onDragEnd={soltar}>
        <SortableContext items={lista.map((c) => c.id)} strategy={rectSortingStrategy}>
          <Grid min="17rem">
            {lista.map((c) => (
              <Cartao key={c.id} c={c} abertas={app.tasks.filter((t) => t.client === c.id && t.status !== 'publicado').length} podeOrdenar={podeCriar} suprimirClique={() => acabou.current} />
            ))}
          </Grid>
        </SortableContext>
      </DndContext>
      <Dialog open={novo} onClose={() => setNovo(false)} title="Novo cliente" variant="medium">
        <FormCliente acao={criarCliente} podeEditar />
      </Dialog>
    </div>
  )
}
