'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { marcarAvisoLidoAcao, marcarTodosAvisosLidosAcao } from '@/app/(app)/acoes-avisos'
import { avisar } from '@/componentes/tarefas/avisar'
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover'
import { rotuloContagem, tempoRelativo } from '@/dominio/formatar'
import { criarClienteNavegador } from '@/infra/supabase/navegador'
import type { Aviso } from '@/servicos/avisos'
import { Bell, TriangleAlert } from 'lucide-react'
import { Contagem } from './pecas'

export function SinoAvisos({ avisos, naoLidos, euId }: { avisos: Aviso[]; naoLidos: number; euId: string }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [agora, setAgora] = useState(() => Date.now())
  const [pendente, iniciar] = useTransition()
  const [soNovos, setSoNovos] = useState(false)
  const lista = soNovos ? avisos.filter((a) => !a.lido) : avisos
  const idCanal = useId()
  const selo = rotuloContagem(naoLidos)

  // Novo aviso para esta pessoa: atualiza o layout e avisa na hora.
  useEffect(() => {
    const sb = criarClienteNavegador()
    const canal = sb
      .channel(`avisos-${euId}-${idCanal}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${euId}` }, async (evento) => {
        router.refresh()
        const atorId = (evento.new as { actor_id?: string | null }).actor_id
        let nome = 'Alguém'
        if (atorId) {
          const { data } = await sb.from('profiles').select('full_name').eq('id', atorId).maybeSingle()
          if (data?.full_name) nome = data.full_name
        }
        toast(`${nome} mencionou você`)
      })
      .subscribe()
    return () => {
      void sb.removeChannel(canal)
    }
  }, [euId, idCanal, router])

  function abrir(a: Aviso) {
    setAberto(false)
    iniciar(async () => {
      if (!a.lido) avisar(await marcarAvisoLidoAcao(a.id))
      router.push(a.href)
    })
  }

  return (
    <Popover
      open={aberto}
      onOpenChange={(v) => {
        setAberto(v)
        if (v) setAgora(Date.now())
      }}
    >
      <PopoverTrigger title="Avisos" aria-label={selo ? `Avisos (${naoLidos} não lidos)` : 'Avisos'} className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-ink max-md:size-10">
        <Bell size={17} aria-hidden="true" />
        <Contagem n={naoLidos} />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-1.5">
        <div className="flex items-center gap-2 p-1.5">
          <div role="group" aria-label="Quais avisos" className="segmentos">
            <button type="button" aria-pressed={!soNovos} onClick={() => setSoNovos(false)}>Todos</button>
            <button type="button" aria-pressed={soNovos} onClick={() => setSoNovos(true)}>Não lidos</button>
          </div>
          <button type="button" disabled={pendente || naoLidos === 0} onClick={() => iniciar(async () => void avisar(await marcarTodosAvisosLidosAcao()))} className="botao botao-fantasma botao-mini ml-auto">Marcar como lidos</button>
        </div>
        {lista.length === 0 ? (
          <div className="px-3 py-6 text-center"><p className="font-semibold">Tudo em dia</p><p className="mt-0.5 text-muted">{soNovos ? 'Você não tem avisos sem ler.' : 'Nenhum aviso por enquanto.'}</p></div>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            {lista.map((a) => (
              <button key={a.id} type="button" disabled={pendente} onClick={() => abrir(a)} className="flex w-full gap-2 rounded-lg p-2 text-left hover:bg-hover">
                <span aria-hidden="true" className={`mt-1.5 size-2 shrink-0 rounded-full ${a.lido ? '' : 'bg-action'}`} />
                <span className="min-w-0 flex-1">
                  <span className={`block break-words ${a.lido ? '' : 'font-semibold'}`}>{a.mensagem ?? `${a.atorNome || 'Alguém'} mencionou você`}</span>
                  {!a.mensagem && a.onde && <span className="block truncate text-muted">{a.onde}</span>}
                  <span suppressHydrationWarning className="block text-xs text-faint">{tempoRelativo(a.criadoEm, agora)}{a.lido ? '' : ' · não lido'}</span>
                </span>
                {a.mensagem && <TriangleAlert size={15} aria-label="Alerta do sistema" className="mt-0.5 shrink-0 text-warn" />}
              </button>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
