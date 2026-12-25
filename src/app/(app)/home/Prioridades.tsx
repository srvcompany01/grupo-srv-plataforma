'use client'

import { ArrowRight, CircleAlert } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Avatar } from '@/componentes/Avatar'
import { Segmentado } from '@/componentes/ui/abas'
import { Cartao, Etiqueta, EtiquetaCliente, Prioridade, Vazio } from '@/componentes/ui/blocos'
import { somarDias } from '@/dominio/agenda'
import type { TarefaResumo } from '@/dominio/tarefas'

export type TarefaHome = Pick<TarefaResumo, 'id' | 'titulo' | 'prazo' | 'horario' | 'prioridade' | 'clienteNome' | 'clienteCor' | 'listaNome'> & { responsavel: string | null }
const curta = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`

export function RecarregarHome() {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  return <button type="button" className="botao botao-mini" disabled={pendente} onClick={() => iniciar(() => router.refresh())}>{pendente ? 'Atualizando…' : 'Tentar de novo'}</button>
}

function Prazo({ t, hoje }: { t: TarefaHome; hoje: string }) {
  if (!t.prazo) return <Etiqueta>Sem prazo</Etiqueta>
  if (t.prazo < hoje) return <Etiqueta tom="erro">Atrasada {curta(t.prazo)}</Etiqueta>
  if (t.prazo === hoje) return <Etiqueta tom="aviso">Hoje{t.horario ? ` ${t.horario}` : ''}</Etiqueta>
  return <Etiqueta>{t.prazo === somarDias(hoje, 1) ? 'Amanhã' : curta(t.prazo)}</Etiqueta>
}

export function Prioridades({ tarefas, hoje, indisponivel = false }: { tarefas: TarefaHome[]; hoje: string; indisponivel?: boolean }) {
  const [aba, setAba] = useState('prioridades')
  const grupos: Record<string, TarefaHome[]> = {
    prioridades: tarefas,
    hoje: tarefas.filter((t) => t.prazo === hoje),
    semana: tarefas.filter((t) => t.prazo && t.prazo > hoje && t.prazo <= somarDias(hoje, 7)),
  }
  const atual = grupos[aba]
  const itens = [['prioridades', 'Todas'], ['hoje', 'Hoje'], ['semana', 'Próximos 7 dias']].map(([id, nome]) => ({ id, nome: indisponivel ? nome : `${nome} (${grupos[id].length})` }))
  return (
    <Cartao titulo="Prioridades" acao={<Link href="/inicio" className="botao botao-fantasma botao-mini">Minhas tarefas<ArrowRight aria-hidden="true" /></Link>}>
      {indisponivel ? <Vazio icone={CircleAlert} titulo="Não foi possível carregar suas tarefas" texto="Abra Minhas tarefas para tentar de novo." acao={<Link href="/inicio" className="botao">Abrir minhas tarefas</Link>} /> : <>
        {tarefas.length > 0 && <div className="mb-2"><Segmentado rotulo="Filtrar minhas tarefas" itens={itens} valor={aba} aoMudar={setAba} /></div>}
        <div aria-live="polite">
          {atual.length === 0
            ? <Vazio titulo={aba === 'hoje' ? 'Nenhuma entrega para hoje' : aba === 'semana' ? 'Nenhuma entrega nos próximos 7 dias' : 'Tudo em dia'} texto={aba === 'prioridades' ? 'Quando uma tarefa for atribuída a você, ela aparece aqui.' : 'Veja as outras prioridades em Todas.'} />
            : <ul className="-my-1 divide-y divide-line">
              {atual.slice(0, 6).map((t) => (
                <li key={t.id}>
                  <Link href={`/tarefas/${t.id}`} scroll={false} title={t.listaNome ? `${t.titulo} · ${t.listaNome}` : t.titulo} className="flex min-h-11 w-full flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-left hover:bg-hover">
                    <span className="min-w-40 flex-1"><span className="font-medium">{t.titulo || 'Sem título'}</span></span>
                    {t.clienteNome && <EtiquetaCliente nome={t.clienteNome} cor={t.clienteCor} />}
                    <Prioridade nivel={t.prioridade} />
                    <Prazo t={t} hoje={hoje} />
                    {t.responsavel && <Avatar nome={t.responsavel} tamanho="size-[22px] text-[10px]" />}
                  </Link>
                </li>
              ))}
            </ul>}
        </div>
        {atual.length > 6 && <Link href="/inicio" className="mt-2 inline-flex items-center gap-1 text-xs text-link hover:underline">Mais {atual.length - 6} em Minhas tarefas<ArrowRight size={13} aria-hidden="true" /></Link>}
      </>}
    </Cartao>
  )
}
