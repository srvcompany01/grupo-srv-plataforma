import { TrendingUp } from 'lucide-react'
import Link from 'next/link'
import { BlocoAnalise, Numeros } from '@/componentes/insights/BlocoAnalise'
import { Cartao, Secao, Tabela, Vazio } from '@/componentes/ui/blocos'
import { Grafico } from '@/componentes/ui/grafico'
import { rotuloMesCurto, rotuloMesLongo } from '@/dominio/performance'
import { analisarProjecao, baseDaProjecao, ELASTICIDADE_INVESTIMENTO, lerAjustes, projetar } from '@/dominio/projecao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { botaoSecundario, campo, rotulo } from '@/lib/ui'
import type { Cliente } from '@/servicos/clientes-plataforma'
import { situacaoGoogle } from '@/servicos/google-agencia'
import { historicoDoCliente, leadsPagos } from '@/servicos/performance'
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
      <Cartao>
        <Vazio
          icone={TrendingUp} titulo="Ainda não dá para projetar"
          texto={<>Lance o faturamento e o número de vendas de pelo menos um dos últimos meses fechados ({meses.map(rotuloMesLongo).join(', ')}). A taxa de conversão e o custo por cliente saem das vendas.</>}
          acao={<Link href={`/performance?aba=lancamentos&cliente=${cliente.id}&mes=${meses[meses.length - 1]}`} className={botaoSecundario}>Lançar o mês</Link>}
        />
      </Cartao>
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
      <Cartao titulo="Projeção de contatos">
        <Grafico
          titulo="Contatos por mês com projeção" altura={240} tracejadoDe={h.meses.length} rotulos={[...h.meses.map((m) => m.mes), ...futuros].map(rotuloMesCurto)}
          series={[{ nome: 'Contatos por mês', valores: [...h.meses.map((m) => leadsPagos(m) + m.leadsOrganicos), ...manter.meses.map((m) => Math.round(m.leads))] }]}
        />
        <p className="mt-2 text-muted">A linha tracejada é a projeção se o ritmo atual continuar. É uma estimativa para decidir, não uma garantia.</p>
      </Cartao>

      <Secao titulo="De onde a projeção parte" descricao={`Média mensal de ${usados.map((m) => rotuloMesCurto(m.mes)).join(', ')} (meses fechados com faturamento e vendas lançados)`}>
        <Numeros itens={[
          { rotulo: 'Investimento por mês', valor: reais(base.investimento), extra: `Meta ${reais(base.investidoMeta)} · Google ${reais(base.investidoGoogle)}` },
          { rotulo: 'Leads por mês', valor: n(base.leadsPagos + base.leadsOrganicos), extra: `${n(base.leadsPagos)} pagos · ${n(base.leadsOrganicos)} orgânicos${base.cpl !== null ? ` · CPL ${reais2(base.cpl)}` : ''}` },
          { rotulo: 'Conversão', valor: base.conversao !== null ? `${n(base.conversao)}%` : '—', extra: `${n(base.vendas)} vendas por mês` },
          { rotulo: 'Custo por cliente (CPA)', valor: base.cpa !== null ? reais(base.cpa) : '—', extra: base.ticket !== null ? `ticket médio ${reais(base.ticket)}` : undefined },
          { rotulo: 'Faturamento e retorno', valor: reais(base.faturamento), extra: base.roas !== null ? `ROAS ${n(base.roas)}x` : undefined },
        ]} />
      </Secao>

      <Secao titulo="Os próximos 3 meses" descricao={`${futuros.map(rotuloMesCurto).join(', ')}: quanto cada caminho rende em 3 meses`}>
        <form method="get" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="aba" value="projecao" />
          <input type="hidden" name="cliente" value={cliente.id} />
          <label className="space-y-1"><span className={rotulo}>Investir a mais (%)</span><input name="inv" inputMode="numeric" defaultValue={ajustes.investimento} className={`${campo} w-28`} /></label>
          <label className="space-y-1"><span className={rotulo}>Leads orgânicos a mais (%)</span><input name="org" inputMode="numeric" defaultValue={ajustes.organico} className={`${campo} w-28`} /></label>
          <label className="space-y-1"><span className={rotulo}>Conversão melhor (%)</span><input name="conv" inputMode="numeric" defaultValue={ajustes.conversao} className={`${campo} w-28`} /></label>
          <button type="submit" className={botaoSecundario}>Recalcular</button>
        </form>
        <Tabela
          rotulo="Cenários para os próximos 3 meses" colunas={['Cenário', ...['Investimento', 'Contatos', 'Vendas', 'Faturamento', 'ROAS', 'CPA', 'Diferença'].map((nome) => ({ nome, direita: true as const }))]}
          linhas={cenarios.map((c) => {
            const dif = c.total.faturamento - manter.total.faturamento
            return {
              id: c.id, forte: c.id === 'combinado',
              celulas: [c.nome, reais(c.total.investimento), n(c.total.leads), n(c.total.vendas), reais(c.total.faturamento), c.total.roas !== null ? `${n(c.total.roas)}x` : '—', c.total.cpa !== null ? reais(c.total.cpa) : '—', <span key="d" className={dif > 0 ? 'text-ok' : 'text-faint'}>{c.id === 'manter' ? '—' : `${dif >= 0 ? '+' : ''}${reais(dif)}`}</span>],
            }
          })}
        />
        <p className="text-xs text-faint">
          Totais dos 3 meses. As melhorias entram aos poucos (um terço no primeiro mês, dois terços no segundo e tudo no terceiro). Mais verba rende menos que proporcional: dobrar o investimento não dobra os leads (rendimento decrescente de {ELASTICIDADE_INVESTIMENTO}). Mantém o ticket médio. É uma estimativa para decidir, não uma garantia.
        </p>
      </Secao>

      <Secao titulo="Mês a mês" descricao="Manter o ritmo e fazer tudo junto, lado a lado">
        <Tabela
          rotulo="Projeção mês a mês" colunas={['Mês', ...['Manter: vendas', 'Manter: faturamento', 'Tudo junto: vendas', 'Tudo junto: faturamento'].map((nome) => ({ nome, direita: true as const }))]}
          linhas={futuros.map((mes, i) => ({ id: mes, celulas: [<span key="m" className="inline-block first-letter:uppercase">{rotuloMesLongo(mes)}</span>, n(manter.meses[i].vendas), reais(manter.meses[i].faturamento), n(cenarios[4].meses[i].vendas), reais(cenarios[4].meses[i].faturamento)] }))}
        />
      </Secao>

      <Secao titulo="Insights e recomendações" descricao="O que a projeção mostra e o que fazer para chegar nela">
        <BlocoAnalise analise={analise} />
      </Secao>
    </>
  )
}
