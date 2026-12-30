'use client'

import { CircleCheck, EyeOff, Eye, Heart, MessageCircle, RefreshCw, Reply } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { atualizarComentariosAcao, ocultarComentarioAcao, resolverComentarioAcao, responderComentarioAcao } from '@/acoes/insights'
import { avisar } from '@/componentes/tarefas/avisar'
import { ROTULO_TOM, type TomComentario } from '@/dominio/comentarios'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/field'
import { Card, EmptyState } from '@/components/ui/states'
import type { Comentario } from '@/servicos/comentarios-redes'
import { NomeCliente } from '@/componentes/NomeCliente'

const TOM_SELO: Record<TomComentario, 'ok' | 'neutral' | 'warn' | 'bad'> = { positivo: 'ok', neutro: 'neutral', negativo: 'warn', agressivo: 'bad' }
const quando = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Belem' })
const COR_REDE = { instagram: 'linear-gradient(45deg, #f9a825, #e1306c 45%, #833ab4)', facebook: '#0866ff' }

/** Botão "Atualizar agora": busca os comentários novos na Meta. */
export function AtualizarComentarios({ clienteId }: { clienteId: string | null }) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  return (
    <Button size="sm" icon={RefreshCw} disabled={pendente} onClick={() => iniciar(async () => { if (avisar(await atualizarComentariosAcao(clienteId), true)) router.refresh() })}>
      {pendente ? 'Buscando na Meta…' : 'Atualizar agora'}
    </Button>
  )
}

function Cartao({ c }: { c: Comentario }) {
  const router = useRouter()
  const [respondendo, setRespondendo] = useState(false)
  const [texto, setTexto] = useState('')
  const [pendente, iniciar] = useTransition()
  const rodar = (fn: () => Promise<{ ok?: string; erro?: string } | null>, depois?: () => void) =>
    iniciar(async () => {
      if (!avisar(await fn(), true)) return
      depois?.()
      router.refresh()
    })
  const alerta = (c.tom === 'negativo' || c.tom === 'agressivo') && !c.resolvidoEm
  return (
    <li id={`c-${c.plataforma}-${c.id}`} className={c.oculto ? 'opacity-60' : ''}>
      <Card className={alerta ? (c.tom === 'agressivo' ? '!border-bad' : '!border-warn') : undefined}>
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: COR_REDE[c.plataforma] }}>{c.plataforma === 'instagram' ? 'IG' : 'FB'}</span>
            <strong>{c.plataforma === 'instagram' ? '@' : ''}{c.autor || 'alguém'}</strong>
            <span className="text-xs text-faint">{quando.format(new Date(c.criadoEm))} · <NomeCliente nome={c.clienteNome} href={`/clientes/${c.clienteId}`} /></span>
            <span className="ml-auto flex flex-wrap items-center gap-1.5">
              {c.tom !== 'neutro' && <Badge tone={TOM_SELO[c.tom]}>{ROTULO_TOM[c.tom]}</Badge>}
              {c.respondidoEm && <Badge tone="ok">Respondido</Badge>}
              {c.oculto && <Badge>Oculto</Badge>}
            </span>
          </div>
          <p className="whitespace-pre-wrap break-words">{c.texto || <em className="text-faint">(sem texto: figurinha ou mídia)</em>}</p>
          {alerta && c.motivo && <p className="text-xs text-muted">Por que o alerta: {c.motivo}</p>}
          <p className="text-xs text-faint">
            {c.origem === 'anuncio' ? `Anúncio: ${c.anuncioNome || '—'}` : 'Post'}
            {c.postTexto && ` · “${c.postTexto.slice(0, 80)}${c.postTexto.length > 80 ? '…' : ''}”`}
            {c.postLink && <> · <a href={c.postLink} target="_blank" rel="noreferrer" className="font-medium text-link hover:underline">ver na rede</a></>}
            {c.curtidas > 0 && <span className="ml-2 inline-flex items-center gap-0.5"><Heart size={12} aria-hidden />{c.curtidas}</span>}
          </p>
          {c.respostas.length > 0 && (
            <ul className="rounded-lg bg-subtle px-2.5 py-1.5">
              {c.respostas.map((r, i) => <li key={i}><strong>{r.daMarca ? 'Marca' : r.autor}:</strong> <span className="text-muted">{r.texto}</span></li>)}
            </ul>
          )}
          {respondendo ? (
            <div className="flex flex-col gap-2">
              <Textarea autoFocus rows={3} aria-label="Resposta" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={2000} placeholder={`Responder ${c.plataforma === 'instagram' ? '@' : ''}${c.autor} como ${c.clienteNome}…`} />
              <div className="flex gap-2">
                <Button size="sm" variant="primary" icon={Reply} disabled={pendente || !texto.trim()} onClick={() => rodar(() => responderComentarioAcao(c.plataforma, c.id, texto), () => { setRespondendo(false); setTexto('') })}>Publicar resposta</Button>
                <Button size="sm" onClick={() => setRespondendo(false)}>Cancelar</Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" icon={Reply} onClick={() => setRespondendo(true)}>Responder</Button>
              <Button size="sm" variant="ghost" icon={c.oculto ? Eye : EyeOff} disabled={pendente} onClick={() => rodar(() => ocultarComentarioAcao(c.plataforma, c.id, !c.oculto))}>{c.oculto ? 'Mostrar' : 'Ocultar'}</Button>
              {alerta && <Button size="sm" variant="ghost" icon={CircleCheck} disabled={pendente} onClick={() => rodar(() => resolverComentarioAcao(c.plataforma, c.id))}>Resolvido</Button>}
            </div>
          )}
        </div>
      </Card>
    </li>
  )
}

/** Lista de comentários com responder, ocultar e resolver. */
export function ListaComentarios({ comentarios }: { comentarios: Comentario[] }) {
  if (!comentarios.length) return <Card><EmptyState icon={MessageCircle} title="Nenhum comentário" text="Nada neste filtro. Toque em “Atualizar agora” para buscar os mais recentes." /></Card>
  return <ul className="flex max-w-3xl flex-col gap-3">{comentarios.map((c) => <Cartao key={`${c.plataforma}-${c.id}`} c={c} />)}</ul>
}
