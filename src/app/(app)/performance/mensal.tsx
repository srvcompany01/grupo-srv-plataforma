import { ChartColumn } from 'lucide-react'
import { Numeros, type Numero } from '@/componentes/insights/BlocoAnalise'
import { GraficoDiario } from '@/componentes/insights/GraficoDiario'
import { NomeCliente } from '@/componentes/NomeCliente'
import { Cartao, Secao, Tabela, Vazio } from '@/componentes/ui/blocos'
import { tomVariacao } from '@/dominio/insights'
import { indicadores, intervaloDoMes, mesAnterior, mesesAte, rotuloMesCurto, rotuloMesLongo } from '@/dominio/performance'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { botaoSecundario, campo } from '@/lib/ui'
import type { Cliente } from '@/servicos/clientes-plataforma'
import { situacaoGoogle } from '@/servicos/google-agencia'
import { historicoDoCliente, investido, leadsPagos, linkBioDoCliente, type MesPerformance } from '@/servicos/performance'
import { CartoesDeContatos } from './contatos'
import { LancarMes } from './Formularios'

const reais = (n: number | null) => (n === null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: n >= 1000 ? 0 : 2 }))
const inteiro = (n: number | null) => (n === null ? '—' : Math.round(n).toLocaleString('pt-BR'))
const vezes = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}x`)
const pct = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`)

export const numerosDe = (m: MesPerformance) => indicadores({ investido: investido(m), leadsPagos: leadsPagos(m), leadsOrganicos: m.leadsOrganicos, faturamento: m.faturamento, vendas: m.vendas })

export function kpis(m: MesPerformance, ant: MesPerformance | null): Numero[] {
  const i = numerosDe(m)
  const variacao = (a: number, b: number | undefined) => (b === undefined || !b ? undefined : ((a - b) / b) * 100)
  const vInv = variacao(investido(m), ant ? investido(ant) : undefined)
  const vMeta = variacao(m.investidoMeta, ant?.investidoMeta)
  const vGoogle = variacao(m.investidoGoogle, ant?.investidoGoogle)
  const vLeads = variacao(i.leads, ant ? numerosDe(ant).leads : undefined)
  const vFat = m.faturamento === null ? undefined : variacao(m.faturamento, ant?.faturamento ?? undefined)
  const seta = (v: number | undefined) => (v === undefined ? undefined : `${v >= 0 ? '▲ +' : '▼ '}${pct(v)} vs mês anterior`)
  return [
    { rotulo: 'Investido total (Meta + Google)', valor: reais(investido(m)), extra: [seta(vInv), `Meta ${reais(m.investidoMeta)} · Google ${reais(m.investidoGoogle)}`].filter(Boolean).join(' · ') },
    { rotulo: 'Investido na Meta', valor: reais(m.investidoMeta), extra: seta(vMeta) },
    { rotulo: 'Investido no Google Ads', valor: reais(m.investidoGoogle), extra: seta(vGoogle) },
    { rotulo: 'Leads (pagos + orgânicos)', valor: inteiro(i.leads), extra: seta(vLeads), tom: vLeads === undefined ? undefined : tomVariacao(vLeads), rotuloTom: vLeads !== undefined && vLeads >= 0 ? 'Subindo' : 'Caindo' },
    { rotulo: 'Custo por lead', valor: reais(i.cpl), extra: 'só leads pagos' },
    { rotulo: 'Faturamento', valor: reais(m.faturamento), extra: m.faturamento === null ? 'não lançado' : seta(vFat), tom: vFat === undefined ? undefined : tomVariacao(vFat), rotuloTom: vFat !== undefined && vFat >= 0 ? 'Subindo' : 'Caindo' },
    { rotulo: 'ROAS', valor: vezes(i.roas), extra: 'faturamento ÷ investido', tom: i.roas === null ? undefined : i.roas >= 3 ? 'bom' : i.roas >= 1 ? 'atencao' : 'ruim', rotuloTom: i.roas === null ? undefined : i.roas >= 3 ? 'Saudável' : i.roas >= 1 ? 'Apertado' : 'Prejuízo' },
    { rotulo: 'Vendas (opcional)', valor: inteiro(m.vendas), extra: i.conversao === null ? (m.vendas === null ? 'não informado' : undefined) : `${pct(i.conversao)} dos leads · ticket ${reais(i.ticketMedio)}` },
  ]
}

/** Lista de "rótulo: valor" em colunas, dentro de um cartão. */
function Fontes({ itens }: { itens: { rotulo: string; valor: string; extra?: string }[] }) {
  return (
    <dl className="grid gap-x-6 sm:grid-cols-2">
      {itens.map((i) => (
        <div key={i.rotulo} className="flex min-h-9 items-center justify-between gap-3 border-b border-line py-1">
          <dt className="min-w-0 text-muted">{i.rotulo}</dt>
          <dd className="shrink-0 text-right font-medium tabular-nums">{i.valor}{i.extra && <span className="ml-1.5 text-xs font-normal text-faint">{i.extra}</span>}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Tabela de meses (por cliente) ou de clientes (panorama): mesmas colunas. */
export function TabelaMeses({ rotulo, primeira, linhas, total }: { rotulo: string; primeira: string; linhas: { chave: string; rotulo: React.ReactNode; m: MesPerformance }[]; total?: MesPerformance }) {
  const celulas = (nome: React.ReactNode, m: MesPerformance) => {
    const i = numerosDe(m)
    return [
      nome, <strong key="t" className="font-semibold">{reais(investido(m))}</strong>, reais(m.investidoMeta), reais(m.investidoGoogle), inteiro(leadsPagos(m)), m.cliquesPerfilInstagram === null ? '—' : inteiro(m.cliquesPerfilInstagram),
      inteiro(m.cliquesLinkBio), inteiro(m.leadsOrganicos), reais(i.cpl), reais(m.faturamento), inteiro(m.vendas),
      <span key="r" className={`font-semibold ${i.roas === null ? 'text-faint' : i.roas >= 3 ? 'text-ok' : i.roas >= 1 ? 'text-warn' : 'text-bad'}`}>{vezes(i.roas)}</span>,
    ]
  }
  return (
    <Tabela
      rotulo={rotulo}
      colunas={[primeira, ...['Investido total', 'Meta', 'Google', 'Leads pagos', 'Cliques perfil IG', 'Cliques na bio', 'Leads orgânicos', 'CPL', 'Faturamento', 'Vendas', 'ROAS'].map((nome) => ({ nome, direita: true as const }))]}
      linhas={[...linhas.map((l) => ({ id: l.chave, celulas: celulas(l.rotulo, l.m) })), ...(total ? [{ id: 'total', celulas: celulas('Total', total), forte: true }] : [])]}
    />
  )
}

const Avisos = ({ children }: { children: React.ReactNode }) => <div className="space-y-1 rounded-xl bg-warn-bg px-3 py-2 text-warn">{children}</div>

export async function PanoramaMensal({ clientes, mes, hoje }: { clientes: Cliente[]; mes: string; hoje: string }) {
  const sb = await criarClienteServidor()
  const google = await situacaoGoogle()
  const linhas = await Promise.all(clientes.map(async (c) => ({ c, h: await historicoDoCliente(sb, c, [mes], hoje, google.conectado) })))
  const somaN = (f: (m: MesPerformance) => number | null) => {
    const v = linhas.map((l) => f(l.h.meses[0])).filter((x): x is number => x !== null)
    return v.length ? v.reduce((a, b) => a + b, 0) : null
  }
  const total: MesPerformance = {
    mes,
    investidoMeta: somaN((m) => m.investidoMeta) ?? 0,
    investidoMetaMarca: somaN((m) => m.investidoMetaMarca) ?? 0,
    investidoGoogle: somaN((m) => m.investidoGoogle) ?? 0,
    formularios: somaN((m) => m.formularios) ?? 0,
    leadsNaMeta: somaN((m) => m.leadsNaMeta) ?? 0,
    leadsSite: somaN((m) => m.leadsSite) ?? 0,
    conversas: somaN((m) => m.conversas) ?? 0,
    conversoesGoogle: somaN((m) => m.conversoesGoogle) ?? 0,
    cliquesPerfilInstagram: somaN((m) => m.cliquesPerfilInstagram),
    cliquesLinkBio: somaN((m) => m.cliquesLinkBio) ?? 0,
    leadsOrganicos: somaN((m) => m.leadsOrganicos) ?? 0,
    faturamento: somaN((m) => m.faturamento),
    vendas: somaN((m) => m.vendas),
    notas: '',
  }
  const ativos = linhas
    .filter(({ h: { meses: [m] } }) => investido(m) || leadsPagos(m) || m.faturamento !== null || m.cliquesLinkBio || m.leadsOrganicos || m.cliquesPerfilInstagram)
    .sort((a, b) => investido(b.h.meses[0]) - investido(a.h.meses[0]))
  const semLancar = linhas.filter((l) => investido(l.h.meses[0]) > 0 && l.h.meses[0].faturamento === null)
  const erros = linhas.flatMap((l) => l.h.erros.map((e) => ({ c: l.c, e })))
  const q = `mes=${mes}`
  const periodo = intervaloDoMes(mes, hoje)
  return (
    <>
      <Numeros itens={kpis(total, null)} />
      <CartoesDeContatos
        clientes={clientes} de={periodo.de} ate={periodo.ate} hoje={hoje} googleConectado={google.conectado}
        origens={[{ rotulo: 'Meta Ads', valor: total.formularios + total.conversas + total.leadsSite }, { rotulo: 'Google Ads', valor: Math.round(total.conversoesGoogle) }, { rotulo: 'Orgânico (link da bio)', valor: total.leadsOrganicos }]}
      />
      <Secao titulo={`Panorama de ${rotuloMesLongo(mes)}`} descricao="Todos os clientes: contatos, investimento e faturamento do mês">
        {semLancar.length > 0 && (
          <Avisos>
            Faturamento não lançado de {semLancar.length} cliente(s) com anúncios: {semLancar.map((l, i) => <span key={l.c.id}>{i > 0 && ', '}<NomeCliente nome={l.c.nome} href={`/performance?cliente=${l.c.id}&${q}`} /></span>)}. Sem ele, o ROAS do mês fica incompleto.
          </Avisos>
        )}
        {ativos.length === 0 ? (
          <Cartao><Vazio icone={ChartColumn} titulo="Sem resultados neste mês" texto="Nenhum cliente teve anúncios, cliques ou faturamento lançado." /></Cartao>
        ) : (
          <TabelaMeses rotulo={`Clientes em ${rotuloMesLongo(mes)}`} primeira="Cliente" linhas={ativos.map(({ c, h }) => ({ chave: c.id, rotulo: <NomeCliente nome={c.nome} href={`/performance?cliente=${c.id}&${q}`} />, m: h.meses[0] }))} total={total} />
        )}
        {erros.length > 0 && (
          <details className="text-xs text-muted">
            <summary className="cursor-pointer">{erros.length} aviso(s) ao buscar os dados</summary>
            <ul className="mt-1 space-y-0.5">{erros.map(({ c, e }) => <li key={`${c.id}${e}`}><NomeCliente nome={c.nome} />: {e}</li>)}</ul>
          </details>
        )}
      </Secao>
    </>
  )
}

/** Escolhe o mês (resultados e lançamentos são mensais); mantém cliente, aba e período. */
export function SeletorMes({ mes, hoje, ocultos }: { mes: string; hoje: string; ocultos: Record<string, string> }) {
  return (
    <form action="/performance" className="flex items-center gap-2">
      {Object.entries(ocultos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <input type="month" name="mes" defaultValue={mes} max={hoje.slice(0, 7)} className={`${campo} w-40 max-md:w-44`} aria-label="Mês" />
      <button type="submit" className={botaoSecundario}>Ver</button>
    </form>
  )
}

/** Resultado de um mês de um cliente: investimento (Meta, Google e total), leads, faturamento, ROAS e de onde vêm os leads. */
export async function ResultadoDoMes({ cliente, mes, hoje, acoes }: { cliente: Cliente; mes: string; hoje: string; acoes?: React.ReactNode }) {
  const sb = await criarClienteServidor()
  const [google, bio] = await Promise.all([situacaoGoogle(), linkBioDoCliente(sb, cliente.id)])
  const h = await historicoDoCliente(sb, cliente, mesesAte(mes, 2), hoje, google.conectado)
  const atual = h.meses[h.meses.length - 1]
  const ant = h.meses.find((m) => m.mes === mesAnterior(mes)) ?? null
  return (
    <>
      {h.erros.length > 0 && <Avisos>{h.erros.map((e) => <p key={e}>{e}</p>)}</Avisos>}
      <Secao titulo={`Resultado de ${rotuloMesLongo(mes)}`} descricao="Anúncios da Meta e do Google, orgânico e o faturamento lançado" acoes={acoes}>
        <Numeros itens={kpis(atual, ant)} />
        <Cartao titulo="De onde vieram os números do mês">
          <Fontes itens={[
            { rotulo: 'Formulários instantâneos (Meta)', valor: inteiro(atual.formularios), extra: atual.leadsSite ? `+ ${inteiro(atual.leadsSite)} leads do site` : undefined },
            { rotulo: 'Conversas WhatsApp/Direct (Meta)', valor: inteiro(atual.conversas) },
            { rotulo: 'Conversões (Google Ads)', valor: cliente.googleAdsId ? inteiro(atual.conversoesGoogle) : 'sem conta' },
            { rotulo: 'Toques nos botões de contato do perfil (Instagram)', valor: atual.cliquesPerfilInstagram === null ? (cliente.metaPaginaId ? 'Meta não entregou' : 'sem Página') : inteiro(atual.cliquesPerfilInstagram) },
            { rotulo: 'Cliques no link da bio', valor: bio?.slug ? inteiro(atual.cliquesLinkBio) : 'sem página da bio' },
            { rotulo: 'Leads orgânicos (quiz da bio)', valor: bio?.slug ? inteiro(atual.leadsOrganicos) : 'sem página da bio', extra: bio?.slug && atual.cliquesLinkBio ? `${pct((atual.leadsOrganicos / atual.cliquesLinkBio) * 100)} dos cliques` : undefined },
            { rotulo: 'Investido na Meta', valor: reais(atual.investidoMeta) },
            { rotulo: 'Investido no Google Ads', valor: reais(atual.investidoGoogle) },
            { rotulo: 'Investido total', valor: reais(investido(atual)) },
            { rotulo: 'Custo por venda', valor: reais(numerosDe(atual).custoPorVenda) },
          ]} />
        </Cartao>
      </Secao>
    </>
  )
}

/** Últimos 12 meses de um cliente: gráficos e a tabela mês a mês. */
export async function EvolucaoCliente({ cliente, mes, hoje }: { cliente: Cliente; mes: string; hoje: string }) {
  const sb = await criarClienteServidor()
  const google = await situacaoGoogle()
  const meses = mesesAte(mes, 12)
  const h = await historicoDoCliente(sb, cliente, meses, hoje, google.conectado)
  const comDados = h.meses.filter((m) => investido(m) || leadsPagos(m) || m.faturamento !== null || m.cliquesLinkBio)
  return (
    <>
      {h.erros.length > 0 && <Avisos>{h.erros.map((e) => <p key={e}>{e}</p>)}</Avisos>}
      {comDados.length === 0 ? (
        <Cartao><Vazio icone={ChartColumn} titulo="Ainda sem dados" texto={`Nada registrado nos 12 meses até ${rotuloMesLongo(mes)}.`} /></Cartao>
      ) : (
        <>
          <Cartao titulo="Investido x faturamento">
            <GraficoDiario titulo="Investido x faturamento" semTitulo altura={240} dias={meses} rotulo={rotuloMesCurto} formato={(n) => reais(n)} series={[{ nome: 'Investido total', valores: h.meses.map(investido) }, { nome: 'Faturamento', valores: h.meses.map((m) => m.faturamento ?? 0) }]} />
          </Cartao>
          <div className="grid gap-3 lg:grid-cols-2">
            <Cartao titulo="Investido por plataforma"><GraficoDiario titulo="Investido por plataforma" semTitulo altura={200} dias={meses} rotulo={rotuloMesCurto} formato={(n) => reais(n)} series={[{ nome: 'Meta', valores: h.meses.map((m) => m.investidoMeta) }, { nome: 'Google Ads', valores: h.meses.map((m) => m.investidoGoogle) }]} /></Cartao>
            <Cartao titulo="Contatos por mês"><GraficoDiario titulo="Contatos por mês" semTitulo altura={200} dias={meses} rotulo={rotuloMesCurto} tipo="barras" formato={(n) => inteiro(n)} series={[{ nome: 'Contatos', valores: h.meses.map((m) => numerosDe(m).leads) }]} /></Cartao>
          </div>
          <Secao titulo="Mês a mês" descricao={`Últimos 12 meses até ${rotuloMesLongo(mes)}`}>
            <TabelaMeses rotulo="Resultados mês a mês" primeira="Mês" linhas={[...h.meses].reverse().map((m) => ({ chave: m.mes, rotulo: <span className="inline-block first-letter:uppercase">{rotuloMesLongo(m.mes)}</span>, m }))} />
          </Secao>
        </>
      )}
    </>
  )
}

/** O que a equipe lança: faturamento e vendas do mês. A página da bio, o quiz e o resto da captação ficam no Biolytics. */
export async function LancamentosCliente({ cliente, mes, hoje }: { cliente: Cliente; mes: string; hoje: string }) {
  const sb = await criarClienteServidor()
  const google = await situacaoGoogle()
  const h = await historicoDoCliente(sb, cliente, [mes], hoje, google.conectado)
  const atual = h.meses[0]
  return (
    <>
      <p className="text-muted">Faturamento (obrigatório) e vendas (opcional) de {rotuloMesLongo(mes)}. Só a equipe vê.</p>
      <Cartao titulo={`Lançar ${rotuloMesLongo(mes)}`} className="max-w-3xl">
        <LancarMes key={mes} clienteId={cliente.id} mes={mes} faturamento={atual.faturamento} vendas={atual.vendas} notas={atual.notas} />
      </Cartao>
    </>
  )
}
