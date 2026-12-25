import Link from 'next/link'
import { Cartao, Etiqueta, Indicador, Tabela, Vazio, type Tom } from '@/componentes/ui/blocos'
import { PERIODOS_PAINEL, formatarDuracao, type LinhaPainel, type Painel, type Saude } from '@/dominio/painel-projetos'

const SAUDE: Record<Saude, { rotulo: string; tom: Tom }> = {
  saudavel: { rotulo: 'Em foco', tom: 'ok' },
  atencao: { rotulo: 'Precisa de atenção', tom: 'erro' },
  concluido: { rotulo: 'Tudo entregue', tom: 'neutro' },
  vazio: { rotulo: 'Sem tarefas', tom: 'neutro' },
}
const dia = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/')

/** Barra com as tarefas concluídas, em andamento e pendentes. */
function Andamento({ l }: { l: Pick<LinhaPainel, 'total' | 'concluidas' | 'emAndamento' | 'pendentes'> }) {
  if (!l.total) return <span className="text-faint">—</span>
  const pct = (n: number) => `${(n / l.total) * 100}%`
  return (
    <div className="min-w-28">
      <div className="flex h-1.5 overflow-hidden rounded-full bg-subtle" title={`${l.concluidas} concluídas, ${l.emAndamento} em andamento, ${l.pendentes} pendentes`}>
        <span className="bg-ok" style={{ width: pct(l.concluidas) }} />
        <span className="bg-warn" style={{ width: pct(l.emAndamento) }} />
      </div>
      <p className="mt-0.5 text-xs tabular-nums text-faint">{l.concluidas}/{l.total} concluídas · {Math.round((l.concluidas / l.total) * 100)}%</p>
    </div>
  )
}

/**
 * Relatório de foco e andamento. `rotulo` diz o que é cada linha ("Projeto" ou "Tarefa"); `href` monta os links de
 * período e de "meu tempo / equipe" mantendo o resto da URL.
 */
export function PainelProjetos({ painel, rotulo, periodo, quem, href, vazio }: { painel: Painel; rotulo: string; periodo: number; quem: 'eu' | 'equipe'; href: (p: { periodo?: number; quem?: 'eu' | 'equipe' }) => string; vazio: string }) {
  const { linhas, totais, semanas } = painel
  const maiorSemana = Math.max(1, ...semanas.map((s) => s.segundos))
  const maiorLinha = Math.max(1, ...linhas.map((l) => l.segundosPeriodo))
  const atencao = linhas.filter((l) => l.saude === 'atencao')
  const ativas = linhas.filter((l) => l.saude !== 'vazio')

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <nav className="segmentos" aria-label="Período">
          {PERIODOS_PAINEL.map((p) => <Link key={p} href={href({ periodo: p })} scroll={false} data-ativo={(p === periodo) || undefined}>{p} dias</Link>)}
        </nav>
        <nav className="segmentos" aria-label="Tempo de quem">
          <Link href={href({ quem: 'eu' })} scroll={false} data-ativo={(quem === 'eu') || undefined}>Meu tempo</Link>
          <Link href={href({ quem: 'equipe' })} scroll={false} data-ativo={(quem === 'equipe') || undefined}>Equipe toda</Link>
        </nav>
        <span className="text-xs text-faint">desde {dia(painel.inicioPeriodo)}</span>
      </div>

      <section className="grid grid-cols-[repeat(auto-fill,minmax(min(10rem,100%),1fr))] gap-3 max-sm:grid-cols-2" aria-label="Resumo">
        <Indicador rotulo="Tempo investido" valor={formatarDuracao(totais.segundosPeriodo)} variacao={`${formatarDuracao(totais.segundosTotal)} desde o início`} />
        <Indicador rotulo="Concluídas no período" valor={totais.concluidasPeriodo} variacao={`${totais.concluidas} de ${totais.total} no total`} />
        <Indicador rotulo="Em andamento" valor={totais.emAndamento} />
        <Indicador rotulo="Pendentes" valor={totais.pendentes} />
        <Indicador rotulo="Atrasadas" valor={totais.atrasadas} variacao="Vencidas e não concluídas" bom={totais.atrasadas ? false : undefined} />
      </section>

      <section className="grid grid-cols-[repeat(auto-fit,minmax(min(22rem,100%),1fr))] gap-3">
        <Cartao titulo="Tempo por semana">
          <div className="flex h-32 items-end gap-1.5">
            {semanas.map((s) => (
              <div key={s.inicio} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1" title={`Semana de ${dia(s.inicio)}: ${formatarDuracao(s.segundos)}`}>
                <span className="text-center text-xs tabular-nums text-faint">{s.segundos ? formatarDuracao(s.segundos).split(' ')[0] : ''}</span>
                <span className="mx-auto w-full max-w-7 rounded-t bg-series-1" style={{ height: `${(s.segundos / maiorSemana) * 100}%` }} />
                <span className="truncate text-center text-xs text-faint">{dia(s.inicio)}</span>
              </div>
            ))}
          </div>
        </Cartao>
        <Cartao titulo="Onde está o foco" acao={<span className="text-xs text-muted">tempo no período</span>}>
          {totais.segundosPeriodo === 0 ? (
            <Vazio titulo="Nenhum tempo lançado no período" texto="Use o cronômetro ou o botão Lançar tempo nas tarefas." />
          ) : (
            <ol className="flex flex-col gap-2">
              {linhas.filter((l) => l.segundosPeriodo > 0).map((l) => (
                <li key={l.id}>
                  <div className="flex justify-between gap-2">
                    <Link href={l.href} className="flex min-w-0 items-center gap-2 hover:text-link hover:underline"><span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: l.cor }} /><span className="truncate">{l.nome}</span></Link>
                    <span className="shrink-0 text-xs tabular-nums text-muted">{formatarDuracao(l.segundosPeriodo)} · {Math.round(l.participacao * 100)}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-subtle"><div className="h-full rounded-full" style={{ width: `${(l.segundosPeriodo / maiorLinha) * 100}%`, background: l.cor }} /></div>
                </li>
              ))}
            </ol>
          )}
        </Cartao>
      </section>

      {atencao.length > 0 && (
        <Cartao titulo={`Precisando de atenção (${atencao.length})`}>
          <p className="mb-2 text-xs text-muted">Com tarefas abertas e sem tempo lançado nem entrega nos últimos 7 dias.</p>
          <ul className="flex flex-wrap gap-1.5">
            {atencao.map((l) => (
              <li key={l.id}>
                <Link href={l.href} className="botao botao-mini">
                  <span aria-hidden="true" className="size-2 rounded-full" style={{ background: l.cor }} />{l.nome}
                  <span className="text-xs text-faint">{l.ultimaAtividade ? `última atividade ${dia(l.ultimaAtividade)}` : 'sem atividade'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {ativas.length === 0 ? <Cartao><Vazio titulo="Nada para mostrar ainda" texto={vazio} /></Cartao> : (
        <Tabela
          rotulo={`Andamento por ${rotulo.toLocaleLowerCase('pt-BR')}`}
          colunas={[rotulo, { nome: 'Tempo no período', direita: true }, { nome: 'Tempo total', direita: true }, 'Andamento', { nome: 'Em andamento', direita: true }, { nome: 'Pendentes', direita: true }, { nome: 'Atrasadas', direita: true }, 'Última atividade', 'Situação']}
          linhas={ativas.map((l) => ({
            id: l.id,
            celulas: [
              <span key="n" className="block max-w-64">
                <Link href={l.href} className="flex min-w-0 items-center gap-2 font-medium hover:text-link hover:underline"><span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: l.cor }} /><span className="truncate">{l.nome}</span></Link>
                {l.detalhe && <span className="block truncate pl-4 text-xs text-faint">{l.detalhe}</span>}
              </span>,
              formatarDuracao(l.segundosPeriodo),
              formatarDuracao(l.segundosTotal),
              <Andamento key="a" l={l} />,
              l.emAndamento,
              l.pendentes,
              <span key="x" className={l.atrasadas ? 'font-semibold text-bad' : undefined}>{l.atrasadas}</span>,
              l.ultimaAtividade ? dia(l.ultimaAtividade) : '—',
              <Etiqueta key="s" tom={SAUDE[l.saude].tom}>{SAUDE[l.saude].rotulo}</Etiqueta>,
            ],
          }))}
        />
      )}
    </div>
  )
}
