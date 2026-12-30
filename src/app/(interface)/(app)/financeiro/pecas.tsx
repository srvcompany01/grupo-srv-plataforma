'use client'

// Peças do Financeiro que precisam de interação. As movimentações do banco são só para consulta.
import { Download, Eye, EyeOff, Pencil, Plus, Printer, RefreshCw, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore, useTransition } from 'react'
import { darBaixaAcao, excluirItemAcao, salvarAjustesAcao, salvarMetaAcao, salvarOrcamentoAcao, salvarPrevisaoAcao, salvarTrafegoAcao } from '@/acoes/financeiro-planejamento'
import { Button, IconButton } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, Input, Select } from '@/components/ui/field'
import { useToast } from '@/components/ui/toast'
import { ROTULO_MOVIMENTO, simularTrafego, type Movimento } from '@/dominio/financeiro-analise'
import { cn } from '@/lib/cn'
import { download, toCsv } from '@/lib/files'
import { CAIXA } from '../_marketing/relatorio-pecas'

const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dataBr = (d: string) => d.split('-').reverse().join('/')
const reaisTexto = (c: number | null) => (c === null ? '' : (c / 100).toFixed(2).replace('.', ','))
type Resposta = { ok?: string; erro?: string } | null

function useAcao() {
  const [pendente, iniciar] = useTransition()
  const toast = useToast()
  const router = useRouter()
  const rodar = (acao: () => Promise<Resposta>, depois?: () => void) =>
    iniciar(async () => {
      const r = await acao()
      toast(r?.erro ?? r?.ok ?? 'Feito.')
      if (!r?.erro) { depois?.(); router.refresh() }
    })
  return { pendente, rodar }
}

// Preferências lembradas neste aparelho (sem armazenamento, valem só nesta visita).
const memoria = new Map<string, string>()
function useGuardado(chave: string): [string, (v: string) => void] {
  const valor = useSyncExternalStore(
    (avisar) => { window.addEventListener(chave, avisar); return () => window.removeEventListener(chave, avisar) },
    () => { try { return localStorage.getItem(chave) ?? memoria.get(chave) ?? '' } catch { return memoria.get(chave) ?? '' } },
    () => '',
  )
  return [valor, (v) => { memoria.set(chave, v); try { localStorage.setItem(chave, v) } catch { /* só nesta visita */ } window.dispatchEvent(new Event(chave)) }]
}

/** Esconde os valores na tela. */
export function OcultarValores() {
  const [salvo, guardar] = useGuardado('financeiro-oculto')
  const oculto = salvo === '1'
  useEffect(() => {
    document.querySelector('[data-financeiro]')?.toggleAttribute('data-ocultar', oculto)
  }, [oculto])
  return (
    <Button icon={oculto ? Eye : EyeOff} aria-pressed={oculto} onClick={() => guardar(oculto ? '0' : '1')}>
      {oculto ? 'Mostrar valores' : 'Ocultar valores'}
    </Button>
  )
}

export function Atualizar() {
  const router = useRouter()
  const [rodando, iniciar] = useTransition()
  return <IconButton icon={RefreshCw} label="Atualizar a tela" disabled={rodando} onClick={() => iniciar(() => router.refresh())} />
}

export function ExportarCsv({ nome, linhas, rotulo = 'Exportar (Excel/CSV)' }: { nome: string; linhas: (string | number)[][]; rotulo?: string }) {
  return <Button icon={Download} onClick={() => download(`${nome}.csv`, toCsv(linhas), 'text/csv;charset=utf-8')}>{rotulo}</Button>
}

export function Imprimir() {
  return <Button icon={Printer} onClick={() => window.print()}>Imprimir ou salvar em PDF</Button>
}

export function EscolherMes({ mes, opcoes, base }: { mes: string; opcoes: { id: string; nome: string }[]; base: string }) {
  const router = useRouter()
  return (
    <Select aria-label="Mês" value={mes} onChange={(e) => router.push(`${base}&mes=${e.target.value}`, { scroll: false })} className="!w-52">
      {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
    </Select>
  )
}

// ------------------------------------------------------------ movimentações

export function Movimentacoes({ movimentos, revisar }: { movimentos: Movimento[]; revisar: Record<string, string[]> }) {
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState('')
  const [categoria, setCategoria] = useState('')
  const [so, setSo] = useState(false)
  const [quantos, setQuantos] = useState(100)
  const [aberto, setAberto] = useState<Movimento | null>(null)
  const categorias = [...new Set(movimentos.map((m) => m.categoria).filter(Boolean))].sort()
  const q = busca.trim().toLowerCase()
  const lista = movimentos.filter((m) => (!tipo || m.tipo === tipo) && (!categoria || m.categoria === categoria) && (!so || revisar[m.id]) && (!q || `${m.descricao} ${m.estabelecimento} ${m.categoria}`.toLowerCase().includes(q)))
  const nRevisar = movimentos.filter((m) => revisar[m.id]).length
  const sinal = (m: Movimento) => (m.tipo === 'receita' || m.tipo === 'resgate' ? '+' : m.tipo === 'transferencia' ? '' : '−')
  const linhasCsv = [['Data', 'Hora', 'Descrição', 'Estabelecimento', 'Valor', 'Tipo', 'Categoria', 'Subcategoria', 'Uso', 'Instituição', 'Forma', 'Situação', 'Confiança'],
    ...lista.map((m) => [dataBr(m.data), m.hora, m.descricao, m.estabelecimento, reaisTexto(m.centavos), ROTULO_MOVIMENTO[m.tipo], m.categoria, m.subcategoria, m.escopo ?? '', m.instituicao, m.forma, m.situacao, m.confianca ?? ''])]
  return (
    <>
      <div className={cn('flex flex-wrap items-center gap-2 p-3', CAIXA)}>
        <Input aria-label="Buscar" placeholder="Buscar por descrição ou categoria" value={busca} onChange={(e) => setBusca(e.target.value)} className="!w-64 max-sm:!w-full" />
        <Select aria-label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className="!w-44"><option value="">Todos os tipos</option>{Object.entries(ROTULO_MOVIMENTO).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</Select>
        <Select aria-label="Categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} className="!w-48"><option value="">Todas as categorias</option>{categorias.map((c) => <option key={c} value={c}>{c}</option>)}</Select>
        <Button aria-pressed={so} variant={so ? 'primary' : 'secondary'} onClick={() => setSo(!so)}>Para revisar ({nRevisar})</Button>
        <span className="ml-auto"><ExportarCsv nome="movimentacoes" linhas={linhasCsv} /></span>
      </div>
      {so && <p className="text-xs text-muted">A plataforma só mostra. Para corrigir a classificação, ajuste no bot e ele reenvia.</p>}
      <div className={cn('overflow-hidden', CAIXA)}>
        {!lista.length ? <p className="py-10 text-center text-muted">Nenhuma movimentação neste filtro.</p> : (
          <ul className="divide-y divide-line">
            {lista.slice(0, quantos).map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => setAberto(m)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-subtle">
                  <span className="w-14 shrink-0 text-xs text-faint">{dataBr(m.data).slice(0, 5)}<br />{m.hora}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{m.estabelecimento || m.descricao || 'Sem descrição'}</span>
                    <span className="block truncate text-xs text-muted">{ROTULO_MOVIMENTO[m.tipo]}{m.categoria ? `, ${m.categoria}` : ''}{m.situacao !== 'confirmada' ? `, ${m.situacao}` : ''}</span>
                    {revisar[m.id] && <span className="mt-0.5 flex flex-wrap gap-1">{revisar[m.id].map((r) => <span key={r} className="rounded-full bg-warn-bg px-2 py-0.5 text-[0.7rem] font-medium">{r}</span>)}</span>}
                  </span>
                  <strong className={cn('dinheiro shrink-0 tabular-nums', m.tipo === 'receita' && 'text-ok')}>{sinal(m)} {brl(m.centavos)}</strong>
                </button>
              </li>
            ))}
          </ul>
        )}
        {lista.length > quantos && <div className="border-t border-line p-3 text-center"><Button onClick={() => setQuantos(quantos + 200)}>Mostrar mais ({lista.length - quantos})</Button></div>}
      </div>
      <Dialog open={!!aberto} onClose={() => setAberto(null)} title="Detalhe da movimentação" variant="right">
        {aberto && (
          <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-2">
            {[['Valor', <strong key="v" className="dinheiro">{sinal(aberto)} {brl(aberto.centavos)}</strong>], ['Quando', `${dataBr(aberto.data)} às ${aberto.hora}`], ['Descrição do banco', aberto.descricao || '—'], ['Estabelecimento', aberto.estabelecimento || '—'], ['Tipo', ROTULO_MOVIMENTO[aberto.tipo]],
              ['Categoria', aberto.categoria || 'Sem categoria'], ['Subcategoria', aberto.subcategoria || '—'], ['Uso', aberto.escopo ?? 'Não definido'], ['Forma', aberto.forma || '—'], ['Instituição', aberto.instituicao], ['Situação', aberto.situacao], ['Cofrinho', aberto.cofrinho || '—'],
              ['Certeza do bot', aberto.confianca === null ? '—' : `${aberto.confianca}%`], ['Motivo da categoria', aberto.motivo || '—'], ['Para revisar', revisar[aberto.id]?.join(', ') ?? 'Nada'], ['Origem', `Bot, código ${aberto.origem}`], ['Recebido em', new Date(aberto.recebidoEm).toLocaleString('pt-BR', { timeZone: 'America/Belem' })]]
              .map(([k, v]) => <div key={k as string} className="contents"><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}
          </dl>
        )}
      </Dialog>
    </>
  )
}

export function InsightsDoBot({ itens }: { itens: { id: string; titulo: string; explicacao: string; impacto: number | null; prioridade: string; evidencia: string; periodo: string }[] }) {
  const [salvo, guardar] = useGuardado('financeiro-insights-ocultos')
  const ocultos = salvo ? salvo.split('|') : []
  const ocultar = (id: string) => guardar([...ocultos, id].slice(-200).join('|'))
  const lista = itens.filter((i) => !ocultos.includes(i.id)).slice(0, 6)
  if (!lista.length) return <p className="py-6 text-center text-muted">Nenhum insight do bot por enquanto.</p>
  return (
    <ul className="flex flex-col gap-3">
      {lista.map((i) => (
        <li key={i.id} className="rounded-2xl bg-subtle p-4">
          <div className="flex items-start gap-2">
            <strong className="min-w-0 flex-1">{i.titulo}</strong>
            <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', i.prioridade === 'alta' ? 'bg-bad-bg text-bad' : i.prioridade === 'media' ? 'bg-warn-bg' : 'bg-surface text-muted')}>{i.prioridade === 'media' ? 'média' : i.prioridade}</span>
          </div>
          {i.explicacao && <p className="mt-1 text-sm">{i.explicacao}</p>}
          {i.impacto !== null && <p className="mt-1 text-sm">Impacto: <strong className="dinheiro">{brl(i.impacto)}</strong></p>}
          {(i.evidencia || i.periodo) && <details className="mt-1 text-xs text-muted"><summary className="cursor-pointer">Ver detalhes</summary>{i.evidencia}{i.periodo ? ` (${i.periodo})` : ''}</details>}
          <button type="button" className="mt-2 text-xs text-muted underline" onClick={() => ocultar(i.id)}>Ocultar</button>
        </li>
      ))}
    </ul>
  )
}

// ------------------------------------------------------------ cadastro

export function Baixas({ itens }: { itens: { lancamentoId: string; movimentoId: string; titulo: string; texto: string }[] }) {
  const { pendente, rodar } = useAcao()
  if (!itens.length) return null
  return (
    <div className={cn('flex flex-col gap-2 p-5', CAIXA)}>
      <h3 className="text-base font-semibold">Pagamentos que o banco já mostra</h3>
      <p className="text-xs text-muted">Confirme a baixa para marcar o lançamento como pago. Nada é feito na sua conta.</p>
      <ul className="divide-y divide-line">
        {itens.map((b) => (
          <li key={b.lancamentoId} className="flex flex-wrap items-center gap-2 py-2">
            <span className="min-w-0 flex-1"><strong className="block truncate">{b.titulo}</strong><span className="dinheiro text-xs text-muted">{b.texto}</span></span>
            <Button variant="primary" disabled={pendente} onClick={() => rodar(() => darBaixaAcao(b.lancamentoId, b.movimentoId), () => window.location.reload())}>Dar baixa</Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export type Campo = { nome: string; rotulo: string; tipo?: 'text' | 'date' | 'month' | 'select'; opcoes?: { id: string; nome: string }[]; dica?: string }
export type Acao = 'previsao' | 'orcamento' | 'meta' | 'trafego' | 'ajustes'
const ACOES: Record<Acao, (v: never) => Promise<Resposta>> = { previsao: salvarPrevisaoAcao, orcamento: salvarOrcamentoAcao, meta: salvarMetaAcao, trafego: salvarTrafegoAcao, ajustes: salvarAjustesAcao }

/** Botão que abre um formulário curto; com `excluir`, também apaga o item. */
export function Formulario({ botao, titulo, campos, inicial, acao, id, excluir, icone }: { botao: string; titulo: string; campos: Campo[]; inicial: Record<string, string>; acao: Acao; id?: string; excluir?: 'previsao' | 'orcamento' | 'meta'; icone?: 'novo' | 'editar' }) {
  const [aberto, setAberto] = useState(false)
  const [v, setV] = useState(inicial)
  const { pendente, rodar } = useAcao()
  const abrir = () => { setV(inicial); setAberto(true) }
  const enviar = () => rodar(() => ACOES[acao]({ ...v, ...(id ? { id } : {}), ...('clienteId' in v ? { clienteId: v.clienteId || null } : {}) } as never), () => setAberto(false))
  return (
    <>
      {icone === 'editar' ? <IconButton icon={Pencil} label={botao} onClick={abrir} /> : <Button icon={icone === 'novo' ? Plus : undefined} variant={icone === 'novo' ? 'primary' : 'secondary'} onClick={abrir}>{botao}</Button>}
      <Dialog open={aberto} onClose={() => setAberto(false)} title={titulo} footer={<>
        {excluir && id && <Button icon={Trash2} className="mr-auto" disabled={pendente} onClick={() => { if (window.confirm('Excluir este item?')) rodar(() => excluirItemAcao(excluir, id), () => setAberto(false)) }}>Excluir</Button>}
        <Button onClick={() => setAberto(false)}>Cancelar</Button><Button variant="primary" disabled={pendente} onClick={enviar}>Salvar</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          {campos.map((c) => (
            <Field key={c.nome} label={c.rotulo} hint={c.dica}>
              {(p) => c.tipo === 'select'
                ? <Select {...p} value={v[c.nome] ?? ''} onChange={(e) => setV({ ...v, [c.nome]: e.target.value })}>{c.opcoes?.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</Select>
                : <Input {...p} type={c.tipo ?? 'text'} value={v[c.nome] ?? ''} onChange={(e) => setV({ ...v, [c.nome]: e.target.value })} />}
            </Field>
          ))}
        </div>
      </Dialog>
    </>
  )
}

// ------------------------------------------------------------ simulador de tráfego

type Base = { investimento: number; cpl: number; conversao: number; ticket: number; faturamento: number }

const lerNumero = (t: string) => Number(t.replace(/\./g, '').replace(',', '.')) || 0

export function Simulador({ base, origem }: { base: Base; origem: string[] }) {
  const inicial = { investimento: reaisTexto(base.investimento), cpl: reaisTexto(base.cpl), conversao: String(base.conversao).replace('.', ','), ticket: reaisTexto(base.ticket), faturamento: reaisTexto(base.faturamento), perda: '15' }
  const [v, setV] = useState(inicial)
  const n = { investimento: lerNumero(v.investimento) * 100, cpl: lerNumero(v.cpl) * 100, conversao: lerNumero(v.conversao), ticket: lerNumero(v.ticket) * 100, faturamentoAtual: lerNumero(v.faturamento) * 100, investimentoAtual: base.investimento || lerNumero(v.investimento) * 100, perda: lerNumero(v.perda) }
  const pronto = n.cpl > 0 && n.conversao > 0 && n.ticket > 0 && n.investimento > 0
  const r = pronto ? simularTrafego(n) : null
  const degraus = [...new Set([100_000, 200_000, 300_000, 500_000, 1_000_000, n.investimentoAtual].filter((x) => x > 0))].sort((a, b) => a - b)
  const campo = (nome: keyof typeof v, rotulo: string, dica?: string) => (
    <Field label={rotulo} hint={dica}>{(p) => <Input {...p} inputMode="decimal" value={v[nome]} onChange={(e) => setV({ ...v, [nome]: e.target.value })} />}</Field>
  )
  return (
    <div className={cn('flex flex-col gap-4 p-5', CAIXA)}>
      <div>
        <h3 className="text-base font-semibold">Se eu investir em tráfego, quanto posso faturar?</h3>
        <p className="text-xs text-muted">{origem.length ? `Preenchido com ${origem.join(', ')}.` : 'Preencha os campos para simular.'} Pode mudar qualquer número.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {campo('investimento', 'Investimento no mês (R$)')}
        {campo('cpl', 'Custo por lead (R$)')}
        {campo('conversao', 'Leads que viram venda (%)')}
        {campo('ticket', 'Valor de cada cliente novo por mês (R$)')}
        {campo('faturamento', 'Faturamento atual no mês (R$)')}
        {campo('perda', 'Lead encarece ao dobrar (%)', 'Quanto o custo por lead sobe quando o investimento dobra.')}
      </div>
      {!r ? <p className="rounded-2xl bg-subtle p-4 text-center text-muted">Informe investimento, custo por lead, conversão e valor da venda.</p> : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[['Leads esperados', r.leads.toLocaleString('pt-BR', { maximumFractionDigits: 0 })], ['Vendas esperadas', r.vendas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })], ['Receita das vendas novas', brl(r.receita)], ['Faturamento projetado', brl(r.faturamento)]].map(([rotulo, valor], i) => (
              <div key={rotulo} className={cn('rounded-2xl px-3 py-4 text-center', i === 3 ? 'painel-destaque' : 'bg-subtle')}>
                <span className={cn('block text-xs', i !== 3 && 'text-muted')}>{rotulo}</span>
                <strong className="dinheiro block truncate text-xl font-bold tabular-nums">{valor}</strong>
              </div>
            ))}
          </div>
          {r.acimaDoFaturamento && <p className="rounded-2xl bg-warn-bg p-3 text-sm">Com esses números, as vendas do tráfego passam do faturamento atual. Confira a conversão e o valor por cliente.</p>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[30rem] text-sm">
              <caption className="pb-1 text-left text-xs text-muted">Comparando investimentos</caption>
              <thead><tr className="text-left text-muted"><th className="py-1 font-medium">Investimento</th><th className="text-right font-medium">Leads</th><th className="text-right font-medium">Vendas</th><th className="text-right font-medium">Faturamento projetado</th></tr></thead>
              <tbody>
                {degraus.map((inv) => { const x = simularTrafego({ ...n, investimento: inv }); return (
                  <tr key={inv} className={cn('border-t border-line', inv === n.investimentoAtual && 'font-semibold')}>
                    <td className="dinheiro py-1.5">{brl(inv)}{inv === n.investimentoAtual ? ' (atual)' : ''}</td><td className="text-right tabular-nums">{Math.round(x.leads)}</td><td className="text-right tabular-nums">{x.vendas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</td><td className="dinheiro text-right tabular-nums">{brl(x.faturamento)}</td>
                  </tr>) })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-faint">É uma estimativa a partir das médias informadas. Não é promessa de resultado.</p>
        </>
      )}
    </div>
  )
}
