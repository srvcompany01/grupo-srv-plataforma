import { BadgeDollarSign, Calculator, Lightbulb, Target, TrendingUp, Users, Wallet } from 'lucide-react'
import { NomeCliente } from '@/componentes/NomeCliente'
import { rotuloMesCurto, rotuloMesLongo } from '@/dominio/performance'
import { analisarProjecao, baseDaProjecao, ELASTICIDADE_INVESTIMENTO, lerAjustes, projetar } from '@/dominio/projecao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/field'
import { Aviso, Bloco as Modulo, BlocoAnalise, Numeros } from '../_marketing/blocos'
import { Tabela } from '../_marketing/interativos'
import type { Cliente } from '@/servicos/clientes-plataforma'
import { situacaoGoogle } from '@/servicos/google-agencia'
import { historicoDoCliente } from '@/servicos/performance'
import { mesesDaBase, paraBase } from '@/servicos/projecao'

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const reais2 = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const n = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

/** Projeção de 3 meses do cliente: o que acontece se manter o ritmo e se melhorar cada alavanca, com recomendações. */
export async function ProjecaoCliente({ cliente, hoje, ajustesBrutos }: { cliente: Cliente; hoje: string; ajustesBrutos: { inv?: string; org?: string; conv?: string } }) {
  const sb = await criarClienteServidor()
  const google = await situacaoGoogle()
  const meses = mesesDaBase(hoje)
  const h = await historicoDoCliente(sb, cliente, meses, hoje, google.conectado)
  const base = baseDaProjecao(h.meses.map(paraBase))
  const ajustes = lerAjustes(ajustesBrutos)
  if (!base) {
    return (
      <Modulo icone={TrendingUp} titulo="Projeção de 3 meses" descricao={<><NomeCliente nome={cliente.nome} href={`/clientes/${cliente.id}`} /> · base: {meses.map(rotuloMesCurto).join(', ')}</>}>
        <Aviso>
          Para projetar, lance o <strong>faturamento</strong> e o <strong>número de vendas</strong> de pelo menos um dos últimos meses fechados ({meses.map(rotuloMesLongo).join(', ')}) em Performance → Lançamentos. A taxa de conversão e o custo por cliente saem das vendas.
        </Aviso>
      </Modulo>
    )
  }
  const cenarios = projetar(base, ajustes)
  const manter = cenarios[0]
  const [a, m0] = hoje.slice(0, 7).split('-').map(Number)
  const futuros = [0, 1, 2].map((i) => new Date(Date.UTC(a, m0 - 1 + i, 1)).toISOString().slice(0, 7))
  const analise = analisarProjecao(base, cenarios)
  const usados = h.meses.filter((m) => m.faturamento !== null && m.vendas !== null)

  return (
    <>
      <Modulo icone={Calculator} titulo="De onde a projeção parte" descricao={<><NomeCliente nome={cliente.nome} href={`/clientes/${cliente.id}`} /> · média mensal de {usados.map((m) => rotuloMesCurto(m.mes)).join(', ')} (meses fechados com faturamento e vendas lançados)</>}>
        <Numeros itens={[
          { rotulo: 'Investimento por mês', valor: reais(base.investimento), extra: `Meta ${reais(base.investidoMeta)} · Google ${reais(base.investidoGoogle)}`, icone: Wallet, cor: '#7c3aed' },
          { rotulo: 'Leads por mês', valor: n(base.leadsPagos + base.leadsOrganicos), extra: `${n(base.leadsPagos)} pagos · ${n(base.leadsOrganicos)} orgânicos${base.cpl !== null ? ` · CPL ${reais2(base.cpl)}` : ''}`, icone: Users, cor: '#e0620d' },
          { rotulo: 'Conversão', valor: base.conversao !== null ? `${n(base.conversao)}%` : '—', extra: `${n(base.vendas)} vendas por mês`, icone: Target, cor: '#16a34a' },
          { rotulo: 'Custo por cliente (CPA)', valor: base.cpa !== null ? reais(base.cpa) : '—', extra: base.ticket !== null ? `ticket médio ${reais(base.ticket)}` : undefined, icone: BadgeDollarSign, cor: '#1d6fe0' },
          { rotulo: 'Faturamento e retorno', valor: reais(base.faturamento), extra: base.roas !== null ? `ROAS ${n(base.roas)}x` : undefined, icone: TrendingUp, cor: '#e08a00' },
        ]} />
      </Modulo>

      <Modulo icone={TrendingUp} titulo="Os próximos 3 meses" descricao={`${futuros.map(rotuloMesCurto).join(', ')} · quanto cada caminho rende em 3 meses`}>
        <form method="get" className="mb-3 flex flex-wrap items-end gap-2">
          <input type="hidden" name="aba" value="projecao" />
          <input type="hidden" name="cliente" value={cliente.id} />
          {([['inv', 'Investir a mais (%)', ajustes.investimento], ['org', 'Leads orgânicos a mais (%)', ajustes.organico], ['conv', 'Conversão melhor (%)', ajustes.conversao]] as const).map(([k, nome, v]) => (
            <label key={k} className="flex flex-col gap-1 text-xs font-medium text-muted">{nome}<Input name={k} inputMode="numeric" defaultValue={v} className="!w-32" /></label>
          ))}
          <Button type="submit">Recalcular</Button>
        </form>
        <Tabela rotulo="Cenários" cabecalho={['Cenário', 'Investimento', 'Leads', 'Vendas', 'Faturamento', 'ROAS', 'CPA', 'Diferença']} linhas={cenarios.map((c) => {
          const dif = c.total.faturamento - manter.total.faturamento
          return { id: c.id, celulas: [c.id === 'combinado' ? <strong key="n">{c.nome}</strong> : c.nome, reais(c.total.investimento), n(c.total.leads), n(c.total.vendas), reais(c.total.faturamento), c.total.roas !== null ? `${n(c.total.roas)}x` : '—', c.total.cpa !== null ? reais(c.total.cpa) : '—',
            <span key="d" className={dif > 0 ? 'text-ok' : 'text-faint'}>{c.id === 'manter' ? '—' : `${dif >= 0 ? '+' : ''}${reais(dif)}`}</span>] }
        })} />
        <p className="mt-3 text-xs text-faint">
          Totais dos 3 meses. As melhorias entram aos poucos (um terço no primeiro mês, dois terços no segundo e tudo no terceiro). Mais verba rende menos que proporcional: dobrar o investimento não dobra os leads (rendimento decrescente de {ELASTICIDADE_INVESTIMENTO}). Mantém o ticket médio. É uma estimativa para decidir, não uma garantia.
        </p>
      </Modulo>

      <Modulo icone={BadgeDollarSign} titulo="Mês a mês" descricao="Manter o ritmo e fazer tudo junto, lado a lado">
        <Tabela rotulo="Projeção mês a mês" cabecalho={['Mês', 'Manter · vendas', 'Manter · faturamento', 'Tudo junto · vendas', 'Tudo junto · faturamento']} linhas={futuros.map((mes, i) => ({ id: mes, celulas: [rotuloMesLongo(mes), n(manter.meses[i].vendas), reais(manter.meses[i].faturamento), n(cenarios[4].meses[i].vendas), reais(cenarios[4].meses[i].faturamento)] }))} />
      </Modulo>

      <Modulo icone={Lightbulb} titulo="Insights e recomendações" descricao="O que a projeção mostra e o que fazer para chegar nela">
        <BlocoAnalise analise={analise} />
      </Modulo>
    </>
  )
}
