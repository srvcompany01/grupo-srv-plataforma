import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { Toolbar } from '@/components/blocks'
import { ClientSelect } from '@/components/shell/ClientSelect'
import { Card } from '@/components/ui/states'
import { dataDeHoje } from '@/dominio/filtros'
import { consultaPeriodo, lerPeriodo } from '@/dominio/periodo-anuncios'
import { lerMes } from '@/dominio/performance'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes } from '@/servicos/clientes-plataforma'
import { Aviso } from '../_marketing/blocos'
import { Abas, Periodo } from '../_marketing/interativos'
import { EnviarAoCliente, Exportar, SeletorMes } from './Acoes'
import { GmnCliente, GmnTodos, GoogleCliente, GoogleTodos, MetaCliente, MetaTodos, OrganicoCliente, OrganicoTodos, PanoramaCliente, type Aba } from './canais'
import { ProjecaoCliente } from './projecao'
import { EvolucaoCliente, LancamentosCliente, PanoramaMensal, ResultadoDoMes } from './mensal'

export const maxDuration = 120

const ABAS: [Aba, string, boolean][] = [
  ['resumo', 'Resumo', false],
  ['evolucao', 'Evolução', true],
  ['projecao', 'Projeção', true],
  ['meta', 'Meta Ads', false],
  ['google', 'Google Ads', false],
  ['organico', 'Orgânico', false],
  ['gmn', 'Google Meu Negócio', false],
  ['lancamentos', 'Lançamentos', true],
]

const texto = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''

/**
 * Performance: resultados e análise por canal num lugar só. Sem cliente, compara os clientes (mês a mês ou por canal);
 * com um cliente, tem o panorama, a evolução mensal, cada canal, os lançamentos da equipe e o envio/exportação.
 */
export default async function Performance({ searchParams }: PageProps<'/performance'>) {
  await exigirEquipe()
  const sp = await searchParams
  const hoje = dataDeHoje(new Date())
  const periodo = lerPeriodo(sp, hoje)
  const mes = lerMes(texto(sp.mes) || undefined, hoje)
  const sb = await criarClienteServidor()
  const clientes = (await listarClientes(sb)).filter((c) => !c.interno && c.status !== 'encerrado')
  const escolhido = clientes.find((c) => c.id === texto(sp.cliente)) ?? null
  const pedida = texto(sp.aba)
  // O link da bio e o quiz agora vivem no Biolytics.
  if (pedida === 'bio') redirect(`/biolytics?aba=bio${texto(sp.cliente) ? `&cliente=${texto(sp.cliente)}` : ''}`)
  const abasVisiveis = ABAS.filter(([, , soCliente]) => escolhido || !soCliente)
  const aba: Aba = abasVisiveis.some(([a]) => a === pedida) ? (pedida as Aba) : 'resumo'

  // Meta Ads, Google Ads, Orgânico, GMN e Link da bio usam o período livre; Evolução e Lançamentos, o mês; o Resumo usa os dois.
  const doPeriodo = aba === 'meta' || aba === 'google' || aba === 'organico' || aba === 'gmn' || (aba === 'resumo' && !!escolhido)
  const q = consultaPeriodo(periodo)
  const usaMes = aba === 'resumo' || aba === 'evolucao' || aba === 'lancamentos'
  const base = `/performance?aba=${aba}${escolhido ? `&cliente=${escolhido.id}` : ''}${usaMes ? `&mes=${mes}` : ''}`
  const link = (a: Aba) => `/performance?aba=${a}${escolhido ? `&cliente=${escolhido.id}` : ''}${q ? `&${q}` : ''}&mes=${mes}`
  const ocultos = { aba, ...(escolhido ? { cliente: escolhido.id } : {}), ...(sp.de ? { de: texto(sp.de) } : {}), ...(sp.ate ? { ate: texto(sp.ate) } : {}), ...(sp.dias ? { dias: texto(sp.dias) } : {}) }
  const periodoXlsx = `de=${periodo.de}&ate=${periodo.ate}`

  return (
    <div className="flex flex-col gap-3">
      <Toolbar>
        <span className="w-64 max-sm:w-full"><ClientSelect /></span>
        {doPeriodo && <Periodo key={`${periodo.de}:${periodo.ate}`} base={base} periodo={periodo} hoje={hoje} />}
        {usaMes && <SeletorMes mes={mes} hoje={hoje} ocultos={ocultos} />}
        <span className="ml-auto flex gap-2">
          {escolhido ? (
            <>
              <EnviarAoCliente key={escolhido.id} clienteId={escolhido.id} nome={escolhido.nome} hoje={hoje} />
              <Exportar href={`/api/performance/exportar?cliente=${escolhido.id}&${periodoXlsx}`} rotulo="Baixar planilha (.xlsx) do período" nota="A planilha segue o período escolhido no topo. Para PDF, use Enviar ao cliente, gere o relatório e toque em Baixar PDF." />
            </>
          ) : <Exportar href={`/api/performance/exportar?mes=${mes}`} rotulo="Baixar planilha (.xlsx) de todos os clientes no mês" nota="Um arquivo com todos os clientes no mês escolhido." />}
        </span>
      </Toolbar>

      <Abas rotulo="Seções da Performance" atual={aba} itens={abasVisiveis.map(([id, name]) => ({ id, name, href: link(id) }))} />

      <Suspense key={`${aba}-${escolhido?.id}-${q}-${mes}`} fallback={<Card><p role="status" className="py-6 text-center text-muted">Buscando os números…</p></Card>}>
        {aba === 'resumo' ? (
          escolhido ? (
            <div className="flex flex-col gap-3">
              <PanoramaCliente c={escolhido} periodo={periodo} />
              <ResultadoDoMes cliente={escolhido} mes={mes} hoje={hoje} />
            </div>
          ) : <PanoramaMensal clientes={clientes} mes={mes} hoje={hoje} />
        )
          : aba === 'evolucao' ? (escolhido ? <EvolucaoCliente cliente={escolhido} mes={mes} hoje={hoje} /> : <Aviso>Escolha um cliente para ver a evolução mês a mês.</Aviso>)
          : aba === 'projecao' ? (escolhido ? <ProjecaoCliente cliente={escolhido} hoje={hoje} ajustesBrutos={{ inv: texto(sp.inv) || undefined, org: texto(sp.org) || undefined, conv: texto(sp.conv) || undefined }} /> : <Aviso>Escolha um cliente para ver a projeção dos próximos 3 meses.</Aviso>)
          : aba === 'lancamentos' ? (escolhido ? <LancamentosCliente cliente={escolhido} mes={mes} hoje={hoje} /> : <Aviso>Escolha um cliente para lançar o faturamento.</Aviso>)
          : aba === 'meta' ? (escolhido ? <MetaCliente c={escolhido} periodo={periodo} /> : <MetaTodos clientes={clientes} periodo={periodo} />)
          : aba === 'google' ? (escolhido ? <GoogleCliente c={escolhido} periodo={periodo} /> : <GoogleTodos clientes={clientes} periodo={periodo} />)
          : aba === 'organico' ? (escolhido ? <OrganicoCliente c={escolhido} periodo={periodo} /> : <OrganicoTodos clientes={clientes} periodo={periodo} />)
          : aba === 'gmn' ? (escolhido ? <GmnCliente c={escolhido} periodo={periodo} /> : <GmnTodos clientes={clientes} />)
          : null}
      </Suspense>
    </div>
  )
}
