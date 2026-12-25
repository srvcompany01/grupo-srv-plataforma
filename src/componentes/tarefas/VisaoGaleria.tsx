import { CalendarDays, ListTree, MessageSquare } from 'lucide-react'
import Link from 'next/link'
import { Cartao, EtiquetaCliente, PilulaStatus, Vazio } from '@/componentes/ui/blocos'
import type { GrupoTarefas } from '@/dominio/agrupamento'
import { Prazo } from './EditorVencimento'
import { EtiquetaGrupo } from './EtiquetaGrupo'
import type { Contexto } from './LinhaTarefa'
import { Pessoas } from './Pessoas'
import { SeloPrioridade } from './SeloPrioridade'

/** Galeria: cartões grandes das tarefas, agrupados como a pessoa escolheu (status por padrão). Cada cartão abre a tarefa. */
export function VisaoGaleria({ grupos, ctx }: { grupos: GrupoTarefas[]; ctx: Contexto }) {
  const total = grupos.reduce((s, g) => s + g.tarefas.length, 0)
  if (!total) return <Cartao><Vazio titulo="Nenhuma tarefa nesta visualização" texto="Mude os filtros ou crie uma tarefa." /></Cartao>
  return (
    <div className="flex flex-col gap-4">
      {grupos.filter((g) => g.tarefas.length > 0).map((g) => (
        <section key={g.id} className="flex flex-col gap-2">
          {!g.semCabecalho && <h2 className="flex px-1"><EtiquetaGrupo nome={g.nome} cor={g.cor} icone={g.icone} contagem={g.tarefas.length} /></h2>}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(14rem,100%),1fr))] gap-3">
            {g.tarefas.map((t) => {
              const st = ctx.statusPorLista[t.listaId]?.find((s) => s.id === t.statusId)
              return (
                <li key={t.id} className="flex">
                  <Link href={`/tarefas/${t.id}`} scroll={false} className="flex w-full flex-col overflow-hidden rounded-xl border border-line bg-surface hover:border-line-strong">
                    <span className="flex h-28 items-end p-3 text-xs text-[#fff]" style={{ background: `linear-gradient(140deg, ${t.clienteCor || '#d9246d'}, #1c1d22 130%)` }}>{t.listaNome}</span>
                    <span className="flex flex-1 flex-col gap-1.5 p-3">
                      <span className={`font-medium ${t.concluidaEm ? 'text-faint line-through' : ''}`}>{t.titulo}</span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        {t.clienteNome && <EtiquetaCliente nome={t.clienteNome} cor={t.clienteCor} />}
                        {st && <PilulaStatus nome={st.nome} cor={st.cor} categoria={st.categoria} />}
                        <SeloPrioridade prioridade={t.prioridade} />
                      </span>
                      <span className="mt-auto flex min-h-[22px] items-center gap-2 text-xs text-muted">
                        {t.prazo && <span className="inline-flex items-center gap-1"><CalendarDays size={13} aria-hidden="true" /><Prazo prazo={t.prazo} horario={t.horario} concluida={!!t.concluidaEm} hoje={ctx.hoje} /></span>}
                        {!!t.comentarios && <span className="inline-flex items-center gap-1" title={`${t.comentarios} comentários`}><MessageSquare size={13} aria-hidden="true" />{t.comentarios}</span>}
                        {t.filhos.length > 0 && <span className="inline-flex items-center gap-1" title={`${t.filhos.length} subtarefas`}><ListTree size={13} aria-hidden="true" />{t.filhos.length}</span>}
                        <span className="ml-auto">{t.responsaveis.length ? <Pessoas pessoas={t.responsaveis} /> : <span className="text-faint">Sem responsável</span>}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
