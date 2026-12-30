'use client'

import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { ArvoreMeta, Interruptor, Orcamento, TabelaGoogle, useAlterar } from '@/componentes/anuncios/ControleAnuncios'
import { Table } from '@/components/blocks'
import { Badge } from '@/components/ui/badge'
import { Button, IconButton } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Card } from '@/components/ui/states'
import { ROTULO_STATUS } from '@/dominio/controle-anuncios'
import type { ObjetoMeta } from '@/servicos/controle-anuncios'
import type { CampanhaControle } from '@/servicos/google-agencia'

export type ContaCampanhas = { id: string; nome: string; meta: ObjetoMeta[]; google: CampanhaControle[] }
type CampanhaTela = { id: string; clienteId: string; cliente: string; nome: string; canal: 'meta' | 'google'; status: string; ligada: boolean; gasto: number; resultados: number; diario: number | null; total: number | null; meta?: ObjetoMeta; google?: CampanhaControle }
const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function Orcar({ c, podeGerir }: { c: CampanhaTela; podeGerir: boolean }) {
  const { pendente, alterar } = useAlterar(c.clienteId)
  return <><Orcamento valor={c.diario ?? c.total} total={!c.diario && !!c.total} desabilitado={!podeGerir || pendente} aoSalvar={valor => alterar({ plataforma: c.canal, nivel: 'campanha', objetoId: c.id, acao: 'orcamento', valor })} />{c.canal === 'meta' && c.diario === null && c.total === null && <span className="block text-xs text-faint">Nos conjuntos</span>}{c.google?.orcamento?.compartilhado && <span className="block text-xs text-faint">Compartilhado</span>}</>
}

function Ligar({ c, podeGerir }: { c: CampanhaTela; podeGerir: boolean }) {
  const { pendente, alterar } = useAlterar(c.clienteId)
  return <Interruptor ligado={c.ligada} nome={c.nome} desabilitado={!podeGerir || pendente} aoMudar={ligar => alterar({ plataforma: c.canal, nivel: 'campanha', objetoId: c.id, acao: ligar ? 'ativar' : 'pausar' })} />
}

export function CampanhasAnuncios({ contas, podeGerir }: { contas: ContaCampanhas[]; podeGerir: boolean }) {
  const [todas, setTodas] = useState(false)
  const [aberta, setAberta] = useState<Pick<CampanhaTela, 'id' | 'clienteId' | 'canal'> | null>(null)
  const campanhas: CampanhaTela[] = contas.flatMap(conta => [
    ...conta.meta.map(c => ({ id: c.id, clienteId: conta.id, cliente: conta.nome, nome: c.nome, canal: 'meta' as const, status: c.status, ligada: c.ligado, gasto: c.gasto, resultados: c.leads, diario: c.diario, total: c.total, meta: c })),
    ...conta.google.map(c => ({ id: c.id, clienteId: conta.id, cliente: conta.nome, nome: c.nome, canal: 'google' as const, status: c.status, ligada: c.status === 'ENABLED', gasto: c.custo, resultados: c.conversoes, diario: c.orcamento?.diario ?? null, total: null, google: c })),
  ]).sort((a, b) => Number(b.ligada) - Number(a.ligada) || b.gasto - a.gasto)
  const visiveis = todas ? campanhas : campanhas.filter(c => c.ligada || c.gasto > 0)
  const detalhe = aberta ? campanhas.find(c => c.id === aberta.id && c.clienteId === aberta.clienteId && c.canal === aberta.canal) : null
  const linhas = visiveis.map(c => ({ ...c, campanhaId: c.id, id: `${c.clienteId}:${c.canal}:${c.id}` }))
  const original = (l: (typeof linhas)[number]): CampanhaTela => ({ ...l, id: l.campanhaId })
  return <>
    <Card title="Campanhas">
      <p className="mb-2 text-xs text-muted">{visiveis.length} campanhas · orçamento e status atuais</p>
      <Table label="Campanhas" rows={linhas} empty="Nenhuma campanha ativa ou com gasto. Troque o período ou confira as pausadas." columns={[
        { id: 'n', name: 'Campanha', sort: r => r.nome, render: r => <button type="button" className="text-left font-medium hover:text-link hover:underline" onClick={() => setAberta(original(r))}>{r.nome}</button> },
        { id: 'c', name: 'Cliente', sort: r => r.cliente, render: r => r.cliente },
        { id: 'p', name: 'Plataforma', sort: r => r.canal, render: r => (r.canal === 'meta' ? 'Meta Ads' : 'Google Ads') },
        { id: 'st', name: 'Status', render: r => <Badge tone={r.ligada ? 'ok' : 'neutral'}>{ROTULO_STATUS[r.status] ?? r.status}</Badge> },
        { id: 'o', name: 'Orçamento', align: 'right', sort: r => r.diario ?? r.total ?? 0, render: r => <Orcar c={original(r)} podeGerir={podeGerir} /> },
        { id: 'g', name: 'Gasto', align: 'right', sort: r => r.gasto, render: r => reais(r.gasto) },
        { id: 'r', name: 'Contatos', align: 'right', sort: r => r.resultados, render: r => <span title={r.canal === 'meta' ? 'leads e mensagens' : 'conversões'}>{r.resultados.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</span> },
        { id: 'cpl', name: 'Custo por contato', align: 'right', render: r => (r.resultados ? reais(r.gasto / r.resultados) : '—') },
        { id: 'on', name: 'Situação', render: r => <Ligar c={original(r)} podeGerir={podeGerir} /> },
        { id: 'x', name: 'Ações', align: 'right', render: r => <IconButton icon={ChevronRight} label={`Detalhes de ${r.nome}`} onClick={() => setAberta(original(r))} /> },
      ]} />
      <p className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-faint"><span>{podeGerir ? 'Ativações e mudanças de orçamento pedem confirmação.' : 'Somente admin e gestor podem alterar campanhas.'}</span>{(campanhas.length > visiveis.length || todas) && <Button size="sm" variant="ghost" onClick={() => setTodas(v => !v)}>{todas ? 'Somente ativas e com gasto' : `Ver todas (${campanhas.length})`}</Button>}</p>
    </Card>
    <Dialog open={!!detalhe} onClose={() => setAberta(null)} title={detalhe?.nome ?? 'Campanha'} variant="wide">
      {detalhe && <div className="flex flex-col gap-3"><p className="text-xs text-muted">{detalhe.cliente} · {detalhe.canal === 'meta' ? 'Meta Ads · campanha, conjuntos e anúncios' : 'Google Ads'}</p>{detalhe.meta ? <ArvoreMeta key={detalhe.id} clienteId={detalhe.clienteId} campanhas={[detalhe.meta]} podeGerir={podeGerir} /> : detalhe.google ? <TabelaGoogle clienteId={detalhe.clienteId} campanhas={[detalhe.google]} podeGerir={podeGerir} /> : null}</div>}
    </Dialog>
  </>
}
