'use client'

import { Check, PencilLine } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { responderPostAcao } from '@/app/(publico)/cliente/[slug]/acoes'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { MotivosDeAjuste } from '@/componentes/portal/MotivosDeAjuste'
import { textoDoAjuste } from '@/dominio/ajuste'
import { avisar } from '@/componentes/tarefas/avisar'
import { botaoFantasma, botaoPrimario, campo } from '@/lib/ui'

const CHAVE_NOME = 'srv-cliente-nome'

/** Aprovar ou pedir ajuste (com o que mudar). Sem login: pede o nome de quem responde (fica lembrado no navegador). */
export function RespostaPost({ slug, tarefaId, quando }: { slug: string; tarefaId: string; quando: string | null }) {
  const [nome, setNome] = useState(() => {
    try {
      return typeof window === 'undefined' ? '' : (localStorage.getItem(CHAVE_NOME) ?? '')
    } catch {
      return ''
    }
  })
  const lembrar = (v: string) => {
    setNome(v)
    try {
      localStorage.setItem(CHAVE_NOME, v)
    } catch {}
  }
  const router = useRouter()
  const confirmar = useConfirmar()
  const [ajuste, setAjuste] = useState(false)
  const [texto, setTexto] = useState('')
  const [motivos, setMotivos] = useState<string[]>([])
  const [pendente, iniciar] = useTransition()
  const responder = (decisao: 'aprovado' | 'ajuste') => iniciar(async () => { if (avisar(await responderPostAcao(slug, tarefaId, decisao, decisao === 'ajuste' ? textoDoAjuste(motivos, texto) : texto, nome), true)) router.refresh() })
  const aprovar = async () => {
    if (!(await confirmar({ titulo: 'Aprovar este post?', descricao: quando ? `Ele será publicado ${quando}.` : 'A equipe vai publicar no dia combinado.', confirmar: 'Aprovar' }))) return
    responder('aprovado')
  }

  const campoNome = (
    <label className="block space-y-1">
      <span className="text-legenda font-medium text-texto-3">Seu nome</span>
      <input value={nome} onChange={(e) => lembrar(e.target.value)} placeholder="Quem está respondendo" maxLength={80} className={campo} suppressHydrationWarning />
    </label>
  )

  if (ajuste) {
    return (
      <div className="space-y-2">
        {campoNome}
        <MotivosDeAjuste escolhidos={motivos} mudar={setMotivos} />
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={4} autoFocus placeholder="Comentário adicional (o que mudar)" className={campo} maxLength={2000} />
        <div className="flex gap-2">
          <button type="button" className={botaoPrimario} disabled={pendente || (!texto.trim() && !motivos.length) || !nome.trim()} onClick={() => responder('ajuste')}><PencilLine className="h-4 w-4" /> Enviar pedido de ajuste</button>
          <button type="button" className={botaoFantasma} onClick={() => setAjuste(false)}>Voltar</button>
        </div>
      </div>
    )
  }
  return (
    <div className="space-y-2">
    {campoNome}
    <div className="grid grid-cols-2 gap-2">
      <button type="button" disabled={pendente || !nome.trim()} onClick={aprovar} className="botao botao-primario botao-grande"><Check className="h-4 w-4" /> Aprovar</button>
      <button type="button" disabled={pendente} onClick={() => setAjuste(true)} className="botao botao-grande"><PencilLine className="h-4 w-4" /> Pedir ajuste</button>
    </div>
    </div>
  )
}
