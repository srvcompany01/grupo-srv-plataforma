'use client'

import { Check, Copy, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, Select, Textarea } from '@/components/ui/field'

/** Prepara um pedido para o fluxo de criação pela IA já usado pela agência. */
export function NovaCampanha({ clientes, clienteInicial }: { clientes: { id: string; nome: string }[]; clienteInicial: string | null }) {
  const [aberto, setAberto] = useState(false)
  const [cliente, setCliente] = useState(clienteInicial ?? clientes[0]?.id ?? '')
  const [canal, setCanal] = useState('Meta Ads'), [objetivo, setObjetivo] = useState('Captação de leads')
  const [descricao, setDescricao] = useState(''), [copiado, setCopiado] = useState(false), [erro, setErro] = useState('')
  const pedido = `Prepare uma campanha de ${objetivo.toLowerCase()} no ${canal} para ${clientes.find(c => c.id === cliente)?.nome ?? ''} (cliente ${cliente}).\n${descricao.trim()}\nCrie a campanha pausada e envie uma proposta de ativação para aprovação na plataforma.`
  const mudar = (f: (v: string) => void) => (e: { target: { value: string } }) => { f(e.target.value); setCopiado(false) }
  const copiar = async () => { try { await navigator.clipboard.writeText(pedido); setCopiado(true); setErro('') } catch { setErro('Não foi possível copiar. Selecione e copie o pedido acima.') } }
  return <>
    <Button variant="primary" icon={Plus} disabled={!clientes.length} onClick={() => { setCopiado(false); setErro(''); setAberto(true) }}>Nova campanha</Button>
    <Dialog open={aberto} onClose={() => setAberto(false)} title="Planejar nova campanha" footer={<Button variant="primary" icon={copiado ? Check : Copy} onClick={copiar}>{copiado ? 'Briefing copiado' : 'Copiar briefing'}</Button>}>
      <div className="flex flex-col gap-3">
        <p className="text-muted">Prepare o briefing para a IA que você já usa com a plataforma. A campanha nasce pausada e passa por aprovação.</p>
        <Field label="Cliente">{p => <Select {...p} value={cliente} onChange={mudar(setCliente)}>{clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</Select>}</Field>
        <Field label="Canal">{p => <Select {...p} value={canal} onChange={mudar(setCanal)}><option>Meta Ads</option><option>Google Ads</option></Select>}</Field>
        <Field label="Objetivo">{p => <Select {...p} value={objetivo} onChange={mudar(setObjetivo)}><option>Captação de leads</option><option>Vendas</option><option>Reconhecimento de marca</option><option>Tráfego para o site</option></Select>}</Field>
        <Field label="O que vamos anunciar?">{p => <Textarea {...p} value={descricao} maxLength={3000} rows={3} onChange={mudar(setDescricao)} placeholder="Oferta, público, região, orçamento desejado e criativos…" />}</Field>
        <Field label="Pedido para a IA">{p => <Textarea {...p} readOnly value={pedido} rows={5} />}</Field>
        {erro && <p role="alert" className="text-bad">{erro}</p>}
        <p role="status" className="text-xs text-faint">{copiado ? 'Cole o briefing na conversa com a IA conectada à plataforma.' : 'Copiar o briefing não cria nem ativa anúncios.'}</p>
      </div>
    </Dialog>
  </>
}
