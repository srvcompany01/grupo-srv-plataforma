import { Download } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { SeletorPeriodo } from '@/componentes/anuncios/SeletorPeriodo'
import { SeletorClienteTopo } from '@/componentes/app/SeletorClienteTopo'
import { TituloTela } from '@/componentes/app/TituloTela'
import { Cartao, LinhasCarregando, Vazio } from '@/componentes/ui/blocos'
import { dataDeHoje } from '@/dominio/filtros'
import { consultaPeriodo, lerPeriodo, rotuloPeriodo } from '@/dominio/periodo-anuncios'
import { lerMes, rotuloMesLongo } from '@/dominio/performance'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes } from '@/servicos/clientes-plataforma'
import { BotaoEnviar } from './BotaoEnviar'
import { GmnCliente, GmnTodos, GoogleCliente, GoogleTodos, MetaCliente, MetaTodos, OrganicoCliente, OrganicoTodos, PanoramaCliente, type Aba } from './canais'
import { EvolucaoCliente, LancamentosCliente, PanoramaMensal, ResultadoDoMes, SeletorMes } from './mensal'
import { ProjecaoCliente } from './projecao'

export const maxDuration = 120

const ABAS: [Aba, string][] = [
  ['resumo', 'Resumo'], ['evolucao', 'Evolução'], ['projecao', 'Projeção'], ['meta', 'Meta Ads'],
  ['google', 'Google Ads'], ['organico', 'Orgânico'], ['gmn', 'Google Meu Negócio'], ['lancamentos', 'Lançamentos'],
]
/** Só fazem sentido com um cliente escolhido. */
const PEDE_CLIENTE: Partial<Record<Aba, string>> = {
  evolucao: 'A evolução mês a mês é de um cliente por vez.', projecao: 'A projeção dos próximos 3 meses é de um cliente por vez.', lancamentos: 'O faturamento é lançado por cliente.',
}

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
  const aba: Aba = ABAS.some(([a]) => a === pedida) ? (pedida as Aba) : 'resumo'

  // Meta Ads, Google Ads, Orgânico, GMN e Link da bio usam o período livre; Evolução e Lançamentos, o mês; o Resumo usa os dois.
  const doPeriodo = aba === 'meta' || aba === 'google' || aba === 'organico' || aba === 'gmn' || (aba === 'resumo' && !!escolhido)
  const q = consultaPeriodo(periodo)
  const base = `/performance?aba=${aba}${escolhido ? `&cliente=${escolhido.id}` : ''}${aba === 'resumo' || aba === 'evolucao' || aba === 'lancamentos' ? `&mes=${mes}` : ''}`
  const link = (a: Aba) => `/performance?aba=${a}${escolhido ? `&cliente=${escolhido.id}` : ''}${q ? `&${q}` : ''}&mes=${mes}`
  const ocultos = { aba, ...(escolhido ? { cliente: escolhido.id } : {}), ...(sp.de ? { de: texto(sp.de) } : {}), ...(sp.ate ? { ate: texto(sp.ate) } : {}), ...(sp.dias ? { dias: texto(sp.dias) } : {}) }
  const seletorMes = <SeletorMes mes={mes} hoje={hoje} ocultos={ocultos} />
  const doMes = aba === 'evolucao' || aba === 'lancamentos' || (aba === 'resumo' && !escolhido)
  const topo = clientes.map((c) => ({ id: c.id, nome: c.nome, cor: c.cor }))
  const planilha = `/api/performance/exportar?${escolhido ? `cliente=${escolhido.id}&de=${periodo.de}&ate=${periodo.ate}` : `mes=${mes}`}`

  return (
    <div className="page-shell relatorio">
      <TituloTela titulo="Performance" />
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-64 max-sm:w-full"><SeletorClienteTopo clientes={topo} /></div>
        {doPeriodo && <SeletorPeriodo base={base} periodo={periodo} hoje={hoje} />}
        {doMes && seletorMes}
        <div className="ml-auto flex flex-wrap items-center gap-2 max-sm:ml-0">
          {escolhido && <BotaoEnviar clienteId={escolhido.id} nome={escolhido.nome} hoje={hoje} temWhatsapp={!!escolhido.whatsapp} />}
          {(escolhido || aba === 'resumo') && <a href={planilha} className="botao" title={escolhido ? `Planilha (.xlsx) de ${rotuloPeriodo(periodo)}` : `Planilha (.xlsx) de todos os clientes em ${rotuloMesLongo(mes)}`}><Download /> Exportar</a>}
        </div>
      </div>

      <nav className="abas" aria-label="Seções da Performance">
        {ABAS.map(([a, rotulo]) => <Link key={a} href={link(a)} className="aba" aria-current={aba === a ? 'page' : undefined}>{rotulo}</Link>)}
      </nav>

      {!escolhido && PEDE_CLIENTE[aba] ? (
        <Cartao><Vazio titulo="Escolha um cliente" texto={PEDE_CLIENTE[aba]} acao={<div className="w-64 text-left"><SeletorClienteTopo clientes={topo} /></div>} /></Cartao>
      ) : (
        <div className="flex min-w-0 flex-col gap-3">
          <Suspense key={`${aba}-${escolhido?.id}-${q}-${mes}`} fallback={<Cartao semRecuo><LinhasCarregando linhas={6} /></Cartao>}>
            {escolhido ? (
              aba === 'evolucao' ? <EvolucaoCliente cliente={escolhido} mes={mes} hoje={hoje} />
              : aba === 'projecao' ? <ProjecaoCliente cliente={escolhido} hoje={hoje} ajustesBrutos={{ inv: texto(sp.inv) || undefined, org: texto(sp.org) || undefined, conv: texto(sp.conv) || undefined }} />
              : aba === 'lancamentos' ? <LancamentosCliente cliente={escolhido} mes={mes} hoje={hoje} />
              : aba === 'meta' ? <MetaCliente c={escolhido} periodo={periodo} />
              : aba === 'google' ? <GoogleCliente c={escolhido} periodo={periodo} />
              : aba === 'organico' ? <OrganicoCliente c={escolhido} periodo={periodo} />
              : aba === 'gmn' ? <GmnCliente c={escolhido} periodo={periodo} />
              : <><PanoramaCliente c={escolhido} periodo={periodo} /><ResultadoDoMes cliente={escolhido} mes={mes} hoje={hoje} acoes={seletorMes} /></>
            ) : (
              aba === 'meta' ? <MetaTodos clientes={clientes} periodo={periodo} />
              : aba === 'google' ? <GoogleTodos clientes={clientes} periodo={periodo} />
              : aba === 'organico' ? <OrganicoTodos clientes={clientes} periodo={periodo} />
              : aba === 'gmn' ? <GmnTodos clientes={clientes} />
              : <PanoramaMensal clientes={clientes} mes={mes} hoje={hoje} />
            )}
          </Suspense>
        </div>
      )}
    </div>
  )
}
