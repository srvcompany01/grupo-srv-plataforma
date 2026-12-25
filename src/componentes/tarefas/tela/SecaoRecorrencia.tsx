'use client'

import { ChevronDown } from 'lucide-react'
import { useState, useTransition } from 'react'
import { definirRecorrenciaAcao } from '@/app/(app)/tarefas/acoes'
import { descreverRecorrencia, FREQUENCIAS, type Frequencia, type Recorrencia } from '@/dominio/recorrencia'
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover'
import { avisar } from '../avisar'
import { CAIXA_CAMPO, Campo } from './Campo'

/** "Repetir": a tarefa vira modelo e o sistema cria uma cópia a cada período (cron diário). */
export function SecaoRecorrencia({ tarefaId, prazo, hoje, regra }: { tarefaId: string; prazo: string | null; hoje: string; regra: Recorrencia | null }) {
  const [aberto, setAberto] = useState(false)
  const [frequencia, setFrequencia] = useState<Frequencia>(regra?.frequencia ?? 'weekly')
  const [cada, setCada] = useState(regra?.cada ?? 1)
  const [antecedencia, setAntecedencia] = useState(regra?.antecedencia ?? 0)
  const [primeiroPrazo, setPrimeiroPrazo] = useState(regra?.primeiroPrazo ?? prazo ?? hoje)
  const [pendente, iniciar] = useTransition()

  const salvar = (ativa: boolean) =>
    iniciar(async () => {
      if (avisar(await definirRecorrenciaAcao(tarefaId, { frequencia, cada, antecedencia, ativa, primeiroPrazo }), true)) setAberto(false)
    })
  const remover = () =>
    iniciar(async () => {
      if (avisar(await definirRecorrenciaAcao(tarefaId, null), true)) setAberto(false)
    })

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger aria-label="Recorrência" className={CAIXA_CAMPO}>
        <span className="min-w-0 flex-1 truncate">{regra ? `${descreverRecorrencia(regra)}${regra.ativa ? '' : ' (pausada)'}` : 'Não repete'}</span>
        <ChevronDown size={14} aria-hidden="true" className="shrink-0 text-faint" />
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-72 flex-col gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted">A cada</span>
          <div className="flex gap-2">
            <input type="number" min={1} max={365} value={cada} aria-label="Intervalo" onChange={(e) => setCada(Number(e.target.value))} className="w-20" />
            <select value={frequencia} aria-label="Período" onChange={(e) => setFrequencia(e.target.value as Frequencia)} className="min-w-0 flex-1">
              {FREQUENCIAS.map((f) => <option key={f.valor} value={f.valor}>{cada === 1 ? f.singular : f.plural}</option>)}
            </select>
          </div>
        </div>
        {!regra && <Campo rotulo="Primeiro vencimento"><input type="date" value={primeiroPrazo} onChange={(e) => setPrimeiroPrazo(e.target.value)} className="w-full" /></Campo>}
        <Campo rotulo="Criar com (dias de antecedência)"><input type="number" min={0} max={60} value={antecedencia} onChange={(e) => setAntecedencia(Number(e.target.value))} className="w-full" /></Campo>
        {regra && <p className="text-xs text-faint">{regra.geradas} {regra.geradas === 1 ? 'cópia criada' : 'cópias criadas'} até agora.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="botao botao-primario" disabled={pendente} onClick={() => salvar(true)}>{regra && !regra.ativa ? 'Salvar e retomar' : 'Salvar'}</button>
          {regra?.ativa && <button type="button" className="botao" disabled={pendente} onClick={() => salvar(false)}>Pausar</button>}
          {regra && <button type="button" className="botao botao-fantasma" disabled={pendente} onClick={remover}>Remover</button>}
        </div>
      </PopoverContent>
    </Popover>
  )
}
