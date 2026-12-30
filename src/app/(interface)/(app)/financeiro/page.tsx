import '../_marketing/cores-plataforma.css'
import '../_marketing/estilo-novo.css'
import './financeiro.css'
import Link from 'next/link'
import { AlertTriangle, ArrowRight } from 'lucide-react'
import { Toolbar } from '@/components/blocks'
import { Card } from '@/components/ui/states'
import { ROTULO_TIPO, formatarReais, lerMes, mesVizinho } from '@/dominio/financeiro'
import { EXEMPLO_DE_ENVIO } from '@/dominio/financeiro-bot'
import {
  LIMITE_MEI_PADRAO, ROTULO_MOVIMENTO, acompanharMei, alertas, conciliar, diasDoMes, faturamentoPorMes, mesDe, noContexto, paraRevisar,
  podeGastarHoje, porCategoria, previstoNoMes, projetar, recorrentes, resumoBanco, saude, serieDoBanco, ultimosMeses, type Contexto,
} from '@/dominio/financeiro-analise'
import { dataDeHoje } from '@/dominio/filtros'
import { rotuloMesCurto, rotuloMesLongo } from '@/dominio/performance'
import { exigirAdmin } from '@/infra/supabase/sessao'
import { criarClienteServidor, type Supabase } from '@/infra/supabase/servidor'
import { listarClientes, type Cliente } from '@/servicos/clientes-plataforma'
import * as fin from '@/servicos/financeiro-banco'
import { situacaoGoogle } from '@/servicos/google-agencia'
import { historicoDoCliente, investido, leadsPagos } from '@/servicos/performance'
import { FinanceScreen } from '@/screens/gestao'
import { cn } from '@/lib/cn'
import { Abas, Grafico, Segmentos } from '../_marketing/interativos'
import { CAIXA, Grade, Pizza, QuadrosDeNumero } from '../_marketing/relatorio-pecas'
import { Atualizar, Baixas, EscolherMes, ExportarCsv, Formulario, Imprimir, InsightsDoBot, Movimentacoes, OcultarValores, Simulador, type Campo } from './pecas'

export const maxDuration = 60

const ABAS = [['visao', 'Visão geral'], ['movimentacoes', 'Movimentações'], ['cofrinhos', 'Cofrinhos e cartão'], ['lancamentos', 'A receber e pagar'], ['projecoes', 'Projeções'], ['relatorios', 'Relatórios'], ['metas', 'Orçamentos, metas e MEI'], ['calendario', 'Calendário'], ['integracoes', 'Integrações']] as const
type Aba = (typeof ABAS)[number][0]

const brl = (c: number | null | undefined) => (c === null || c === undefined ? '—' : formatarReais(c))
const emReais = (c: number) => Math.round(c) / 100
const emTexto = (c: number | null | undefined) => (c === null || c === undefined ? '' : (c / 100).toFixed(2).replace('.', ','))
const porcento = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`)
const dataBr = (d: string) => d.split('-').reverse().join('/')
const dataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Belem', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/** Financeiro: o que o bot do Mercado Pago envia (só consulta), o cadastro de contas e CRM, projeções e relatórios. */
export default async function Financeiro({ searchParams }: PageProps<'/financeiro'>) {
  await exigirAdmin()
  const sp = await searchParams
  const sb = await criarClienteServidor()
  const acesso = await fin.acessoFinanceiro(sb)

  if (acesso === 'negado') return <Card><p className="py-10 text-center text-muted">O Financeiro é visível só para o dono.</p></Card>
  if (acesso !== 'dono') {
    return (
      <div className="flex flex-col gap-3">
        <div className="rounded-xl bg-warn-bg px-4 py-3 text-sm">
          <strong>Falta um passo para liberar o Financeiro completo:</strong> rodar o SQL <code>20261230000099_financeiro_completo.sql</code> no Supabase, com o seu e-mail na linha indicada. Os lançamentos abaixo continuam funcionando.
        </div>
        <FinanceScreen />
      </div>
    )
  }

  const hoje = dataDeHoje(new Date())
  const agora = Date.now()
  const atual = mesDe(hoje)
  const mes = lerMes(typeof sp.mes === 'string' ? sp.mes : undefined, hoje)
  const aba: Aba = ABAS.some(([id]) => id === sp.aba) ? (sp.aba as Aba) : 'visao'
  const ver: Contexto = sp.ver === 'empresarial' || sp.ver === 'pessoal' ? sp.ver : 'todos'
  const desde = `${[mesVizinho(atual, -12), mesVizinho(mes, -6)].sort()[0]}-01`

  const [todos, retrato, insights, envio, lancamentos, previsoes, orcamentos, metas, marketing, ajustes] = await Promise.all([
    fin.listarMovimentos(sb, desde), fin.ultimoRetrato(sb), fin.listarInsightsDoBot(sb), fin.ultimoEnvio(sb), fin.listarLancamentosComVinculo(sb, desde),
    fin.listarPrevisoes(sb), fin.listarOrcamentos(sb), fin.listarMetas(sb), fin.listarMarketing(sb), fin.lerAjustes(sb),
  ])

  const movimentos = noContexto(todos, ver)
  const doMes = movimentos.filter((m) => mesDe(m.data) === mes)
  const mesAntes = mesVizinho(mes, -1)
  // Mês em andamento compara com o mesmo pedaço do mês anterior.
  const corte = mes === atual ? hoje.slice(8) : '31'
  const doMesAntes = movimentos.filter((m) => mesDe(m.data) === mesAntes && m.data.slice(8) <= corte)
  const r = resumoBanco(doMes), ra = resumoBanco(doMesAntes)
  const dozeMeses = ultimosMeses(atual, 12)
  const faturamento = faturamentoPorMes(todos, lancamentos, dozeMeses)
  const empresa = noContexto(todos, 'empresarial')
  const mei = acompanharMei(dozeMeses, faturamentoPorMes(empresa, lancamentos, dozeMeses), ajustes.meiLimite ?? LIMITE_MEI_PADRAO, hoje)
  const avisos = alertas({ hoje, agora, lancamentos, movimentos: todos, orcamentos, retrato, ajustes, mei, ultimoEnvio: envio })
  const revisar = Object.fromEntries(paraRevisar(movimentos).map((x) => [x.movimento.id, x.motivos]))

  const link = (a: Aba, v: Contexto = ver, m: string = mes) => `/financeiro?aba=${a}${v !== 'todos' ? `&ver=${v}` : ''}${m !== atual ? `&mes=${m}` : ''}`
  const opcoesDeMes = ultimosMeses(atual, 12).reverse().map((id) => ({ id, nome: rotuloMesLongo(id) }))
  const semEnvio = !envio
  const ligado = !!envio && agora - Date.parse(envio) < 24 * 3_600_000

  return (
    <div data-estilo="novo" data-plataforma="mercadopago" data-financeiro className="flex flex-col gap-3">
      <div data-barra><Toolbar>
        <Segmentos rotulo="Ver" atual={ver} itens={([['todos', 'Consolidado'], ['empresarial', 'Empresarial'], ['pessoal', 'Pessoal']] as const).map(([id, name]) => ({ id, name, href: link(aba, id) }))} />
        <EscolherMes mes={mes} opcoes={opcoesDeMes} base={`/financeiro?aba=${aba}${ver !== 'todos' ? `&ver=${ver}` : ''}`} />
        <span className={cn('rounded-full px-3 py-1 text-xs font-semibold', semEnvio ? 'bg-subtle text-muted' : ligado ? 'bg-ok-bg text-ok' : 'bg-bad-bg text-bad')}>
          {semEnvio ? 'Aguardando o primeiro envio do bot' : `Mercado Pago: atualizado em ${dataHora(envio)}`}
        </span>
        <span className="ml-auto flex items-center gap-2"><OcultarValores /><Atualizar /></span>
      </Toolbar></div>
      <Abas rotulo="Seções do financeiro" atual={aba} itens={ABAS.map(([id, name]) => ({ id, name, href: link(id), count: id === 'movimentacoes' ? Object.keys(revisar).length || undefined : undefined }))} />

      {aba === 'visao' && <Visao />}
      {aba === 'movimentacoes' && <Movimentacoes movimentos={doMes} revisar={revisar} />}
      {aba === 'cofrinhos' && <Cofrinhos />}
      {aba === 'lancamentos' && <Lancamentos sb={sb} />}
      {aba === 'projecoes' && <Projecoes sb={sb} />}
      {aba === 'relatorios' && <Relatorios />}
      {aba === 'metas' && <Metas />}
      {aba === 'calendario' && <Calendario />}
      {aba === 'integracoes' && <Integracoes />}
    </div>
  )

  // ------------------------------------------------------------ visão geral
  function Visao() {
    const tem = (n: number) => (doMes.length ? n : null)
    const antes = (n: number) => (doMesAntes.length ? n : null)
    const fatura = retrato?.cartao?.faturaAtualCentavos ?? 0
    const patrimonio = retrato?.disponivel == null ? null : retrato.disponivel + (retrato.reservado ?? 0) - fatura
    const foto = retrato ? `posição de ${dataHora(retrato.momento)}` : 'o bot ainda não enviou o saldo'
    const hojeR = resumoBanco(movimentos.filter((m) => m.data === hoje))
    const vencemHoje = lancamentos.filter((l) => !l.pago && l.tipo === 'saida' && l.data === hoje)
    const dias = diasDoMes(mes, mes === atual ? hoje : undefined)
    const serie = serieDoBanco(movimentos, dias, 'dia')
    const seis = ultimosMeses(mes, 6)
    const porMes = serieDoBanco(movimentos, seis, 'mes')
    const historico = movimentos.filter((m) => mesDe(m.data) < mes && mesDe(m.data) >= mesVizinho(mes, -6))
    const s = saude(doMes, historico, retrato)
    const fatias = (t: 'receita' | 'despesa') => porCategoria(doMes, t).map((c) => ({ nome: c.categoria, valor: Math.round(c.centavos / 100) }))
    return (
      <>
        <div className="fin-valores fin-seis">
          <QuadrosDeNumero itens={[
            { rotulo: 'Saldo disponível', agora: retrato?.disponivel ?? null, antes: null, formato: brl, sentido: 'maior', destaque: true, nota: foto },
            { rotulo: 'Total em reservas', agora: retrato?.reservado ?? null, antes: null, formato: brl, sentido: 'maior', nota: foto },
            { rotulo: 'Receitas', agora: tem(r.receitas), antes: antes(ra.receitas), formato: brl, sentido: 'maior' },
            { rotulo: 'Despesas', agora: tem(r.despesas), antes: antes(ra.despesas), formato: brl, sentido: 'menor' },
            { rotulo: 'Resultado', agora: tem(r.resultado), antes: antes(ra.resultado), formato: brl, sentido: 'maior' },
            { rotulo: 'Patrimônio líquido', agora: patrimonio, antes: null, formato: brl, sentido: 'maior', nota: 'disponível + reservas − fatura' },
          ]} />
        </div>

        {avisos.length > 0 && (
          <div className={cn('flex flex-col gap-2 p-5', CAIXA)}>
            <h3 className="text-base font-semibold">Alertas</h3>
            <ul className="grid gap-2 md:grid-cols-2">
              {avisos.map((a) => <li key={a.titulo + a.texto} className={cn('flex items-start gap-2 rounded-2xl px-4 py-3', a.tom === 'ruim' ? 'bg-bad-bg' : 'bg-warn-bg')}><AlertTriangle size={16} aria-hidden className="mt-0.5 shrink-0" /><span><strong className="block">{a.titulo}</strong><span className="dinheiro text-sm">{a.texto}</span></span></li>)}
            </ul>
          </div>
        )}

        <div className={cn('flex flex-col gap-3 p-5', CAIXA)}>
          <h3 className="text-base font-semibold">Hoje</h3>
          <Ladrilhos itens={[['Entrou', brl(hojeR.receitas)], ['Saiu', brl(hojeR.despesas)], ['Guardado', brl(hojeR.guardado)], ['Retirado dos Cofrinhos', brl(hojeR.resgatado)], ['Economia líquida', brl(hojeR.economia)], ['Movimentações', String(hojeR.transacoes)], ['Contas que vencem hoje', String(vencemHoje.length)]]} />
        </div>

        {ver === 'empresarial' && <Empresa />}
        {ver === 'pessoal' && <Pessoa />}

        <Grade>
          <Cartao titulo={`Dia a dia de ${rotuloMesLongo(mes)}`}><Grafico titulo="Entradas, saídas e saldo acumulado" rotulos={dias.map((d) => d.slice(8))} unidade="reais" series={[{ name: 'Entradas', values: serie.entradas.map(emReais) }, { name: 'Saídas', values: serie.saidas.map(emReais) }, { name: 'Acumulado', values: serie.acumulado.map(emReais) }]} /></Cartao>
          <Cartao titulo="Últimos 6 meses"><Grafico titulo="Entradas e saídas por mês" tipo="bar" unidade="reais" rotulos={seis.map(rotuloMesCurto)} series={[{ name: 'Entradas', values: porMes.entradas.map(emReais) }, { name: 'Saídas', values: porMes.saidas.map(emReais) }]} /></Cartao>
          <Pizza titulo="Para onde foi o dinheiro (R$)" fatias={fatias('despesa')} />
          <Pizza titulo="De onde veio (R$)" fatias={fatias('receita')} />
        </Grade>

        <div className={cn('flex flex-col gap-3 p-5', CAIXA)}>
          <h3 className="text-base font-semibold">Saúde financeira</h3>
          <div className="grid gap-3 md:grid-cols-3">
            {[['Taxa de economia', porcento(s.taxaEconomia), 'Resultado do mês dividido pelas receitas.'], ['Renda comprometida', porcento(s.comprometimento), 'Gastos que se repetem, sobre a renda média dos últimos 6 meses.'], ['Reserva cobre', s.coberturaMeses === null ? '—' : `${s.coberturaMeses.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} meses`, 'Total reservado dividido pelo gasto médio mensal.']].map(([n, v, como]) => (
              <div key={n} className="rounded-2xl bg-subtle p-4 text-center"><span className="block text-xs text-muted">{n}</span><strong className="block text-2xl font-bold tabular-nums">{v}</strong><span className="block text-xs text-faint">{como}</span></div>
            ))}
          </div>
        </div>

        <Grade>
          <Cartao titulo="Últimas movimentações" acao={<Link href={link('movimentacoes')} className="flex items-center gap-1 text-xs font-semibold text-tint-ink">Ver todas <ArrowRight size={12} aria-hidden /></Link>}>
            {doMes.length ? <ul className="divide-y divide-line">{doMes.slice(0, 7).map((m) => <li key={m.id} className="flex items-center gap-3 py-2"><span className="w-11 shrink-0 text-xs text-faint">{dataBr(m.data).slice(0, 5)}</span><span className="min-w-0 flex-1 truncate">{m.estabelecimento || m.descricao || ROTULO_MOVIMENTO[m.tipo]}<span className="block text-xs text-muted">{ROTULO_MOVIMENTO[m.tipo]}</span></span><strong className={cn('dinheiro tabular-nums', m.tipo === 'receita' && 'text-ok')}>{brl(m.centavos)}</strong></li>)}</ul>
              : <p className="py-6 text-center text-muted">{semEnvio ? <>Quando o bot enviar os dados, eles aparecem aqui. <Link className="underline" href={link('integracoes')}>Como conectar</Link></> : 'Nada neste mês.'}</p>}
          </Cartao>
          <Cartao titulo="Insights do bot"><InsightsDoBot itens={insights} /></Cartao>
        </Grade>
      </>
    )
  }

  function Empresa() {
    const fixos = recorrentes(noContexto(todos, 'empresarial')).reduce((t, x) => t + x.centavos, 0)
    const variaveis = Math.max(0, r.despesas - fixos)
    const equilibrio = r.receitas > variaveis ? Math.round(fixos / (1 - variaveis / r.receitas)) : null
    const prolabore = doMes.filter((m) => /pr[oó].?labore/i.test(m.categoria)).reduce((t, m) => t + m.centavos, 0)
    const aReceber = lancamentos.filter((l) => !l.pago && l.tipo === 'entrada' && mesDe(l.data) <= mes).reduce((t, l) => t + l.centavos, 0)
    const aPagar = lancamentos.filter((l) => !l.pago && l.tipo === 'saida' && mesDe(l.data) <= mes).reduce((t, l) => t + l.centavos, 0)
    return (
      <Cartao titulo="Números da empresa">
        <Ladrilhos itens={[['Margem', porcento(r.receitas ? (r.resultado / r.receitas) * 100 : null)], ['Custos fixos (se repetem)', brl(fixos || null)], ['Custos variáveis', brl(doMes.length ? variaveis : null)], ['Ponto de equilíbrio', brl(fixos ? equilibrio : null)], ['Pró-labore', brl(prolabore || null)], ['A receber', brl(aReceber)], ['A pagar', brl(aPagar)]]} />
      </Cartao>
    )
  }

  function Pessoa() {
    const posso = podeGastarHoje(retrato?.disponivel ?? null, lancamentos, hoje)
    const diasCorridos = mes === atual ? Number(hoje.slice(8)) : diasDoMes(mes).length
    return (
      <Cartao titulo="Meu dia a dia">
        <Ladrilhos itens={[['Quanto posso gastar hoje', brl(posso?.valor)], ['Gasto médio por dia', brl(doMes.length ? Math.round(r.despesas / diasCorridos) : null)], ['Custo de vida no mês', brl(doMes.length ? r.despesas : null)], ['Renda no mês', brl(doMes.length ? r.receitas : null)]]} />
        {posso && <p className="mt-2 text-xs text-muted">Conta: saldo disponível <span className="dinheiro">{brl(posso.disponivel)}</span> menos <span className="dinheiro">{brl(posso.aPagar)}</span> a pagar até o fim do mês, dividido por {posso.restantes} dias.</p>}
      </Cartao>
    )
  }

  // ------------------------------------------------------------ cofrinhos e cartão
  function Cofrinhos() {
    const seis = ultimosMeses(mes, 6)
    const porMes = seis.map((k) => resumoBanco(movimentos.filter((m) => mesDe(m.data) === k)))
    const cartao = retrato?.cartao
    const rendimentos = retrato?.cofrinhos?.some((c) => c.rendimentoCentavos != null) ? retrato.cofrinhos.reduce((t, c) => t + (c.rendimentoCentavos ?? 0), 0) : null
    return (
      <>
        <div className={cn('fin-valores', 'flex flex-col gap-3')}>
          <QuadrosDeNumero itens={[
            { rotulo: 'Total reservado', agora: retrato?.reservado ?? null, antes: null, formato: brl, sentido: 'maior', destaque: true, nota: retrato ? dataHora(retrato.momento) : 'sem envio do bot' },
            { rotulo: 'Guardado no mês', agora: doMes.length ? r.guardado : null, antes: null, formato: brl, sentido: 'maior', nota: ' ' },
            { rotulo: 'Retirado no mês', agora: doMes.length ? r.resgatado : null, antes: null, formato: brl, sentido: 'menor', nota: ' ' },
            { rotulo: 'Economia líquida', agora: doMes.length ? r.economia : null, antes: null, formato: brl, sentido: 'maior', nota: r.receitas ? `${porcento((r.economia / r.receitas) * 100)} da receita` : ' ' },
            { rotulo: 'Rendimentos', agora: rendimentos, antes: null, formato: brl, sentido: 'maior', nota: rendimentos === null ? 'o bot não informou' : ' ' },
          ]} />
        </div>
        {retrato?.cofrinhos?.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {retrato.cofrinhos.map((c) => {
              const p = c.metaCentavos && c.saldoCentavos != null ? Math.min(100, (c.saldoCentavos / c.metaCentavos) * 100) : null
              return (
                <div key={c.nome} className={cn('flex flex-col gap-2 p-5', CAIXA)}>
                  <h3 className="font-semibold">{c.nome}</h3>
                  <strong className="dinheiro text-2xl tabular-nums">{brl(c.saldoCentavos)}</strong>
                  {p !== null && <><Barra pct={p} /><span className="text-xs text-muted"><span className="dinheiro">Meta de {brl(c.metaCentavos)}</span>, {Math.round(p)}% alcançado</span></>}
                </div>
              )
            })}
          </div>
        ) : <Cartao titulo="Cofrinhos"><p className="py-4 text-center text-muted">O bot ainda não enviou o saldo de cada Cofrinho. Só aparece o que ele informar.</p></Cartao>}
        <Grade>
          <Cartao titulo="Guardado e retirado"><Grafico titulo="Cofrinhos por mês" tipo="bar" unidade="reais" rotulos={seis.map(rotuloMesCurto)} series={[{ name: 'Guardado', values: porMes.map((x) => emReais(x.guardado)) }, { name: 'Retirado', values: porMes.map((x) => emReais(x.resgatado)) }]} /></Cartao>
          <Cartao titulo="Como dividir a receita do mês (sugestão)">
            <ul className="flex flex-col gap-2">
              {([['Impostos', 10], ['Reserva', 10], ['Pró-labore', 25], ['Operacional', 35], ['Expansão', 10], ['Lucro', 10]] as const).map(([n, p]) => <li key={n} className="flex items-center gap-2"><span className="w-28 shrink-0">{n}</span><span className="flex-1"><Barra pct={p} /></span><span className="w-10 text-right text-xs text-muted">{p}%</span><strong className="dinheiro w-28 text-right tabular-nums">{brl(doMes.length ? Math.round((r.receitas * p) / 100) : null)}</strong></li>)}
            </ul>
            <p className="mt-2 text-xs text-faint">Só orientação. Nenhum dinheiro é movido.</p>
          </Cartao>
        </Grade>
        <Cartao titulo="Cartão de crédito">
          {cartao ? (
            <>
              <Ladrilhos itens={[['Limite', brl(cartao.limiteCentavos)], ['Usado', brl(cartao.usadoCentavos)], ['Disponível', brl(cartao.limiteCentavos != null && cartao.usadoCentavos != null ? cartao.limiteCentavos - cartao.usadoCentavos : null)], ['Fatura atual', brl(cartao.faturaAtualCentavos)], ['Vence em', cartao.vencimento ? dataBr(cartao.vencimento) : '—']]} />
              {cartao.proximasFaturas.length > 0 && <div className="mt-3"><Grafico titulo="Próximas faturas" tipo="bar" unidade="reais" todos rotulos={cartao.proximasFaturas.map((f) => rotuloMesCurto(f.mes))} series={[{ name: 'Fatura', values: cartao.proximasFaturas.map((f) => emReais(f.valorCentavos)) }]} /></div>}
            </>
          ) : <p className="py-4 text-center text-muted">O bot ainda não enviou dados do cartão.</p>}
        </Cartao>
      </>
    )
  }

  // ------------------------------------------------------------ a receber e pagar
  async function Lancamentos({ sb }: { sb: Supabase }) {
    const clientes = (await listarClientes(sb)).filter((c) => !c.interno && c.status !== 'encerrado')
    const { baixas } = conciliar(lancamentos, todos)
    const campos: Campo[] = [
      { nome: 'nome', rotulo: 'Nome da previsão' },
      { nome: 'clienteId', rotulo: 'Cliente', tipo: 'select', opcoes: [{ id: '', nome: 'Ainda não é cliente' }, ...clientes.map((c) => ({ id: c.id, nome: c.nome }))] },
      { nome: 'valor', rotulo: 'Valor por mês (R$)' },
      { nome: 'probabilidade', rotulo: 'Chance de fechar (%)' },
      { nome: 'data', rotulo: 'Primeiro recebimento', tipo: 'date' },
      { nome: 'meses', rotulo: 'Por quantos meses' },
      { nome: 'situacao', rotulo: 'Situação', tipo: 'select', opcoes: [{ id: 'aberta', nome: 'Em negociação' }, { id: 'ganha', nome: 'Fechada' }, { id: 'perdida', nome: 'Perdida' }] },
    ]
    const abertas = previsoes.filter((p) => p.situacao === 'aberta')
    return (
      <>
        <Baixas itens={baixas.map((b) => ({ lancamentoId: b.lancamento.id, movimentoId: b.movimento.id, titulo: b.lancamento.descricao || b.lancamento.categoria, texto: `${ROTULO_TIPO[b.lancamento.tipo]} de ${brl(b.lancamento.centavos)} prevista para ${dataBr(b.lancamento.data)}; o banco mostra em ${dataBr(b.movimento.data)}` }))} />
        <div className={cn('flex flex-col gap-3 p-5', CAIXA)}>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-auto text-base font-semibold">CRM: vendas que ainda podem entrar</h3>
            <span className="dinheiro text-xs text-muted">{abertas.length} em negociação, {brl(abertas.reduce((t, p) => t + (p.centavos * p.probabilidade) / 100, 0))} por mês pela chance de fechar</span>
            <Formulario botao="Nova previsão" icone="novo" titulo="Nova previsão" acao="previsao" campos={campos} inicial={{ nome: '', clienteId: '', valor: '', probabilidade: '50', data: hoje, meses: '1', situacao: 'aberta' }} />
          </div>
          {previsoes.length ? (
            <ul className="divide-y divide-line">
              {previsoes.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="min-w-0 flex-1"><strong className="block truncate">{p.nome}</strong><span className="text-xs text-muted">{p.clienteNome ?? 'Novo contato'}, a partir de {dataBr(p.data)}, {p.meses} {p.meses > 1 ? 'meses' : 'mês'}</span></span>
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', p.situacao === 'ganha' ? 'bg-ok-bg text-ok' : p.situacao === 'perdida' ? 'bg-subtle text-muted' : 'bg-tint text-tint-ink')}>{p.situacao === 'ganha' ? 'Fechada' : p.situacao === 'perdida' ? 'Perdida' : `${p.probabilidade}% de chance`}</span>
                  <strong className="dinheiro w-28 text-right tabular-nums">{brl(p.centavos)}</strong>
                  <Formulario botao={`Editar ${p.nome}`} icone="editar" titulo="Editar previsão" acao="previsao" id={p.id} excluir="previsao" campos={campos} inicial={{ nome: p.nome, clienteId: p.clienteId ?? '', valor: emTexto(p.centavos), probabilidade: String(p.probabilidade), data: p.data, meses: String(p.meses), situacao: p.situacao }} />
                </li>
              ))}
            </ul>
          ) : <p className="py-4 text-center text-muted">Cadastre aqui propostas e contratos para entrarem nas projeções.</p>}
        </div>
        <FinanceScreen />
      </>
    )
  }

  // ------------------------------------------------------------ projeções
  async function Projecoes({ sb }: { sb: Supabase }) {
    const seis = ultimosMeses(atual, 7) // 6 meses fechados + o atual
    const fechados = seis.slice(0, 6)
    const interno: Cliente | undefined = (await listarClientes(sb)).find((c) => c.interno)
    const google = await situacaoGoogle().catch(() => ({ conectado: false }))
    const h = interno ? await historicoDoCliente(sb, interno, seis, hoje, google.conectado).catch(() => null) : null
    const linhas = seis.map((k, i) => {
      const p = h?.meses[i]
      const manual = marketing.find((m) => m.mes === k)
      const daPlataforma = p ? Math.round(investido(p) * 100) || null : null
      const inv = manual?.investido ?? daPlataforma
      const leads = manual?.leads ?? (p ? leadsPagos(p) || null : null)
      const vendas = manual?.vendas ?? p?.vendas ?? null
      const doFin = faturamento[dozeMeses.indexOf(k)] ?? null
      const fat = doFin ?? (p?.faturamento != null ? Math.round(p.faturamento * 100) : null)
      return { mes: k, investido: inv, leads, vendas, faturamento: fat, manual }
    })
    const serie = linhas.slice(0, 6).map((l) => l.faturamento)
    const p = projetar(serie, atual, lancamentos, previsoes, 0.1, 6, linhas[6].faturamento ?? 0)
    const com = linhas.slice(0, 6).filter((l) => l.investido && l.leads).slice(-3)
    const soma = (f: (l: (typeof linhas)[number]) => number) => com.reduce((t, l) => t + f(l), 0)
    const comVendas = com.filter((l) => l.vendas && l.faturamento)
    const vendas = comVendas.reduce((t, l) => t + l.vendas!, 0)
    const propostas = previsoes.filter((x) => x.situacao !== 'perdida').map((x) => x.centavos)
    const recebidos = empresa.filter((m) => m.tipo === 'receita' && m.situacao === 'confirmada' && mesDe(m.data) >= fechados[3]).map((m) => m.centavos).sort((a, b) => a - b)
    const ticket = propostas.length ? Math.round(propostas.reduce((t, v) => t + v, 0) / propostas.length) : (recebidos[Math.floor(recebidos.length / 2)] ?? 0)
    const base = {
      investimento: com.at(-1)?.investido ?? 0,
      cpl: com.length ? Math.round(soma((l) => l.investido!) / soma((l) => l.leads!)) : 0,
      conversao: vendas ? Math.round((vendas / comVendas.reduce((t, l) => t + l.leads!, 0)) * 1000) / 10 : 0,
      ticket,
      faturamento: p.base ?? 0,
    }
    const origem = [com.length ? 'o investimento e os leads dos anúncios do Grupo SRV' : '', vendas ? 'as vendas lançadas' : '', ticket ? (propostas.length ? 'o valor médio das propostas do CRM' : 'o valor típico dos recebimentos') : '', p.base ? 'o faturamento do último mês fechado' : ''].filter(Boolean)
    const rotulos = [...fechados.map(rotuloMesCurto), ...p.meses.map((m) => rotuloMesCurto(m.mes))]
    const linha = (f: (m: (typeof p.meses)[number]) => number) => [...serie.map((v) => emReais(v ?? 0)), ...p.meses.map((m) => emReais(f(m)))]
    return (
      <>
        <div className="fin-valores">
          <QuadrosDeNumero itens={[
            { rotulo: 'Faturamento do último mês fechado', agora: p.base, antes: null, formato: brl, sentido: 'maior', destaque: true, nota: p.base === null ? 'ainda sem dado' : 'ponto de partida' },
            { rotulo: 'Ritmo de crescimento', agora: p.ritmo === null ? null : p.ritmo * 100, antes: null, formato: (n) => `${porcento(n)} ao mês`, sentido: 'maior', nota: 'média dos últimos meses' },
            { rotulo: 'Se mantiver, no próximo mês', agora: p.meses[1]?.manter || null, antes: null, formato: brl, sentido: 'maior', nota: rotuloMesLongo(p.meses[1].mes) },
            { rotulo: 'Se acelerar, no próximo mês', agora: p.meses[1]?.acelerar || null, antes: null, formato: brl, sentido: 'maior', nota: '+10 pontos ao mês' },
          ]} />
        </div>
        {p.poucoHistorico && <p className="rounded-xl bg-warn-bg px-4 py-3 text-sm">Há menos de 3 meses com faturamento. A projeção ainda tem margem de erro grande.</p>}
        <Cartao titulo="Próximos 6 meses">
          <Grafico titulo={`Realizado até ${rotuloMesCurto(fechados[5])}; depois, estimativa`} unidade="reais" rotulos={rotulos} series={[{ name: 'Conservador', values: linha((m) => m.conservador) }, { name: 'Mantendo', values: linha((m) => m.manter) }, { name: 'Acelerando', values: linha((m) => m.acelerar) }]} />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[34rem] text-sm">
              <thead><tr className="text-left text-muted"><th className="py-1 font-medium">Mês</th><th className="text-right font-medium">Já previsto</th><th className="text-right font-medium">Conservador</th><th className="text-right font-medium">Mantendo</th><th className="text-right font-medium">Acelerando</th></tr></thead>
              <tbody>{p.meses.map((m) => <tr key={m.mes} className="border-t border-line"><td className="py-1.5">{rotuloMesLongo(m.mes)}</td>{[m.previsto, m.conservador, m.manter, m.acelerar].map((v, i) => <td key={i} className="dinheiro text-right tabular-nums">{brl(v)}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-faint">“Já previsto” soma o que está a receber e as vendas do CRM pela chance de fechar.</p>
        </Cartao>
        <Cartao titulo="Tráfego e resultado, mês a mês">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[42rem] text-sm">
              <thead><tr className="text-left text-muted"><th className="py-1 font-medium">Mês</th>{['Investido', 'Leads', 'Custo por lead', 'Vendas', 'Faturamento', 'Por R$ 1 investido', ''].map((c) => <th key={c} className="text-right font-medium">{c}</th>)}</tr></thead>
              <tbody>
                {[...linhas].reverse().map((l) => (
                  <tr key={l.mes} className="border-t border-line">
                    <td className="py-1.5">{rotuloMesCurto(l.mes)}{l.mes === atual ? ' (em andamento)' : ''}</td>
                    <td className="dinheiro text-right tabular-nums">{brl(l.investido)}</td>
                    <td className="text-right tabular-nums">{l.leads ?? '—'}</td>
                    <td className="dinheiro text-right tabular-nums">{brl(l.investido && l.leads ? Math.round(l.investido / l.leads) : null)}</td>
                    <td className="text-right tabular-nums">{l.vendas ?? '—'}</td>
                    <td className="dinheiro text-right tabular-nums">{brl(l.faturamento)}</td>
                    <td className="dinheiro text-right tabular-nums">{brl(l.investido && l.faturamento !== null ? Math.round((l.faturamento / l.investido) * 100) : null)}</td>
                    <td className="text-right"><Formulario botao={`Corrigir ${rotuloMesCurto(l.mes)}`} icone="editar" titulo={`Tráfego de ${rotuloMesLongo(l.mes)}`} acao="trafego" campos={[{ nome: 'investido', rotulo: 'Investido (R$)', dica: 'Vazio usa o número da plataforma.' }, { nome: 'leads', rotulo: 'Leads' }, { nome: 'vendas', rotulo: 'Vendas' }]} inicial={{ mes: l.mes, investido: emTexto(l.manual?.investido), leads: l.manual?.leads?.toString() ?? '', vendas: l.manual?.vendas?.toString() ?? '' }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!!h?.erros.length && <p className="mt-2 text-xs text-muted">Não veio tudo dos anúncios: {h.erros.join(' · ')}</p>}
        </Cartao>
        <Simulador base={base} origem={origem} />
      </>
    )
  }

  // ------------------------------------------------------------ relatórios
  function Relatorios() {
    const meses = ultimosMeses(mes, 12)
    const linhas = meses.map((k) => { const lista = movimentos.filter((m) => mesDe(m.data) === k); return { mes: k, tem: lista.length > 0, ...resumoBanco(lista) } }).filter((l) => l.tem).reverse()
    const despesas = porCategoria(doMes, 'despesa')
    const pagadores = new Map<string, number>()
    for (const m of doMes.filter((x) => x.tipo === 'receita' && x.situacao === 'confirmada')) pagadores.set(m.estabelecimento || m.descricao || 'Sem nome', (pagadores.get(m.estabelecimento || m.descricao || 'Sem nome') ?? 0) + m.centavos)
    const top = [...pagadores].sort((a, b) => b[1] - a[1]).slice(0, 8)
    const aRevisar = doMes.filter((m) => revisar[m.id]).length
    const atrasadas = lancamentos.filter((l) => !l.pago && l.data < hoje && mesDe(l.data) <= mes).length
    const semBaixa = conciliar(lancamentos, todos).baixas.filter((b) => mesDe(b.lancamento.data) === mes).length
    const conferencias: [string, boolean][] = [
      [ligado ? 'Dados do bot atualizados' : 'O bot ainda não enviou dados', ligado],
      [aRevisar ? `Movimentações para revisar no mês: ${aRevisar}` : 'Nenhuma movimentação para revisar no mês', !aRevisar],
      [atrasadas ? `Contas atrasadas: ${atrasadas}` : 'Nenhuma conta atrasada', !atrasadas],
      [semBaixa ? `Baixas para confirmar: ${semBaixa}` : 'Baixas confirmadas', !semBaixa],
    ]
    return (
      <>
        <div className="flex flex-wrap justify-end gap-2">
          <ExportarCsv nome={`financeiro-${mes}`} linhas={[['Mês', 'Receitas', 'Despesas', 'Resultado', 'Guardado', 'Retirado'], ...linhas.map((l) => [rotuloMesCurto(l.mes), emTexto(l.receitas), emTexto(l.despesas), emTexto(l.resultado), emTexto(l.guardado), emTexto(l.resgatado)])]} />
          <Imprimir />
        </div>
        <Cartao titulo="Mês a mês">
          {linhas.length ? (
            <div className="overflow-x-auto"><table className="w-full min-w-[34rem] text-sm">
              <thead><tr className="text-left text-muted"><th className="py-1 font-medium">Mês</th>{['Receitas', 'Despesas', 'Resultado', 'Margem', 'Guardado'].map((c) => <th key={c} className="text-right font-medium">{c}</th>)}</tr></thead>
              <tbody>{linhas.map((l) => <tr key={l.mes} className="border-t border-line"><td className="py-1.5">{rotuloMesLongo(l.mes)}</td><td className="dinheiro text-right tabular-nums">{brl(l.receitas)}</td><td className="dinheiro text-right tabular-nums">{brl(l.despesas)}</td><td className={cn('dinheiro text-right font-semibold tabular-nums', l.resultado < 0 && 'text-bad')}>{brl(l.resultado)}</td><td className="text-right tabular-nums">{porcento(l.receitas ? (l.resultado / l.receitas) * 100 : null)}</td><td className="dinheiro text-right tabular-nums">{brl(l.economia)}</td></tr>)}</tbody>
            </table></div>
          ) : <p className="py-4 text-center text-muted">Os relatórios aparecem quando o bot enviar movimentações.</p>}
        </Cartao>
        <Grade>
          <Cartao titulo={`Despesas por categoria, ${rotuloMesLongo(mes)}`}>
            {despesas.length ? <ul className="flex flex-col gap-2">{despesas.map((d) => <li key={d.categoria}><div className="flex justify-between gap-2"><span>{d.categoria} <span className="text-xs text-faint">({d.n})</span></span><strong className="dinheiro tabular-nums">{brl(d.centavos)}</strong></div><Barra pct={(d.centavos / despesas[0].centavos) * 100} /></li>)}</ul> : <p className="py-4 text-center text-muted">Sem despesas no mês.</p>}
          </Cartao>
          <Cartao titulo="Quem mais pagou no mês">
            {top.length ? <ul className="flex flex-col gap-2">{top.map(([n, v]) => <li key={n}><div className="flex justify-between gap-2"><span className="truncate">{n}</span><span className="shrink-0"><span className="text-xs text-muted">{porcento((v / r.receitas) * 100)} </span><strong className="dinheiro tabular-nums">{brl(v)}</strong></span></div><Barra pct={(v / top[0][1]) * 100} /></li>)}</ul> : <p className="py-4 text-center text-muted">Sem receitas no mês.</p>}
          </Cartao>
        </Grade>
        <Cartao titulo={`Fechamento de ${rotuloMesLongo(mes)}`}>
          <ul className="flex flex-col gap-2">{conferencias.map(([texto, ok]) => <li key={texto} className="flex items-center gap-2"><span aria-hidden className={cn('grid size-5 place-items-center rounded-full text-xs font-bold', ok ? 'bg-ok-bg text-ok' : 'bg-warn-bg')}>{ok ? '✓' : '!'}</span>{texto}<span className="sr-only">{ok ? ': feito' : ': pendente'}</span></li>)}</ul>
        </Cartao>
      </>
    )
  }

  // ------------------------------------------------------------ orçamentos, metas e MEI
  function Metas() {
    const usoOpcoes = [{ id: 'empresarial', nome: 'Empresarial' }, { id: 'pessoal', nome: 'Pessoal' }]
    const camposOrc: Campo[] = [{ nome: 'categoria', rotulo: 'Categoria (como o bot envia)' }, { nome: 'escopo', rotulo: 'Uso', tipo: 'select', opcoes: usoOpcoes }, { nome: 'limite', rotulo: 'Limite por mês (R$)' }]
    const camposMeta: Campo[] = [{ nome: 'nome', rotulo: 'Meta' }, { nome: 'alvo', rotulo: 'Quanto quero juntar (R$)' }, { nome: 'guardado', rotulo: 'Quanto já tenho (R$)' }, { nome: 'prazo', rotulo: 'Até quando', tipo: 'date' }]
    const doMesTodo = todos.filter((m) => mesDe(m.data) === mes)
    return (
      <>
        <Grade>
          <Cartao titulo={`Orçamentos de ${rotuloMesLongo(mes)}`} acao={<Formulario botao="Novo orçamento" icone="novo" titulo="Orçamento por categoria" acao="orcamento" campos={camposOrc} inicial={{ categoria: '', escopo: 'empresarial', limite: '' }} />}>
            {orcamentos.length ? <ul className="flex flex-col gap-3">{orcamentos.map((o) => { const gasto = porCategoria(noContexto(doMesTodo, o.escopo), 'despesa').find((c) => c.categoria === o.categoria)?.centavos ?? 0; return (
              <li key={o.id}>
                <div className="flex items-center gap-2"><span className="min-w-0 flex-1 truncate">{o.categoria} <span className="text-xs text-faint">{o.escopo}</span></span><span className="dinheiro text-sm tabular-nums">{brl(gasto)} de {brl(o.limite)}</span><Formulario botao={`Editar ${o.categoria}`} icone="editar" titulo="Editar orçamento" acao="orcamento" id={o.id} excluir="orcamento" campos={camposOrc} inicial={{ categoria: o.categoria, escopo: o.escopo, limite: emTexto(o.limite) }} /></div>
                <Barra pct={(gasto / o.limite) * 100} tom={gasto > o.limite ? 'ruim' : gasto >= o.limite * 0.8 ? 'atencao' : undefined} />
              </li>) })}</ul> : <p className="py-4 text-center text-muted">Defina quanto quer gastar em cada categoria.</p>}
          </Cartao>
          <Cartao titulo="Metas" acao={<Formulario botao="Nova meta" icone="novo" titulo="Nova meta" acao="meta" campos={camposMeta} inicial={{ nome: '', alvo: '', guardado: '', prazo: '' }} />}>
            {metas.length ? <ul className="flex flex-col gap-3">{metas.map((m) => (
              <li key={m.id}>
                <div className="flex items-center gap-2"><span className="min-w-0 flex-1 truncate">{m.nome}{m.prazo ? <span className="text-xs text-faint"> até {dataBr(m.prazo)}</span> : null}</span><span className="dinheiro text-sm tabular-nums">{brl(m.guardado)} de {brl(m.alvo)}</span><Formulario botao={`Editar ${m.nome}`} icone="editar" titulo="Editar meta" acao="meta" id={m.id} excluir="meta" campos={camposMeta} inicial={{ nome: m.nome, alvo: emTexto(m.alvo), guardado: emTexto(m.guardado), prazo: m.prazo ?? '' }} /></div>
                <Barra pct={(m.guardado / m.alvo) * 100} />
              </li>))}</ul> : <p className="py-4 text-center text-muted">Crie uma meta e acompanhe o progresso.</p>}
          </Cartao>
        </Grade>
        <Cartao titulo={`Limite do MEI em ${hoje.slice(0, 4)}`} acao={<Formulario botao="Ajustar limites" titulo="Limites e avisos" acao="ajustes" campos={[{ nome: 'meiLimite', rotulo: 'Limite anual do MEI (R$)' }, { nome: 'reservaMinima', rotulo: 'Avisar se a reserva ficar abaixo de (R$)' }]} inicial={{ meiLimite: emTexto(mei.limite), reservaMinima: emTexto(ajustes.reservaMinima) }} />}>
          <Ladrilhos itens={[['Faturado no ano', brl(mei.acumulado)], ['Limite', brl(mei.limite)], ['Já usado', porcento(mei.pct)], ['Previsão para o ano', brl(mei.projecao)]]} />
          <div className="mt-3"><Barra pct={mei.pct} tom={mei.pct >= 100 ? 'ruim' : mei.pct >= 80 ? 'atencao' : undefined} /></div>
          <p className="mt-2 text-xs text-faint">Conta só receitas marcadas como empresariais e recebimentos lançados. Confirme o limite com seu contador.</p>
        </Cartao>
      </>
    )
  }

  // ------------------------------------------------------------ calendário
  function Calendario() {
    const dias = diasDoMes(mes)
    const fixos = recorrentes(todos)
    const itens = (d: string) => [
      ...lancamentos.filter((l) => l.data === d && !l.pago).map((l) => ({ nome: l.descricao || l.categoria, valor: l.centavos, tom: l.tipo === 'entrada' ? 'entra' : 'sai' })),
      ...fixos.filter((f) => d > hoje && f.dia === Number(d.slice(8)) && mesDe(f.ultimo) < mes).map((f) => ({ nome: `${f.nome} (costuma repetir)`, valor: f.centavos, tom: 'previsto' })),
      ...(retrato?.cartao?.vencimento === d ? [{ nome: 'Fatura do cartão', valor: retrato.cartao.faturaAtualCentavos ?? 0, tom: 'sai' }] : []),
    ]
    const vazio = new Date(`${dias[0]}T12:00:00Z`).getUTCDay()
    const p = previstoNoMes(mes, lancamentos, previsoes)
    return (
      <Cartao titulo={`Calendário de ${rotuloMesLongo(mes)}`}>
        <p className="mb-2 text-xs text-muted"><span className="dinheiro">A receber {brl(p.aReceber)}</span>, CRM <span className="dinheiro">{brl(p.crm)}</span></p>
        <div className="grid grid-cols-7 gap-1 max-md:grid-cols-1">
          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d) => <span key={d} className="px-1 text-center text-xs font-semibold text-muted max-md:hidden">{d}</span>)}
          {Array.from({ length: vazio }, (_, i) => <span key={`v${i}`} className="max-md:hidden" />)}
          {dias.map((d) => { const lista = itens(d); return (
            <div key={d} className={cn('min-h-20 min-w-0 rounded-xl border border-line p-1.5', d === hoje && 'border-2 border-[var(--action)]', !lista.length && 'max-md:hidden')}>
              <span className="text-xs font-semibold">{d.slice(8)}<span className="md:hidden">/{d.slice(5, 7)}</span></span>
              {lista.map((i, k) => <span key={k} title={`${i.nome} ${brl(i.valor)}`} className={cn('mt-1 block truncate rounded-md px-1.5 py-0.5 text-[0.7rem]', i.tom === 'entra' ? 'bg-ok-bg' : i.tom === 'sai' ? 'bg-bad-bg' : 'bg-subtle text-muted')}><span className="dinheiro font-semibold">{brl(i.valor)}</span> {i.nome}</span>)}
            </div>) })}
        </div>
      </Cartao>
    )
  }

  // ------------------------------------------------------------ integrações
  function Integracoes() {
    return (
      <>
        <div className="grid gap-3 md:grid-cols-3">
          {([['Mercado Pago (bot na VPS)', semEnvio ? 'Aguardando o primeiro envio' : ligado ? `Conectado, ${dataHora(envio)}` : `Parado desde ${dataHora(envio)}`], ['Meta Ads e Google Ads', 'Usados nas projeções, pela própria plataforma'], ['Banco Inter', 'Em breve'], ['Nubank', 'Em breve'], ['Ton', 'Em breve'], ['Open Finance', 'Em breve']] as const).map(([n, s]) => (
            <div key={n} className={cn('p-5', CAIXA)}><h3 className="font-semibold">{n}</h3><p className="text-sm text-muted">{s}</p></div>
          ))}
        </div>
        <Cartao titulo="Como o bot envia os dados">
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
            <li>Crie uma chave longa (32 caracteres ou mais) e salve na Vercel como <code>FINANCEIRO_BOT_CHAVE</code>.</li>
            <li>Coloque a mesma chave no bot, na VPS. Não mande a chave por conversa.</li>
            <li>O bot envia um <code>POST</code> para <code>https://app.gruposrv.com.br/api/financeiro/bot</code>, com o cabeçalho <code>Authorization: Bearer (chave)</code>.</li>
            <li>Reenviar o mesmo <code>id</code> atualiza a movimentação, sem duplicar. Valores sempre em centavos.</li>
          </ol>
          <p className="mt-3 text-xs text-muted">Tipos aceitos: receita, despesa, transferencia, guardado, resgate e fatura. Exemplo com valores inventados:</p>
          <pre className="mt-1 max-h-96 overflow-auto rounded-2xl bg-subtle p-4 text-xs">{JSON.stringify(EXEMPLO_DE_ENVIO, null, 2)}</pre>
        </Cartao>
      </>
    )
  }
}

function Cartao({ titulo, acao, children }: { titulo: string; acao?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={cn('flex min-w-0 flex-col p-5', CAIXA)}>
      <div className="mb-3 flex flex-wrap items-center gap-2"><h3 className="mr-auto text-base font-semibold">{titulo}</h3>{acao}</div>
      {children}
    </div>
  )
}

function Ladrilhos({ itens }: { itens: (readonly [string, string])[] | string[][] }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(8rem, 45%), 1fr))' }}>
      {itens.map(([n, v]) => <div key={n} className="min-w-0 rounded-2xl bg-subtle px-3 py-3 text-center"><span className="block text-xs text-muted">{n}</span><strong className="dinheiro block truncate text-lg font-bold tabular-nums">{v}</strong></div>)}
    </div>
  )
}

function Barra({ pct, tom }: { pct: number; tom?: 'ruim' | 'atencao' }) {
  return (
    <div role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-subtle">
      <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: tom === 'ruim' ? '#dc2626' : tom === 'atencao' ? '#d97706' : 'var(--s1)' }} />
    </div>
  )
}
