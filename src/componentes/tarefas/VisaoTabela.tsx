'use client'

import { ArrowDown, ArrowUp } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Cartao, EtiquetaCliente, PilulaStatus, Vazio } from '@/componentes/ui/blocos'
import { valorParaTexto } from '@/dominio/faixa-celulas'
import type { TarefaResumo } from '@/dominio/tarefas'
import { Prazo } from './EditorVencimento'
import type { Contexto } from './LinhaTarefa'
import { Pessoas } from './Pessoas'
import { SeloPrioridade } from './SeloPrioridade'

const ORDEM_PRIORIDADE = { urgente: 0, alta: 1, normal: 2, baixa: 3 } as const

type Coluna = { id: string; rotulo: string; ordenar: (t: TarefaResumo) => string | number }

/** Tabela estilo planilha: uma linha por tarefa, colunas nativas e campos da lista, clique no título para ordenar. Abrir a tarefa pelo nome. */
export function VisaoTabela({ tarefas, ctx }: { tarefas: TarefaResumo[]; ctx: Contexto }) {
  const [ordem, setOrdem] = useState<{ coluna: string; desc: boolean } | null>(null)
  const status = (t: TarefaResumo) => ctx.statusPorLista[t.listaId]?.find((s) => s.id === t.statusId)
  const campos = ctx.camposPersonalizados ?? []
  const colunas: Coluna[] = useMemo(
    () => [
      { id: 'nome', rotulo: 'Tarefa', ordenar: (t) => t.titulo.toLocaleLowerCase('pt-BR') },
      { id: 'cliente', rotulo: 'Cliente', ordenar: (t) => t.clienteNome.toLocaleLowerCase('pt-BR') },
      { id: 'status', rotulo: 'Status', ordenar: (t) => status(t)?.nome ?? '' },
      { id: 'resp', rotulo: 'Responsável', ordenar: (t) => t.responsaveis[0]?.nome ?? '~' },
      { id: 'prazo', rotulo: 'Vencimento', ordenar: (t) => t.prazo ?? '9999' },
      { id: 'prio', rotulo: 'Prioridade', ordenar: (t) => ORDEM_PRIORIDADE[t.prioridade] },
      ...campos.map((c) => ({ id: `campo:${c.id}`, rotulo: c.nome, ordenar: (t: TarefaResumo) => valorParaTexto(c, t.camposPersonalizados?.[c.id], ctx.equipe).toLocaleLowerCase('pt-BR') })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [campos, ctx.equipe, ctx.statusPorLista],
  )
  const linhas = useMemo(() => {
    const col = colunas.find((c) => c.id === ordem?.coluna)
    if (!col) return tarefas
    const dir = ordem?.desc ? -1 : 1
    return [...tarefas].sort((a, b) => {
      const x = col.ordenar(a)
      const y = col.ordenar(b)
      return (x < y ? -1 : x > y ? 1 : 0) * dir
    })
  }, [tarefas, colunas, ordem])
  const alternar = (id: string) => setOrdem((atual) => (atual?.coluna !== id ? { coluna: id, desc: false } : atual.desc ? null : { coluna: id, desc: true }))

  if (!tarefas.length) return <Cartao><Vazio titulo="Nenhuma tarefa nesta visualização" texto="Mude os filtros ou crie uma tarefa." /></Cartao>
  const nada = <span className="text-faint">—</span>
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full min-w-max border-collapse text-left" aria-label="Tarefas em tabela">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th scope="col" className="h-9 w-10 px-3 text-right font-medium">#</th>
            {colunas.map((c) => (
              <th key={c.id} scope="col" className="h-9 px-3 font-medium" aria-sort={ordem?.coluna === c.id ? (ordem.desc ? 'descending' : 'ascending') : 'none'}>
                <button type="button" onClick={() => alternar(c.id)} className="inline-flex items-center gap-1 whitespace-nowrap font-medium hover:text-ink">
                  {c.rotulo}
                  {ordem?.coluna === c.id && (ordem.desc ? <ArrowDown size={12} aria-hidden="true" /> : <ArrowUp size={12} aria-hidden="true" />)}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((t, i) => {
            const st = status(t)
            return (
              <tr key={t.id} className="border-b border-line last:border-0 hover:bg-hover">
                <td className="h-10 px-3 text-right text-xs tabular-nums text-faint">{i + 1}</td>
                <td className="h-10 max-w-96 truncate px-3 py-1"><Link href={`/tarefas/${t.id}`} scroll={false} className={`font-medium hover:text-link hover:underline ${t.concluidaEm ? 'text-faint line-through' : ''}`}>{t.titulo}</Link></td>
                <td className="h-10 px-3 py-1">{t.clienteNome ? <EtiquetaCliente nome={t.clienteNome} cor={t.clienteCor} /> : nada}</td>
                <td className="h-10 px-3 py-1">{st ? <PilulaStatus nome={st.nome} cor={st.cor} categoria={st.categoria} /> : nada}</td>
                <td className="h-10 px-3 py-1">{t.responsaveis.length ? <Pessoas pessoas={t.responsaveis} /> : nada}</td>
                <td className="h-10 px-3 py-1"><Prazo prazo={t.prazo} horario={t.horario} concluida={!!t.concluidaEm} hoje={ctx.hoje} /></td>
                <td className="h-10 px-3 py-1"><SeloPrioridade prioridade={t.prioridade} /></td>
                {campos.map((c) => <td key={c.id} className="h-10 max-w-48 truncate px-3 py-1">{valorParaTexto(c, t.camposPersonalizados?.[c.id], ctx.equipe) || nada}</td>)}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
