'use client'

import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { ChevronLeft, ChevronRight, PackageCheck, SlidersHorizontal } from 'lucide-react'
import Link from 'next/link'
import { Fragment, useMemo, useState, useTransition } from 'react'
import { atualizarTarefaAcao } from '@/app/(app)/tarefas/acoes'
import { ehSubtarefa, tarefasDoCalendario } from '@/dominio/calendario'
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover'
import { type Filtros, type NivelCalendario } from '@/dominio/filtros'
import { corDaOpcao, formatarValorCampo, type DefinicaoCampo } from '@/dominio/personalizacao'
import type { Pessoa, TarefaResumo } from '@/dominio/tarefas'
import { enderecoDaVisao } from '@/dominio/visao-salva'
import { avisar } from './avisar'

const NIVEIS: { valor: NivelCalendario; rotulo: string; dica: string }[] = [
  { valor: 'maes', rotulo: 'Tarefas-mãe', dica: 'Só as entregas (prazo da tarefa-mãe)' },
  { valor: 'subtarefas', rotulo: 'Subtarefas', dica: 'Só as subtarefas (cada uma na sua data)' },
  { valor: 'ambas', rotulo: 'Ambas', dica: 'Tarefas-mãe e subtarefas, separadas' },
]
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const formatadorMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function iso(ano: number, mes: number, dia: number) {
  return new Date(Date.UTC(ano, mes, dia)).toISOString().slice(0, 10)
}

function gradeDoMes(anoMes: string) {
  const [ano, mesHumano] = anoMes.split('-').map(Number)
  const mes = mesHumano - 1
  const primeiro = new Date(Date.UTC(ano, mes, 1)).getUTCDay()
  return Array.from({ length: 42 }, (_, indice) => {
    const data = new Date(Date.UTC(ano, mes, indice - primeiro + 1))
    return {
      iso: iso(data.getUTCFullYear(), data.getUTCMonth(), data.getUTCDate()),
      dia: data.getUTCDate(),
      atual: data.getUTCMonth() === mes,
    }
  })
}

/** Número da semana (ISO) da linha que começa neste domingo: usa a segunda-feira dela. */
function numeroDaSemana(domingo: string) {
  const d = new Date(`${domingo}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  const quinta = new Date(d)
  quinta.setUTCDate(d.getUTCDate() + 3)
  const inicioAno = Date.UTC(quinta.getUTCFullYear(), 0, 1)
  return Math.floor((quinta.getTime() - inicioAno) / 86400000 / 7) + 1
}

function moverMes(anoMes: string, quantidade: number) {
  const [ano, mes] = anoMes.split('-').map(Number)
  const data = new Date(Date.UTC(ano, mes - 1 + quantidade, 1))
  return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, '0')}`
}

/** Qualquer item do calendário pode ser arrastado para outro dia (muda o vencimento). */
function Arrastavel({ id, children }: { id: string; children: (a: { arrastando: boolean }) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id })
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} tabIndex={-1} className={isDragging ? 'opacity-40' : undefined}>
      {children({ arrastando: isDragging })}
    </div>
  )
}

function Dia({ iso, className, children }: { iso: string; className: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: iso })
  return <div ref={setNodeRef} className={`${className} ${isOver ? 'ring-2 ring-inset ring-action' : ''}`}>{children}</div>
}

export function VisaoCalendario({
  tarefas: todas,
  hoje,
  mesInicial,
  coresStatus,
  caminho,
  filtros,
  campos,
  equipe,
}: {
  tarefas: TarefaResumo[]
  hoje: string
  mesInicial?: string | null
  coresStatus: Record<string, string>
  caminho: string
  filtros: Filtros
  /** Campos personalizados da lista (as escolhas valem para todos os itens). */
  campos: DefinicaoCampo[]
  equipe: Pessoa[]
}) {
  const niveis = filtros.niveis
  // Vencimento escolhido por arrasto, mostrado na hora até o servidor responder (null = sem data).
  const [movidas, setMovidas] = useState<Map<string, string | null>>(new Map())
  const camposVisiveis = useMemo(() => campos.filter((c) => filtros.campos.includes(c.id)), [campos, filtros.campos])
  const [, iniciar] = useTransition()
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const comMovidas = useMemo(() => todas.map((t) => (movidas.has(t.id) ? { ...t, prazo: movidas.get(t.id) ?? null } : t)), [todas, movidas])
  const tarefas = useMemo(() => tarefasDoCalendario(comMovidas, niveis), [comMovidas, niveis])
  const soltar = ({ active, over }: DragEndEvent) => {
    const id = String(active.id)
    const novo = over ? String(over.id) : null
    const atual = comMovidas.find((t) => t.id === id)?.prazo ?? null
    if (!novo || novo === atual) return
    const anterior = todas.find((t) => t.id === id)?.prazo ?? null
    setMovidas((m) => new Map(m).set(id, novo))
    iniciar(async () => {
      const resultado = await atualizarTarefaAcao(id, { prazo: novo })
      if (resultado?.erro) setMovidas((m) => new Map(m).set(id, anterior))
      avisar(resultado)
    })
  }
  const tituloPai = useMemo(() => new Map(todas.map((t) => [t.id, t.titulo])), [todas])
  const [diasAbertos, setDiasAbertos] = useState<Set<string>>(new Set())
  const alternarDia = (iso: string) => setDiasAbertos((atual) => { const novo = new Set(atual); if (!novo.delete(iso)) novo.add(iso); return novo })
  const [anoMes, setAnoMes] = useState(mesInicial?.slice(0, 7) ?? hoje.slice(0, 7))
  const dias = useMemo(() => gradeDoMes(anoMes), [anoMes])
  const porData = useMemo(() => {
    const mapa = new Map<string, TarefaResumo[]>()
    for (const tarefa of tarefas) {
      if (!tarefa.prazo) continue
      const lista = mapa.get(tarefa.prazo) ?? []
      lista.push(tarefa)
      mapa.set(tarefa.prazo, lista)
    }
    return mapa
  }, [tarefas])
  const semData = tarefas.filter((tarefa) => !tarefa.prazo)
  const emAtraso = tarefas.filter((tarefa) => tarefa.prazo && tarefa.prazo < hoje && !tarefa.concluidaEm)
  const [ano, mes] = anoMes.split('-').map(Number)

  return (
    <section aria-label="Calendário" className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-1 border-b border-line p-2">
        <button type="button" aria-label="Mês anterior" onClick={() => setAnoMes(moverMes(anoMes, -1))} className="botao botao-fantasma botao-icone botao-mini"><ChevronLeft aria-hidden="true" /></button>
        <button type="button" aria-label="Próximo mês" onClick={() => setAnoMes(moverMes(anoMes, 1))} className="botao botao-fantasma botao-icone botao-mini"><ChevronRight aria-hidden="true" /></button>
        <button type="button" onClick={() => setAnoMes(hoje.slice(0, 7))} className="botao botao-mini">Hoje</button>
        <h2 className="ml-1 font-semibold first-letter:uppercase">{formatadorMes.format(new Date(Date.UTC(ano, mes - 1, 1)))}</h2>
        <span className="ml-1 text-xs text-faint">{tarefas.length} {niveis === 'subtarefas' ? 'subtarefas' : niveis === 'maes' ? 'tarefas-mãe' : 'itens'}</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
        <div role="group" aria-label="O que mostrar no calendário" className="segmentos">
          {NIVEIS.map((n) => (
            <Link
              key={n.valor}
              href={enderecoDaVisao(caminho, { ...filtros, niveis: n.valor })}
              replace
              scroll={false}
              title={n.dica}
              aria-pressed={niveis === n.valor}
            >
              {n.rotulo}
            </Link>
          ))}
        </div>
        {campos.length > 0 && (
          <Popover>
            <PopoverTrigger className="botao botao-mini">
              <SlidersHorizontal aria-hidden="true" />Campos{camposVisiveis.length > 0 && ` (${camposVisiveis.length})`}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 space-y-0.5 p-2">
              <p className="px-2 pb-1 text-xs font-medium text-muted">Mostrar nos itens</p>
              {campos.map((c) => {
                const marcado = filtros.campos.includes(c.id)
                const novos = marcado ? filtros.campos.filter((id) => id !== c.id) : [...filtros.campos, c.id]
                return (
                  <Link key={c.id} href={enderecoDaVisao(caminho, { ...filtros, campos: novos })} replace scroll={false} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-hover">
                    <span className={`flex h-4 w-4 items-center justify-center rounded border text-xs ${marcado ? 'border-action bg-action text-[#fff]' : 'border-line-strong'}`}>{marcado && '✓'}</span>
                    <span className="truncate">{c.nome}</span>
                  </Link>
                )
              })}
            </PopoverContent>
          </Popover>
        )}
        </div>
      </div>

      {niveis === 'ambas' && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-3 py-1.5 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5"><PackageCheck size={13} aria-hidden="true" /> Tarefa-mãe (entrega)</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-1.5 rounded-full bg-faint" /> Subtarefa</span>
        </div>
      )}
      <DndContext sensors={sensores} onDragEnd={soltar}>
      <div className="overflow-x-auto">
        <div className="min-w-[46rem]">
          <div className="grid grid-cols-[2rem_repeat(7,minmax(0,1fr))] border-b border-line text-xs text-faint">
            <div className="py-1 text-center" title="Semana do ano">Nº</div>
            {DIAS.map((dia) => <div key={dia} className="px-2 py-1">{dia}</div>)}
          </div>
          <div className="grid grid-cols-[2rem_repeat(7,minmax(0,1fr))]">
            {dias.map((dia, indice) => {
              const itens = porData.get(dia.iso) ?? []
              return (
                <Fragment key={dia.iso}>
                {indice % 7 === 0 && (
                  <div className="border-b border-r border-line pt-1.5 text-center text-xs tabular-nums text-faint" title={`Semana ${numeroDaSemana(dia.iso)} do ano`}>
                    {numeroDaSemana(dia.iso)}
                  </div>
                )}
                <Dia key={dia.iso} iso={dia.iso} className={`min-h-24 border-b border-line p-1 ${indice % 7 === 6 ? '' : 'border-r'} ${dia.atual ? '' : 'bg-fundo'}`}>
                  <span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs tabular-nums ${dia.iso === hoje ? 'bg-action font-semibold text-[#fff]' : dia.atual ? 'text-muted' : 'text-faint'}`}>{dia.dia}</span>
                  <div className="mt-0.5 flex flex-col gap-0.5">
                    {(diasAbertos.has(dia.iso) ? itens : itens.slice(0, 3)).map((tarefa) => {
                      const sub = ehSubtarefa(tarefa)
                      // Cada campo escolhido vira um bloquinho; pequenos ficam lado a lado, grandes ocupam a linha.
                      const blocos = camposVisiveis.flatMap((c) => {
                        const valor = tarefa.camposPersonalizados?.[c.id]
                        if (valor == null || valor === '' || (Array.isArray(valor) && valor.length === 0)) return []
                        const texto = c.tipo === 'people' && Array.isArray(valor) ? valor.map((id) => equipe.find((p) => p.id === id)?.nome ?? '—').join(', ') : formatarValorCampo(c, valor)
                        const cor = c.tipo === 'dropdown' || c.tipo === 'labels' ? corDaOpcao(c.configuracao, String(Array.isArray(valor) ? valor[0] : valor)) : null
                        return [
                          <span key={c.id} title={`${c.nome}: ${texto}`} className="max-w-full rounded border border-line bg-surface px-1 text-xs text-muted" style={cor ? { background: `${cor}22` } : undefined}>
                            <span className="text-faint">{c.nome}:</span> <span className="break-words">{texto}</span>
                          </span>,
                        ]
                      })
                      return (
                        <Arrastavel key={tarefa.id} id={tarefa.id}>{() => (
                        <Link
                          draggable={false}
                          href={`/tarefas/${tarefa.id}`}
                          scroll={false}
                          title={sub ? `${tarefa.titulo} · subtarefa de ${tituloPai.get(tarefa.paiId ?? '') ?? 'tarefa-mãe'}` : `${tarefa.titulo} · tarefa-mãe (entrega)`}
                          className={`flex w-full flex-col gap-1 rounded bg-subtle px-1 py-0.5 text-xs hover:bg-hover ${tarefa.concluidaEm ? 'text-faint line-through' : ''}`}
                        >
                          <span className="flex min-w-0 items-center gap-1">
                            {niveis === 'ambas' && !sub ? <PackageCheck size={12} aria-hidden="true" className="shrink-0" style={{ color: coresStatus[tarefa.statusId] ?? 'var(--text-3)' }} /> : <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full" style={{ background: coresStatus[tarefa.statusId] ?? 'var(--text-3)' }} />}
                            <span className="truncate">{tarefa.titulo}</span>
                          </span>
                          {blocos.length > 0 && <span className="flex flex-wrap gap-1">{blocos}</span>}
                        </Link>
                        )}</Arrastavel>
                      )
                    })}
                    {itens.length > 3 && (
                      <button type="button" onClick={() => alternarDia(dia.iso)} className="block w-full px-1 text-left text-xs text-faint hover:text-link">
                        {diasAbertos.has(dia.iso) ? 'Mostrar menos' : `+${itens.length - 3}`}
                      </button>
                    )}
                  </div>
                </Dia>
                </Fragment>
              )
            })}
          </div>
        </div>
      </div>

      {([
        { chave: 'atraso', titulo: 'Em atraso', itens: emAtraso, tom: 'text-bad' },
        { chave: 'semdata', titulo: 'Sem vencimento', itens: semData, tom: '' },
      ]).filter((g) => g.itens.length > 0).map((g) => (
        <div key={g.chave} className="flex flex-col gap-1.5 border-t border-line p-3">
          <p className="text-xs text-faint"><span className={`font-medium ${g.tom || 'text-muted'}`}>{g.titulo} ({g.itens.length})</span> arraste para um dia</p>
          <div className="flex flex-wrap gap-1.5">
            {g.itens.slice(0, 12).map((tarefa) => (
              <Arrastavel key={tarefa.id} id={tarefa.id}>{() => <Link draggable={false} href={`/tarefas/${tarefa.id}`} scroll={false} className="botao botao-mini">{tarefa.titulo}</Link>}</Arrastavel>
            ))}
            {g.itens.length > 12 && <span className="self-center px-1 text-xs text-faint">+{g.itens.length - 12}</span>}
          </div>
        </div>
      ))}
      </DndContext>
    </section>
  )
}
