'use client'

import { Clock, Play, Square } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState, useTransition } from 'react'
import { minhasTarefasAbertas } from '@/app/(app)/acoes-casca'
import { iniciarCronometroAcao, pararCronometroAcao } from '@/app/(app)/tarefas/acoes'
import { avisar } from '@/componentes/tarefas/avisar'
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover'
import { formatarRelogio } from '@/dominio/formatar'
import { segundosDecorridos } from '@/dominio/tempo'
import type { CronometroAtivo } from '@/servicos/tempo'
import { juntar } from './pecas'

/** Cronômetro do topo: mostra o que está contando e inicia ou para sem sair da tela. */
export function CronometroTopo({ cronometro }: { cronometro: CronometroAtivo | null }) {
  const [agora, setAgora] = useState(() => Date.now())
  const [aberto, setAberto] = useState(false)
  const [tarefas, setTarefas] = useState<{ id: string; titulo: string }[] | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [escolhida, setEscolhida] = useState('')
  const [pendente, iniciar] = useTransition()
  const ativo = cronometro !== null
  useEffect(() => {
    if (!ativo) return
    const id = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [ativo])
  const relogio = cronometro ? formatarRelogio(segundosDecorridos(cronometro.inicio, agora)) : '00:00:00'

  const abrir = (v: boolean) => {
    setAberto(v)
    if (!v || ativo) return
    setFalhou(false)
    minhasTarefasAbertas().then((lista) => { setTarefas(lista); setEscolhida((e) => (lista.some((t) => t.id === e) ? e : (lista[0]?.id ?? ''))) }).catch(() => setFalhou(true))
  }
  const executar = (acao: () => Promise<Parameters<typeof avisar>[0]>) => iniciar(async () => { if (avisar(await acao(), true)) { setAgora(Date.now()); setAberto(false) } })

  return (
    <Popover open={aberto} onOpenChange={abrir}>
      <PopoverTrigger aria-label={cronometro ? `Cronômetro em ${cronometro.tarefaTitulo || 'tarefa'}` : 'Cronômetro'} title="Cronômetro" className={juntar('flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 tabular-nums max-md:size-10 max-md:justify-center max-md:px-0', ativo ? 'bg-tint font-semibold text-tint-ink' : 'text-muted hover:bg-hover')}>
        <Clock size={17} aria-hidden="true" />
        {ativo && <span suppressHydrationWarning className="max-lg:hidden">{relogio}</span>}
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-72 flex-col gap-3 p-3">
        <p className="font-semibold">Cronômetro</p>
        {cronometro ? (
          <Link href={`/tarefas/${cronometro.tarefaId}`} onClick={() => setAberto(false)} className="truncate text-link hover:underline" title={cronometro.tarefaTitulo}>{cronometro.tarefaTitulo || 'Tarefa'}</Link>
        ) : falhou ? (
          <p className="text-xs text-bad">Não foi possível carregar as suas tarefas. Feche e abra de novo.</p>
        ) : tarefas === null ? (
          <div className="skeleton h-8 rounded-lg" role="status" aria-label="Carregando as suas tarefas" />
        ) : tarefas.length === 0 ? (
          <p className="text-xs text-muted">Você não tem tarefas abertas para contar.</p>
        ) : (
          <select aria-label="Tarefa" value={escolhida} onChange={(e) => setEscolhida(e.target.value)} className="campo">{tarefas.map((t) => <option key={t.id} value={t.id}>{t.titulo}</option>)}</select>
        )}
        <p suppressHydrationWarning className="text-center text-2xl font-semibold tabular-nums">{relogio}</p>
        {cronometro
          ? <button type="button" disabled={pendente} onClick={() => executar(pararCronometroAcao)} className="botao"><Square aria-hidden="true" />Parar e registrar</button>
          : <button type="button" disabled={pendente || !escolhida} onClick={() => executar(() => iniciarCronometroAcao(escolhida))} className="botao botao-primario"><Play aria-hidden="true" />Iniciar</button>}
      </PopoverContent>
    </Popover>
  )
}
