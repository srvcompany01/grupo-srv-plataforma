'use client'

import { useState, useTransition } from 'react'
import { avisar } from '@/componentes/tarefas/avisar'
import { Button } from '@/components/ui/button'
import { Field, Input, Textarea } from '@/components/ui/field'
import type { FichaDeConteudo as Ficha } from '@/servicos/caixa-de-entrada'
import { salvarFichaAcao } from '@/acoes/caixa-de-entrada'

/** Ficha do cliente que a IA lê antes de escrever legendas: pasta do Drive, tom de voz, hashtags e chamada para ação. */
export function FichaDeConteudo({ clienteId, ficha }: { clienteId: string; ficha: Ficha }) {
  const [f, setF] = useState({ pastaDrive: ficha.pastaDrive ? `https://drive.google.com/drive/folders/${ficha.pastaDrive}` : '', tom: ficha.tom, hashtags: ficha.hashtags, chamada: ficha.chamada, observacoes: ficha.observacoes })
  const [pendente, iniciar] = useTransition()
  const mudar = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }))
  return (
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); iniciar(async () => void avisar(await salvarFichaAcao({ clienteId, ...f }), true)) }}>
        <Field label="Pasta do Google Drive do cliente">{(p) => <Input {...p} value={f.pastaDrive} onChange={mudar('pastaDrive')} placeholder="Cole o link da pasta" />}</Field>
        <Field label="Tom de voz">{(p) => <Textarea {...p} value={f.tom} onChange={mudar('tom')} maxLength={2000} placeholder="Ex.: próximo, direto, sem gírias, usa emojis com moderação" />}</Field>
        <Field label="Hashtags fixas">{(p) => <Textarea {...p} value={f.hashtags} onChange={mudar('hashtags')} maxLength={2000} placeholder="#marca #cidade #nicho" />}</Field>
        <Field label="Chamada para ação">{(p) => <Input {...p} value={f.chamada} onChange={mudar('chamada')} maxLength={500} placeholder="Ex.: Chame no WhatsApp pelo link da bio" />}</Field>
        <Field label="Observações para a IA">{(p) => <Textarea {...p} value={f.observacoes} onChange={mudar('observacoes')} maxLength={4000} placeholder="O que nunca falar, palavras proibidas, produtos em destaque…" />}</Field>
        <Button type="submit" variant="primary" className="self-start" disabled={pendente}>{pendente ? 'Salvando…' : 'Salvar ficha'}</Button>
      </form>
  )
}
