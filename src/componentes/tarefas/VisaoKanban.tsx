'use client'

import { EtiquetaGrupo } from './EtiquetaGrupo'
import { Etiqueta, EtiquetaCliente } from '@/componentes/ui/blocos'
import type { IconeStatusInfo } from '@/dominio/status-icone'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ListTree, MessageSquare, Plus } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { indiceAoSoltar, posicaoAoSoltar, statusDaCategoria } from '@/dominio/kanban'
import type { Categoria, TarefaResumo } from '@/dominio/tarefas'
import { moverTarefaAcao } from '@/app/(app)/tarefas/acoes'
import { avisar } from './avisar'
import { EditorVencimento } from './EditorVencimento'
import { type Contexto } from './LinhaTarefa'
import { NovaTarefa } from './NovaTarefa'
import { Pessoas } from './Pessoas'
import { SeloPrioridade } from './SeloPrioridade'

export type Coluna = { id: string; nome: string; cor: string; icone?: IconeStatusInfo }
type Itens = Record<string, TarefaResumo[]>

/**
 * modo "status": colunas são os status da lista (id da coluna = status).
 * modo "categoria": colunas são A fazer / Em andamento / Concluído; soltar leva ao primeiro status
 * daquela categoria na lista da própria tarefa (departamento mistura listas).
 */
export function VisaoKanban({
  colunas,
  tarefas,
  ctx,
  modo,
  subtarefas,
  criarEm,
  euId,
}: {
  colunas: Coluna[]
  tarefas: Itens
  ctx: Contexto
  modo: 'status' | 'categoria'
  subtarefas: Record<string, number>
  /** Lista onde o + da coluna cria a tarefa (só faz sentido quando a coluna é um status). */
  criarEm?: string
  euId?: string
}) {
  const [base, setBase] = useState(tarefas)
  const [itens, setItens] = useState(tarefas)
  // Dados novos do servidor substituem o estado otimista.
  if (base !== tarefas) {
    setBase(tarefas)
    setItens(tarefas)
  }
  const [arrastando, setArrastando] = useState<TarefaResumo | null>(null)
  const [, iniciar] = useTransition()
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const colunaDe = (id: string) => (id in itens ? id : Object.keys(itens).find((c) => itens[c].some((t) => t.id === id)))

  function inicio(e: DragStartEvent) {
    const col = colunaDe(String(e.active.id))
    setArrastando(col ? (itens[col].find((t) => t.id === e.active.id) ?? null) : null)
  }

  function fim(e: DragEndEvent) {
    setArrastando(null)
    if (!e.over) return
    const id = String(e.active.id)
    const origem = colunaDe(id)
    const destino = colunaDe(String(e.over.id))
    if (!origem || !destino) return
    const tarefa = itens[origem].find((t) => t.id === id)!
    const indice = indiceAoSoltar(itens[destino], id, String(e.over.id), origem === destino)
    if (indice === null) return
    soltar(tarefa, origem, destino, indice)
  }

  function soltar(tarefa: TarefaResumo, origem: string, destino: string, indice: number) {
    const id = tarefa.id
    const alvo = itens[destino].filter((t) => t.id !== id)
    const statusId = modo === 'status' ? destino : statusDaCategoria(ctx.statusPorLista[tarefa.listaId] ?? [], destino as Categoria)
    if (!statusId) return void avisar({ erro: 'A lista desta tarefa não tem status nessa coluna.' })
    let posicao: string
    try {
      posicao = posicaoAoSoltar(itens[destino], id, indice)
    } catch (erro) {
      console.error(erro)
      return void avisar({ erro: 'Não foi possível mover o cartão. Recarregue a página e tente de novo.' })
    }
    if (origem === destino && tarefa.posicao === posicao) return

    const anterior = itens
    const movida = { ...tarefa, statusId, posicao }
    const novaColuna = [...alvo.slice(0, indice), movida, ...alvo.slice(indice)]
    setItens({ ...itens, [origem]: itens[origem].filter((t) => t.id !== id), [destino]: novaColuna })
    iniciar(async () => {
      if (!avisar(await moverTarefaAcao(id, statusId, posicao))) setItens(anterior)
    })
  }

  /** Mesma mudança do arrasto, para quem usa teclado ou celular: o cartão vai para o fim da coluna escolhida. */
  const moverPara = (tarefa: TarefaResumo, destino: string) => {
    const origem = colunaDe(tarefa.id)
    if (origem && destino in itens && origem !== destino) soltar(tarefa, origem, destino, itens[destino].length)
  }

  return (
    <DndContext id="kanban-tarefas" sensors={sensores} collisionDetection={closestCorners} onDragStart={inicio} onDragEnd={fim} onDragCancel={() => setArrastando(null)}>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {colunas.map((c) => (
          <ColunaKanban key={c.id} coluna={c} colunas={colunas} moverPara={moverPara} tarefas={itens[c.id] ?? []} ctx={ctx} subtarefas={subtarefas} criarEm={criarEm} euId={euId} />
        ))}
      </div>
      <DragOverlay>{arrastando && <Cartao tarefa={arrastando} ctx={ctx} subtarefas={subtarefas[arrastando.id] ?? 0} />}</DragOverlay>
    </DndContext>
  )
}

type PropsCartao = { tarefa: TarefaResumo; ctx: Contexto; subtarefas: number; coluna?: string; colunas?: Coluna[]; moverPara?: (tarefa: TarefaResumo, destino: string) => void }

function ColunaKanban({ coluna, colunas, tarefas, ctx, subtarefas, moverPara, criarEm, euId }: { coluna: Coluna; colunas: Coluna[]; tarefas: TarefaResumo[]; ctx: Contexto; subtarefas: Record<string, number>; criarEm?: string; euId?: string; moverPara: (tarefa: TarefaResumo, destino: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: coluna.id })
  const [criando, setCriando] = useState(false)
  return (
    <section ref={setNodeRef} aria-label={`${coluna.nome}, ${tarefas.length} tarefas`} className={`flex w-72 shrink-0 flex-col gap-2 rounded-xl bg-subtle p-2 ${isOver ? 'ring-2 ring-action' : ''}`}>
      <header className="flex min-h-6 items-center gap-2 px-1">
        <h3 className="flex min-w-0"><EtiquetaGrupo nome={coluna.nome} cor={coluna.cor} icone={coluna.icone} contagem={tarefas.length} /></h3>
        {criarEm && euId && <button type="button" className="botao botao-fantasma botao-icone botao-mini ml-auto" aria-label={`Adicionar tarefa em ${coluna.nome}`} title="Adicionar tarefa" onClick={() => setCriando(true)}><Plus aria-hidden="true" /></button>}
      </header>
      {criando && criarEm && euId && <div className="overflow-hidden rounded-lg border border-line bg-surface"><NovaTarefa listaId={criarEm} statusId={coluna.id} euId={euId} abertaInicial recuo={10} onFechar={() => setCriando(false)} /></div>}
      <SortableContext items={tarefas.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col gap-2">
          {tarefas.map((t) => (
            <CartaoArrastavel key={t.id} tarefa={t} ctx={ctx} subtarefas={subtarefas[t.id] ?? 0} coluna={coluna.id} colunas={colunas} moverPara={moverPara} />
          ))}
          {tarefas.length === 0 && !criando && <p className="rounded-lg border border-dashed border-line-strong px-2 py-4 text-center text-xs text-faint">Arraste um cartão para cá</p>}
        </div>
      </SortableContext>
    </section>
  )
}

function CartaoArrastavel(props: PropsCartao) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: props.tarefa.id })
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={isDragging ? 'opacity-40' : ''} {...attributes} {...listeners}>
      <Cartao {...props} />
    </div>
  )
}

function Cartao({ tarefa, ctx, subtarefas, coluna, colunas, moverPara }: PropsCartao) {
  return (
    <article className="rounded-lg border border-line bg-surface p-2.5">
      <Link href={`/tarefas/${tarefa.id}`} scroll={false} className="block font-medium hover:text-link">
        {tarefa.titulo.trim() || <span className="font-normal italic text-faint">Sem título</span>}
      </Link>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        {tarefa.clienteNome && <EtiquetaCliente nome={tarefa.clienteNome} cor={tarefa.clienteCor} />}
        <SeloPrioridade prioridade={tarefa.prioridade} />
        {ctx.mostrarLista && <Etiqueta>{tarefa.listaNome}</Etiqueta>}
        {tarefa.tags.map((t) => <EtiquetaCliente key={t.id} nome={t.nome} cor={t.cor} />)}
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted">
        <span className="-ml-1.5"><EditorVencimento tarefaId={tarefa.id} prazo={tarefa.prazo} horario={tarefa.horario} concluida={!!tarefa.concluidaEm} hoje={ctx.hoje} /></span>
        <span className="flex items-center gap-2">
          {!!tarefa.comentarios && <span className="inline-flex items-center gap-1 tabular-nums" title={`${tarefa.comentarios} comentários`}><MessageSquare size={13} aria-hidden="true" />{tarefa.comentarios}</span>}
          {subtarefas > 0 && <span className="inline-flex items-center gap-1 tabular-nums" title={`${subtarefas} subtarefas`}><ListTree size={13} aria-hidden="true" />{subtarefas}</span>}
          {tarefa.responsaveis.length > 0 && <Pessoas pessoas={tarefa.responsaveis} tamanho="size-5 text-[10px]" />}
        </span>
      </div>
      {coluna && colunas && moverPara && (
        <label className="mt-2 flex items-center gap-1.5 border-t border-line pt-1.5 text-xs text-faint">
          Mover para
          <select aria-label={`Mover ${tarefa.titulo}`} value={coluna} onChange={(e) => moverPara(tarefa, e.target.value)} className="h-6 min-h-0 min-w-0 flex-1 cursor-pointer border-0 bg-transparent px-1 text-xs text-muted max-md:h-9 max-md:min-h-0">
            {colunas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
      )}
    </article>
  )
}
