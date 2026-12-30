import { BadgeDollarSign, CalendarRange, Camera, ClipboardList, MessageCircle, MousePointerClick, ShoppingBag, Target, TrendingUp, UserCheck, Wallet } from 'lucide-react'
import { NomeCliente } from '@/componentes/NomeCliente'
import { tomVariacao } from '@/dominio/insights'
import { indicadores, mesAnterior, mesesAte, rotuloMesCurto, rotuloMesLongo } from '@/dominio/performance'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { Card } from '@/components/ui/states'
import { Alerta, Aviso, Bloco as Modulo, GraficoDiario, Numeros, type Numero } from '../_marketing/blocos'
import { Tabela } from '../_marketing/interativos'
import type { Cliente } from '@/servicos/clientes-plataforma'
import { situacaoGoogle } from '@/servicos/google-agencia'
import { historicoDoCliente, investido, leadsPagos, linkBioDoCliente, type MesPerformance } from '@/servicos/performance'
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
    { rotulo: 'Investido total (Meta + Google)', valor: reais(investido(m)), extra: [seta(vInv), `Meta ${reais(m.investidoMeta)} · Google ${reais(m.investidoGoogle)}`].filter(Boolean).join(' · '), icone: Wallet, cor: '#1d6fe0' },
    { rotulo: 'Investido na Meta', valor: reais(m.investidoMeta), extra: seta(vMeta), icone: Wallet, cor: '#0866ff' },
    { rotulo: 'Investido no Google Ads', valor: reais(m.investidoGoogle), extra: seta(vGoogle), icone: Wallet, cor: '#e0620d' },
    { rotulo: 'Leads (pagos + orgânicos)', valor: inteiro(i.leads), extra: seta(vLeads), tom: vLeads === undefined ? undefined : tomVariacao(vLeads), rotuloTom: vLeads !== undefined && vLeads >= 0 ? 'Subindo' : 'Caindo', icone: Target, cor: '#7c3aed' },
    { rotulo: 'Custo por lead', valor: reais(i.cpl), extra: 'só leads pagos', icone: ClipboardList, cor: '#e0620d' },
    { rotulo: 'Faturamento', valor: reais(m.faturamento), extra: m.faturamento === null ? 'não lançado' : seta(vFat), tom: vFat === undefined ? undefined : tomVariacao(vFat), rotuloTom: vFat !== undefined && vFat >= 0 ? 'Subindo' : 'Caindo', icone: BadgeDollarSign, cor: '#16a34a' },
    { rotulo: 'ROAS', valor: vezes(i.roas), extra: 'faturamento ÷ investido', tom: i.roas === null ? undefined : i.roas >= 3 ? 'bom' : i.roas >= 1 ? 'atencao' : 'ruim', rotuloTom: i.roas === null ? undefined : i.roas >= 3 ? 'Saudável' : i.roas >= 1 ? 'Apertado' : 'Prejuízo', icone: TrendingUp, cor: '#e08a00' },
    { rotulo: 'Vendas (opcional)', valor: inteiro(m.vendas), extra: i.conversao === null ? (m.vendas === null ? 'não informado' : undefined) : `${pct(i.conversao)} dos leads · ticket ${reais(i.ticketMedio)}`, icone: ShoppingBag, cor: '#db2777' },
  ]
}

function Fonte({ rotulo, valor, extra }: { icone?: unknown; cor?: string; rotulo: string; valor: string; extra?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-1">
      <dt className="text-muted">{rotulo}</dt>
      <dd className="text-right font-semibold tabular-nums">{valor}{extra && <span className="ml-1.5 text-xs font-normal text-faint">{extra}</span>}</dd>
    </div>
  )
}

/** Tabela de meses (por cliente) ou de clientes (panorama): mesmas colunas. */
export function TabelaMeses({ rotulo: nome = 'Mês', linhas, total }: { rotulo?: string; linhas: { chave: string; rotulo: React.ReactNode; m: MesPerformance }[]; total?: MesPerformance }) {
  const linha = (rotulo: React.ReactNode, m: MesPerformance, chave: string) => {
    const i = numerosDe(m)
    return { id: chave, celulas: [rotulo, <strong key="t">{reais(investido(m))}</strong>, reais(m.investidoMeta), reais(m.investidoGoogle), inteiro(leadsPagos(m)), m.cliquesPerfilInstagram === null ? '—' : inteiro(m.cliquesPerfilInstagram), inteiro(m.cliquesLinkBio), inteiro(m.leadsOrganicos), reais(i.cpl), reais(m.faturamento), inteiro(m.vendas),
      <span key="r" className={i.roas === null ? 'text-faint' : i.roas >= 3 ? 'font-semibold text-ok' : i.roas >= 1 ? 'font-semibold text-warn' : 'font-semibold text-bad'}>{vezes(i.roas)}</span>] }
  }
  return <Tabela rotulo={nome} cabecalho={[nome, 'Investido total', 'Meta', 'Google', 'Leads pagos', 'Cliques perfil IG', 'Cliques na bio', 'Leads orgânicos', 'CPL', 'Faturamento', 'Vendas', 'ROAS']} linhas={[...linhas.map((l) => linha(l.rotulo, l.m, l.chave)), ...(total ? [linha(<strong key="tt">Total</strong>, total, 'total')] : [])]} />
}

export async function PanoramaMensal({ clientes, mes, hoje, acoes }: { clientes: Cliente[]; mes: string; hoje: string; acoes?: React.ReactNode }) {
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
  return (
    <>
      <Numeros itens={kpis(total, null)} />
      {semLancar.length > 0 && (
        <Alerta>
          Faturamento não lançado de {semLancar.length} cliente(s) com anúncios: {semLancar.map((l, i) => <span key={l.c.id}>{i > 0 && ', '}<NomeCliente nome={l.c.nome} href={`/performance?cliente=${l.c.id}&${q}`} /></span>)}. Sem ele, o ROAS do mês fica incompleto.
        </Alerta>
      )}
      <Card title={`Panorama de ${rotuloMesLongo(mes)}`} action={acoes}>
        {ativos.length === 0 ? <Aviso>Nenhum cliente com anúncios, cliques ou faturamento neste mês.</Aviso> : (
          <TabelaMeses rotulo="Cliente" linhas={ativos.map(({ c, h }) => ({ chave: c.id, rotulo: <NomeCliente nome={c.nome} href={`/performance?cliente=${c.id}&${q}`} />, m: h.meses[0] }))} total={total} />
        )}
        {erros.length > 0 && (
          <details className="mt-2 text-xs text-faint">
            <summary className="cursor-pointer">{erros.length} aviso(s) ao buscar os dados</summary>
            <ul className="mt-1">{erros.map(({ c, e }) => <li key={`${c.id}${e}`}><NomeCliente nome={c.nome} />: {e}</li>)}</ul>
          </details>
        )}
      </Card>
    </>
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
      {h.erros.length > 0 && <Alerta>{h.erros.map((e) => <p key={e}>{e}</p>)}</Alerta>}
      <Modulo icone={TrendingUp} titulo={`Resultado de ${rotuloMesLongo(mes)}`} descricao={<><NomeCliente nome={cliente.nome} href={`/clientes/${cliente.id}`} /> · anúncios da Meta e do Google, orgânico e o faturamento lançado</>} acoes={acoes}>
        <div className="flex flex-col gap-3">
          <Numeros itens={kpis(atual, ant)} />
          <dl className="grid gap-x-6 sm:grid-cols-2">
            <Fonte icone={ClipboardList} cor="#1d6fe0" rotulo="Formulários instantâneos (Meta)" valor={inteiro(atual.formularios)} extra={atual.leadsSite ? `+ ${inteiro(atual.leadsSite)} leads do site` : undefined} />
            <Fonte icone={MessageCircle} cor="#16a34a" rotulo="Conversas WhatsApp/Direct (Meta)" valor={inteiro(atual.conversas)} />
            <Fonte icone={Target} cor="#e0620d" rotulo="Conversões (Google Ads)" valor={cliente.googleAdsId ? inteiro(atual.conversoesGoogle) : 'sem conta'} />
            <Fonte icone={Camera} cor="#e1306c" rotulo="Toques nos botões de contato do perfil (Instagram)" valor={atual.cliquesPerfilInstagram === null ? (cliente.metaPaginaId ? 'Meta não entregou' : 'sem Página') : inteiro(atual.cliquesPerfilInstagram)} />
            <Fonte icone={MousePointerClick} cor="#7c3aed" rotulo="Cliques no link da bio" valor={bio?.slug ? inteiro(atual.cliquesLinkBio) : 'sem página da bio'} />
            <Fonte icone={UserCheck} cor="#e0620d" rotulo="Leads orgânicos (quiz da bio)" valor={bio?.slug ? inteiro(atual.leadsOrganicos) : 'sem página da bio'} extra={bio?.slug && atual.cliquesLinkBio ? `${pct((atual.leadsOrganicos / atual.cliquesLinkBio) * 100)} dos cliques` : undefined} />
            <Fonte icone={Wallet} cor="#0866ff" rotulo="Investido na Meta" valor={reais(atual.investidoMeta)} />
            <Fonte icone={Wallet} cor="#e0620d" rotulo="Investido no Google Ads" valor={reais(atual.investidoGoogle)} />
            <Fonte icone={Wallet} cor="#1d6fe0" rotulo="Investido total" valor={reais(investido(atual))} />
            <Fonte icone={BadgeDollarSign} cor="#e08a00" rotulo="Custo por venda" valor={reais(numerosDe(atual).custoPorVenda)} />
          </dl>
        </div>
      </Modulo>
    </>
  )
}

/** Últimos 12 meses de um cliente: gráficos e a tabela mês a mês. */
export async function EvolucaoCliente({ cliente, mes, hoje, acoes }: { cliente: Cliente; mes: string; hoje: string; acoes?: React.ReactNode }) {
  const sb = await criarClienteServidor()
  const google = await situacaoGoogle()
  const meses = mesesAte(mes, 12)
  const h = await historicoDoCliente(sb, cliente, meses, hoje, google.conectado)
  const comDados = h.meses.filter((m) => investido(m) || leadsPagos(m) || m.faturamento !== null || m.cliquesLinkBio)
  return (
    <Modulo icone={CalendarRange} titulo="Mês a mês" descricao={<><NomeCliente nome={cliente.nome} href={`/clientes/${cliente.id}`} /> · últimos 12 meses até {rotuloMesLongo(mes)}</>} acoes={acoes}>
      {h.erros.length > 0 && <Alerta>{h.erros.map((e) => <p key={e}>{e}</p>)}</Alerta>}
      {comDados.length === 0 ? (
        <p className="py-6 text-center text-sm text-faint">Ainda sem dados nos últimos 12 meses.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid gap-4 lg:grid-cols-2">
            <GraficoDiario titulo="Investido x faturamento" dias={meses} rotulo={rotuloMesCurto} formato={(n) => reais(n)} series={[{ nome: 'Investido total', valores: h.meses.map(investido) }, { nome: 'Faturamento', valores: h.meses.map((m) => m.faturamento ?? 0) }]} />
            <GraficoDiario titulo="Investido por plataforma" dias={meses} rotulo={rotuloMesCurto} formato={(n) => reais(n)} series={[{ nome: 'Meta', valores: h.meses.map((m) => m.investidoMeta) }, { nome: 'Google Ads', valores: h.meses.map((m) => m.investidoGoogle) }]} />
            <GraficoDiario titulo="Leads por mês" dias={meses} rotulo={rotuloMesCurto} tipo="barras" formato={(n) => inteiro(n)} series={[{ nome: 'Leads', valores: h.meses.map((m) => numerosDe(m).leads) }]} />
          </div>
          <TabelaMeses linhas={[...h.meses].reverse().map((m) => ({ chave: m.mes, rotulo: <span className="inline-block first-letter:uppercase">{rotuloMesLongo(m.mes)}</span>, m }))} />
        </div>
      )}
    </Modulo>
  )
}

/** O que a equipe lança: faturamento e vendas do mês. A página da bio, o quiz e o resto da captação ficam no Biolytics. */
export async function LancamentosCliente({ cliente, mes, hoje, acoes }: { cliente: Cliente; mes: string; hoje: string; acoes?: React.ReactNode }) {
  const sb = await criarClienteServidor()
  const google = await situacaoGoogle()
  const h = await historicoDoCliente(sb, cliente, [mes], hoje, google.conectado)
  const atual = h.meses[0]
  return (
    <Modulo icone={BadgeDollarSign} titulo="Lançar o mês" descricao={`Faturamento (obrigatório) e vendas (opcional) de ${rotuloMesLongo(mes)} · só a equipe vê`} acoes={acoes}>
      <LancarMes key={mes} clienteId={cliente.id} mes={mes} faturamento={atual.faturamento} vendas={atual.vendas} notas={atual.notas} />
    </Modulo>
  )
}
