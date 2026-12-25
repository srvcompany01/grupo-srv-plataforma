'use client'

import { useState, useTransition } from 'react'
import { CopiarTexto } from '@/componentes/CopiarTexto'
import { avisar } from '@/componentes/tarefas/avisar'
import { Cartao, Etiqueta } from '@/componentes/ui/blocos'
import { lerHashtags, PLATAFORMAS_HASHTAGS, type PlataformaHashtags } from '@/dominio/hashtags'
import { salvarHashtagsClienteAcao } from '../acoes'

/** Hashtags fixas do cliente, um cartão por rede. Todo post do cliente publicado nela recebe essas hashtags sozinho. */
export function HashtagsCliente({ clienteId, iniciais }: { clienteId: string; iniciais: Record<PlataformaHashtags, string> }) {
  return (
    <>
      <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(min(22rem,100%),1fr))]">
        {PLATAFORMAS_HASHTAGS.map((p) => <CartaoRede key={p.id} clienteId={clienteId} rede={p} inicial={iniciais[p.id]} />)}
      </div>
      <p className="text-xs text-faint">TikTok, YouTube e outras redes entram aqui quando forem conectadas.</p>
    </>
  )
}

function CartaoRede({ clienteId, rede, inicial }: { clienteId: string; rede: (typeof PLATAFORMAS_HASHTAGS)[number]; inicial: string }) {
  const [texto, setTexto] = useState(inicial)
  const [pendente, iniciar] = useTransition()
  const lista = lerHashtags(texto, rede.limite)
  return (
    <Cartao titulo={rede.rotulo} acao={lista.length > 0 && <CopiarTexto texto={lista.join(' ')} rotulo="Copiar" />}>
      <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); iniciar(async () => void avisar(await salvarHashtagsClienteAcao(clienteId, rede.id, texto), true)) }}>
        <textarea aria-label={`Hashtags fixas do ${rede.rotulo}`} rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={2000} placeholder="#marca #cidade #nicho (separe por espaço, vírgula ou linha)" />
        {lista.length > 0 && <p className="flex flex-wrap gap-1">{lista.map((h) => <Etiqueta key={h}>{h}</Etiqueta>)}</p>}
        <p className="text-xs text-faint">{lista.length} de {rede.limite} hashtags. Ao publicar no {rede.rotulo}, as que ainda não estão na legenda entram no fim, depois de uma linha em branco.</p>
        <button disabled={pendente} className="botao botao-primario self-start">{pendente ? 'Salvando…' : 'Salvar hashtags'}</button>
      </form>
    </Cartao>
  )
}
