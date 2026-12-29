'use client'

import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/field'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { criarPostAcao } from '@/acoes/conteudo'
import { avisar } from '@/componentes/tarefas/avisar'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/componentes/ui/dialog'
import { FORMATOS, ROTULO_FORMATO } from '@/dominio/conteudo'

export type TarefaMae = { id: string; titulo: string; listaId: string; cliente: string | null }

/**
 * "Novo post": com tarefa-mãe (o normal), nasce como subtarefa dela (lista e cliente vêm da mãe);
 * sem mãe, é um post avulso na lista. Cria o post em rascunho e abre.
 */
export function NovoPostDialog({ listaId, clientes, maes = [] }: { listaId: string; clientes: { id: string; nome: string }[]; maes?: TarefaMae[] }) {
  const [paiId, setPaiId] = useState(maes[0]?.id ?? '')
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [clienteId, setClienteId] = useState(clientes[0]?.id ?? '')
  const [titulo, setTitulo] = useState('')
  const [formato, setFormato] = useState<string>('feed')
  const [data, setData] = useState('')
  const [pendente, iniciar] = useTransition()

  const criar = () =>
    iniciar(async () => {
      const mae = maes.find((m) => m.id === paiId)
      const r = await criarPostAcao({ listaId: mae?.listaId ?? listaId, clienteId, titulo, formato, dataPrevista: data, paiId: mae?.id ?? null })
      if (!avisar(r, true) || !r?.id) return
      setAberto(false)
      setTitulo('')
      router.push(`/tarefas/${r.id}`)
    })

  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button variant="primary" icon={Plus}>Novo post</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo post</DialogTitle>
          <DialogDescription>O post nasce como subtarefa da tarefa-mãe (com o cliente dela), em rascunho. Depois você escreve, adiciona as mídias e agenda.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); criar() }}>
          {maes.length > 0 && (
            <Field label="Tarefa-mãe (campanha / tema)">{(p) => (
              <Select {...p} value={paiId} onChange={(e) => setPaiId(e.target.value)}>
                {maes.map((m) => <option key={m.id} value={m.id}>{m.titulo}{m.cliente ? ` · ${m.cliente}` : ''}</option>)}
                <option value="">Post avulso (sem tarefa-mãe)</option>
              </Select>
            )}</Field>
          )}
          {!paiId && (
            <Field label="Cliente">{(p) => (
              <Select {...p} required value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
                {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </Select>
            )}</Field>
          )}
          <Field label="Título">{(p) => <Input {...p} required autoFocus maxLength={200} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Lançamento da coleção" />}</Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Formato">{(p) => (
              <Select {...p} value={formato} onChange={(e) => setFormato(e.target.value)}>
                {FORMATOS.map((f) => <option key={f} value={f}>{ROTULO_FORMATO[f]}</option>)}
              </Select>
            )}</Field>
            <Field label="Data prevista">{(p) => <Input {...p} required type="date" value={data} onChange={(e) => setData(e.target.value)} />}</Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setAberto(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" disabled={pendente || !titulo.trim() || (!paiId && !clienteId) || !data}>{pendente ? 'Criando…' : 'Criar post'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
