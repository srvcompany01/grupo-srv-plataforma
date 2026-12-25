'use client'

import { diaDaSemana } from '@/dominio/prazo'
import { Check, ChevronDown, ChevronRight, X } from 'lucide-react'
import { useState, useTransition, type ReactNode } from 'react'
import { atualizarTarefaAcao, criarEtiquetaAcao, definirEtiquetaAcao } from '@/app/(app)/tarefas/acoes'
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover'
import { formatarDuracao } from '@/dominio/formatar'
import { PRIORIDADES, ROTULO_PRIORIDADE, type Pessoa, type Prioridade, type StatusLista } from '@/dominio/tarefas'
import { EtiquetaCliente } from '@/componentes/ui/blocos'
import type { TarefaCompleta } from '@/servicos/tarefas'
import { avisar } from '../avisar'
import { SeletorResponsaveis } from '../SeletorResponsaveis'
import { SeletorTagCliente } from '../SeletorTagCliente'
import { CAIXA_CAMPO, Campo } from './Campo'
import type { Opcao } from './TelaTarefa'
import { campo } from '@/lib/ui'

export function GradePropriedades({
  tarefa: t,
  status,
  equipe,
  tags,
  tagsCliente,
  podeGerir,
  recorrencia,
}: {
  tarefa: TarefaCompleta
  status: StatusLista[]
  equipe: Pessoa[]
  tags: Opcao[]
  tagsCliente: Opcao[]
  podeGerir: boolean
  recorrencia: ReactNode
}) {
  const espacoId = t.lista.espacoId
  const [pendente, iniciar] = useTransition()
  const [novaTag, setNovaTag] = useState('')
  const salvar = (campos: Parameters<typeof atualizarTarefaAcao>[1]) => iniciar(async () => void avisar(await atualizarTarefaAcao(t.id, campos)))
  const proximo = status[status.findIndex((x) => x.id === t.statusId) + 1]
  const horas = t.estimativaMin != null ? Math.floor(t.estimativaMin / 60) : ''
  const minutos = t.estimativaMin != null ? t.estimativaMin % 60 : ''

  function salvarEstimativa(form: HTMLFormElement) {
    const h = Number((form.elements.namedItem('h') as HTMLInputElement).value || 0)
    const m = Number((form.elements.namedItem('m') as HTMLInputElement).value || 0)
    const total = h * 60 + m
    if (total !== (t.estimativaMin ?? 0)) salvar({ estimativaMin: total || null })
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Campo rotulo="Status" solto>
        <div className="flex gap-1.5">
          <select aria-label="Status" disabled={pendente || !status.length} value={t.statusId} onChange={(e) => salvar({ statusId: e.target.value })} className="min-w-0 flex-1">
            {status.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
          </select>
          {proximo && <button type="button" className="botao botao-icone" disabled={pendente} onClick={() => salvar({ statusId: proximo.id })} title={`Avançar para ${proximo.nome}`} aria-label={`Avançar para ${proximo.nome}`}><ChevronRight size={15} aria-hidden="true" /></button>}
        </div>
      </Campo>
      <Campo rotulo="Responsáveis" solto><SeletorResponsaveis tarefaId={t.id} atuais={t.responsaveis} equipe={equipe} emCampo /></Campo>
      <Campo rotulo="Prioridade">
        <select disabled={pendente} value={t.prioridade} onChange={(e) => salvar({ prioridade: e.target.value as Prioridade })} className="w-full">
          {PRIORIDADES.map((p) => <option key={p} value={p}>{ROTULO_PRIORIDADE[p]}</option>)}
        </select>
      </Campo>

      <Campo rotulo={t.prazo ? `Vencimento (${diaDaSemana(t.prazo)})` : 'Vencimento'} solto>
        <div className="flex gap-1.5">
          <input
            key={t.prazo ? 'com' : 'sem'} type="date" aria-label="Vencimento" defaultValue={t.prazo ?? ''} className="min-w-0 flex-1"
            onChange={(e) => e.target.value !== (t.prazo ?? '') && salvar({ prazo: e.target.value || null, horario: e.target.value ? (t.horario ?? null) : null })}
          />
          {t.prazo && (
            <>
              <input
                type="time" aria-label="Horário do vencimento (opcional)" title="Horário (opcional)" defaultValue={t.horario ?? ''} className="w-28 shrink-0"
                onChange={(e) => e.target.value !== (t.horario ?? '') && salvar({ prazo: t.prazo, horario: e.target.value || null })}
              />
              <button type="button" className="botao botao-fantasma botao-icone" disabled={pendente} onClick={() => salvar({ prazo: null })} aria-label="Limpar vencimento" title="Limpar vencimento"><X size={15} aria-hidden="true" /></button>
            </>
          )}
        </div>
      </Campo>
      <Campo rotulo="Cliente" solto>
        <SeletorTagCliente
          tarefaId={t.id} opcoes={tagsCliente} podeGerir={podeGerir} emCampo
          atual={t.lista.clienteId ? { id: t.lista.clienteId, nome: t.lista.clienteNome, cor: t.lista.clienteCor } : null}
        />
      </Campo>
      <Campo rotulo="Recorrência" solto>{recorrencia}</Campo>

      <Campo rotulo={t.estimativaMin != null ? `Estimativa de tempo (${formatarDuracao(t.estimativaMin * 60)})` : 'Estimativa de tempo'} solto>
        <form
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) salvarEstimativa(e.currentTarget) }}
          onSubmit={(e) => { e.preventDefault(); salvarEstimativa(e.currentTarget) }}
          className="flex items-center gap-1.5 text-muted"
        >
          <input name="h" type="number" min={0} defaultValue={horas} placeholder="0" aria-label="Horas estimadas" className="min-w-0 flex-1" />h
          <input name="m" type="number" min={0} max={59} defaultValue={minutos} placeholder="0" aria-label="Minutos estimados" className="min-w-0 flex-1" />min
        </form>
      </Campo>
      <Campo rotulo="Etiquetas" solto>
        <Popover>
          <PopoverTrigger aria-label="Etiquetas" className={CAIXA_CAMPO}>
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1 py-1">
              {t.tags.length === 0 && <span className="text-faint">Sem etiqueta</span>}
              {t.tags.map((g) => <EtiquetaCliente key={g.id} nome={g.nome} cor={g.cor} />)}
            </span>
            <ChevronDown size={14} aria-hidden="true" className="shrink-0 text-faint" />
          </PopoverTrigger>
          <PopoverContent className="w-60 gap-0.5 p-1.5" align="start">
            {tags.length === 0 && <p className="px-2 py-1 text-xs text-faint">Nenhuma etiqueta neste departamento.</p>}
            {tags.map((g) => {
              const marcada = t.tags.some((x) => x.id === g.id)
              return (
                <button
                  key={g.id}
                  type="button"
                  className="flex min-h-8 w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-hover"
                  onClick={() => iniciar(async () => void avisar(await definirEtiquetaAcao(t.id, g.id, !marcada)))}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: g.cor }} />
                  <span className="min-w-0 flex-1 truncate">{g.nome}</span>
                  {marcada && <Check className="h-3.5 w-3.5 text-muted" />}
                </button>
              )
            })}
            {podeGerir && espacoId && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  iniciar(async () => {
                    if (avisar(await criarEtiquetaAcao(t.id, espacoId, novaTag, '#7c3aed'))) setNovaTag('')
                  })
                }}
              >
                <input value={novaTag} onChange={(e) => setNovaTag(e.target.value)} placeholder="Nova etiqueta + Enter" aria-label="Nova etiqueta" className={`${campo} mt-1`} />
              </form>
            )}
          </PopoverContent>
        </Popover>
      </Campo>
      <Campo rotulo="Cliente vê?">
        <select disabled={pendente} value={t.visivelCliente ? 'sim' : 'nao'} onChange={(e) => salvar({ visivelCliente: e.target.value === 'sim' })} className="w-full">
          <option value="nao">Só a equipe vê</option>
          <option value="sim">Visível no portal</option>
        </select>
      </Campo>
    </div>
  )
}
