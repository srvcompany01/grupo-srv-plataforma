import Link from 'next/link'
import { Suspense } from 'react'
import { GraficoDiario } from '@/componentes/insights/GraficoDiario'
import { NomeCliente } from '@/componentes/NomeCliente'
import { Cartao, Indicador, LinhasCarregando, Vazio } from '@/componentes/ui/blocos'
import { somarDias } from '@/dominio/agenda'
import { indicadores, mesAnterior, rotuloMesLongo } from '@/dominio/performance'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import type { Cliente } from '@/servicos/clientes-plataforma'
import { situacaoGoogle } from '@/servicos/google-agencia'
import { contatosPorDia, historicoDoCliente, investido, leadsPagos, type MesPerformance } from '@/servicos/performance'

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: v >= 1000 ? 0 : 2 })
const inteiro = (v: number) => v.toLocaleString('pt-BR')
const soma = (ms: MesPerformance[]) => ({
  investido: ms.reduce((s, m) => s + investido(m), 0),
  leadsPagos: ms.reduce((s, m) => s + leadsPagos(m), 0),
  leadsOrganicos: ms.reduce((s, m) => s + m.leadsOrganicos, 0),
  faturamento: ms.some((m) => m.faturamento !== null) ? ms.reduce((s, m) => s + (m.faturamento ?? 0), 0) : null,
  vendas: ms.some((m) => m.vendas !== null) ? ms.reduce((s, m) => s + (m.vendas ?? 0), 0) : null,
})
/** Variação contra o mês anterior completo. */
const variacao = (atual: number | null, antes: number | null) => {
  if (atual === null || !antes) return { texto: 'Sem base de comparação', v: null }
  const v = Math.round(((atual - antes) / antes) * 100)
  return { texto: v === 0 ? 'Igual ao mês anterior' : `${Math.abs(v)}% ${v > 0 ? 'acima' : 'abaixo'} do mês anterior`, v }
}
const verPerformance = (mes: string) => <Link href={`/performance?mes=${mes}`} className="botao botao-fantasma botao-mini">Ver performance</Link>

/** Só vai até ontem: o dia de hoje ainda está em curso e a Meta cobra consulta nova para ele. */
async function ContatosDoMes({ clientes, mes, hoje, googleConectado }: { clientes: Cliente[]; mes: string; hoje: string; googleConectado: boolean }) {
  const ontem = somarDias(hoje, -1)
  if (ontem < `${mes}-01`) return <p className="text-xs text-muted">O gráfico de contatos por dia começa amanhã.</p>
  const r = await contatosPorDia(await criarClienteServidor(), clientes, `${mes}-01`, ontem, googleConectado).catch(() => null)
  if (!r) return <p className="text-xs text-muted">Contatos por dia indisponíveis no momento.</p>
  return (
    <>
      <GraficoDiario titulo="Contatos por dia, até ontem" semTitulo tipo="barras" altura={150} dias={r.dias} series={[{ nome: 'Contatos por dia, até ontem', valores: r.valores }]} formato={inteiro} />
      {r.parcial && <p className="mt-1 text-xs text-faint">Uma das contas de anúncio não respondeu: o gráfico pode estar incompleto.</p>}
    </>
  )
}

/** Resultado do mês de todos os clientes ativos (mesmos números do Panorama de Performance) e o que ficou sem lançar. */
export async function ResumoMes({ clientes, mes, hoje }: { clientes: Cliente[]; mes: string; hoje: string }) {
  const antes = mesAnterior(mes)
  const carregar = async () => {
    const sb = await criarClienteServidor()
    const google = await situacaoGoogle()
    return { google: google.conectado, linhas: await Promise.all(clientes.map(async (c) => ({ c, h: await historicoDoCliente(sb, c, [antes, mes], hoje, google.conectado) }))) }
  }
  const lido = await carregar().catch(() => null)
  if (lido === null) return <Cartao titulo="Resultado do mês" acao={verPerformance(mes)}><Vazio titulo="Resultado indisponível" texto="O resumo de performance não carregou. Tente de novo em instantes." /></Cartao>
  const { linhas, google } = lido
  const atual = soma(linhas.map((l) => l.h.meses[1]))
  const anterior = soma(linhas.map((l) => l.h.meses[0]))
  const ind = indicadores(atual)
  const indAntes = indicadores(anterior)
  const contatos = variacao(ind.leads, indAntes.leads)
  const verba = variacao(atual.investido, anterior.investido)
  const custo = variacao(ind.cpl, indAntes.cpl)
  const faturamento = variacao(atual.faturamento, anterior.faturamento)
  const semLancar = linhas.filter((l) => investido(l.h.meses[1]) > 0 && l.h.meses[1].faturamento === null).map((l) => l.c)
  return (
    <Cartao titulo={`Resultado de ${rotuloMesLongo(mes)}`} acao={verPerformance(mes)}>
      <div className="mb-3 grid grid-cols-3 gap-2 max-sm:grid-cols-1">
        <Indicador rotulo="Contatos gerados" valor={inteiro(ind.leads)} variacao={contatos.texto} bom={contatos.v ? contatos.v > 0 : undefined} />
        <Indicador rotulo="Investimento em anúncios" valor={reais(atual.investido)} variacao={verba.texto} />
        <Indicador rotulo="Custo por contato" valor={ind.cpl === null ? '—' : reais(ind.cpl)} variacao={custo.texto} bom={custo.v ? custo.v < 0 : undefined} />
      </div>
      <Suspense fallback={<div role="status" aria-label="Carregando o gráfico" className="skeleton h-[196px] w-full" />}>
        <ContatosDoMes clientes={clientes} mes={mes} hoje={hoje} googleConectado={google} />
      </Suspense>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-3">
        <div className="flex flex-wrap items-baseline gap-x-2"><dt className="text-muted">Faturamento informado</dt><dd className="font-semibold tabular-nums">{atual.faturamento === null ? '—' : reais(atual.faturamento)}</dd>{faturamento.v !== null && <dd className="text-xs text-muted">{faturamento.texto}</dd>}</div>
        <div className="flex items-baseline gap-2"><dt className="text-muted">ROAS</dt><dd className="font-semibold tabular-nums">{ind.roas === null ? '—' : `${ind.roas.toFixed(1).replace('.', ',')}x`}</dd></div>
      </dl>
      {semLancar.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          Faturamento ainda não informado: {semLancar.map((c, i) => <span key={c.id} className="[&_a]:text-link [&_a:hover]:underline">{i > 0 && ', '}<NomeCliente nome={c.nome} href={`/performance?cliente=${c.id}&mes=${mes}`} /></span>)}. Os totais consideram os valores já lançados.
        </p>
      )}
      <p className="mt-2 text-xs text-faint">Clientes ativos. Mês em andamento, comparado ao mês anterior completo.</p>
    </Cartao>
  )
}

export function ResumoMesCarregando() {
  return <Cartao titulo="Resultado do mês"><LinhasCarregando linhas={6} /></Cartao>
}
