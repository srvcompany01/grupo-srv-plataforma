import Link from 'next/link'
import { Cartao, Progresso, Vazio } from '@/componentes/ui/blocos'
import { calcularCarga, DIAS_DA_CARGA } from '@/dominio/carga'
import { somarDias } from '@/dominio/filtros'
import type { TarefaResumo } from '@/dominio/tarefas'
import { Prazo } from './EditorVencimento'

const dia = (iso: string) => new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`)).replace('.', '')

/** Carga de trabalho: quantas tarefas abertas cada pessoa tem por dia nos próximos 14 dias (mais atrasadas, depois e sem data). */
export function VisaoCarga({ tarefas, hoje }: { tarefas: TarefaResumo[]; hoje: string }) {
  const linhas = calcularCarga(tarefas, hoje)
  if (!linhas.length) return <Cartao><Vazio titulo="Nenhuma tarefa aberta nesta visualização" texto="Quando houver tarefas abertas, a carga de cada pessoa aparece aqui." /></Cartao>
  const maior = Math.max(...linhas.map((l) => l.total))
  const abertas = tarefas.filter((t) => !t.concluidaEm)
  const dias = Array.from({ length: DIAS_DA_CARGA }, (_, i) => somarDias(hoje, i))
  // Sem estimativa de horas ainda: a faixa de cor segue o número de tarefas no dia (até 3 tranquilo, 4–5 atenção, 6+ sobrecarga).
  const faixa = (n: number) => (n > 5 ? 'bg-bad-bg text-bad' : n > 3 ? 'bg-warn-bg text-warn' : 'bg-ok-bg text-ok')
  const fimDeSemana = (d: string) => [0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())
  const celula = 'h-10 px-2 text-center tabular-nums'
  const titulo = 'h-9 px-2 text-center font-medium whitespace-nowrap'
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(18rem,100%),1fr))] gap-3">
        {linhas.map((l) => {
          const doGrupo = abertas.filter((t) => (l.pessoa ? t.responsaveis.some((r) => r.id === l.pessoa?.id) : !t.responsaveis.length)).sort((a, b) => (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999'))
          const nome = l.pessoa?.nome ?? 'Sem responsável'
          return (
            <Cartao key={l.pessoa?.id ?? 'sem'} titulo={nome} acao={<span className="text-xs text-muted">{l.total} {l.total === 1 ? 'aberta' : 'abertas'}</span>}>
              <Progresso valor={(l.total / maior) * 100} rotulo={`Carga de ${nome}`} />
              <ul className="mt-2 flex flex-col gap-1">
                {doGrupo.slice(0, 6).map((t) => (
                  <li key={t.id} className="flex items-center max-md:min-h-8 gap-2">
                    <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: t.clienteCor || 'var(--primary)' }} />
                    <Link href={`/tarefas/${t.id}`} scroll={false} className="min-w-0 flex-1 truncate hover:text-link hover:underline">{t.titulo}</Link>
                    <span className="text-xs text-faint"><Prazo prazo={t.prazo} concluida={false} hoje={hoje} /></span>
                  </li>
                ))}
                {doGrupo.length > 6 && <li className="pt-1 text-xs text-faint">e mais {doGrupo.length - 6}</li>}
              </ul>
            </Cartao>
          )
        })}
      </div>
      <Cartao titulo="Próximos 14 dias" semRecuo>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] border-collapse" aria-label="Tarefas abertas por pessoa e por dia">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th scope="col" className="h-9 px-3 text-left font-medium">Pessoa</th>
                <th scope="col" className={titulo}>Atrasadas</th>
                {dias.map((d) => <th key={d} scope="col" className={`${titulo} ${d === hoje ? 'font-semibold text-link' : ''}`}>{dia(d)}</th>)}
                <th scope="col" className={titulo}>Depois</th>
                <th scope="col" className={titulo}>Sem data</th>
                <th scope="col" className={titulo}>Total</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.pessoa?.id ?? 'sem'} className="border-b border-line last:border-0 hover:bg-hover">
                  <td className="h-10 whitespace-nowrap px-3">{l.pessoa?.nome ?? 'Sem responsável'}</td>
                  <td className={`${celula} ${l.atrasadas ? 'font-semibold text-bad' : 'text-faint'}`}>{l.atrasadas || '–'}</td>
                  {l.dias.map((n, i) => (
                    <td key={i} className={`${celula} ${fimDeSemana(dias[i]) ? 'bg-subtle' : ''}`}>{n ? <span className={`inline-flex h-5 min-w-6 items-center justify-center rounded-md px-1.5 text-xs font-medium ${faixa(n)}`}>{n}</span> : ''}</td>
                  ))}
                  <td className={`${celula} text-muted`}>{l.depois || '–'}</td>
                  <td className={`${celula} text-muted`}>{l.semData || '–'}</td>
                  <td className={`${celula} font-semibold`}>{l.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Cartao>
    </div>
  )
}
