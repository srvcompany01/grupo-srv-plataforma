'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { FileText, FileVideo, MapPin, Pencil, Play, RotateCcw, Wand2 } from 'lucide-react'
import { DeleteButton } from '@/components/blocks'
import { Badge, ClientTag } from '@/components/ui/badge'
import { Button, IconButton } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Input, Select } from '@/components/ui/field'
import { Card, EmptyState } from '@/components/ui/states'
import { avisar } from '@/componentes/tarefas/avisar'
import type { EspacoParaDestino } from '@/dominio/destino-caixa'
import { DestinoDoVideo } from './DestinoDoVideo'
import { formatarTamanho, resumoDoDestino, ROTULO_STATUS_CAIXA, ROTULO_TIPO_VIDEO, type TipoDoVideo } from '@/dominio/caixa-de-entrada'
import type { ItemDaCaixa } from '@/servicos/caixa-de-entrada'
import { excluirItemCaixaAcao, marcarTipoCaixaAcao, renomearItemCaixaAcao, reutilizarCaixaAcao, tentarDeNovoAcao, textoDaTranscricaoAcao, transcreverCaixaAcao, urlDoVideoCaixaAcao } from '@/acoes/caixa-de-entrada'

const TOM_TRANSCRICAO = { nao_pedida: 'neutral', processando: 'warn', pronta: 'ok', erro: 'bad' } as const
const ROTULO_TRANSCRICAO = { nao_pedida: 'Transcrição: aguardando', processando: 'Transcrevendo…', pronta: 'Transcrição pronta', erro: 'Transcrição falhou' } as const
const TOM = { aguardando_envio: 'neutral', importando: 'warn', pronto: 'ok', usado: 'info', erro: 'bad' } as const

/** Vídeos do cliente na caixa. Enquanto algum estiver importando, a lista se atualiza sozinha. */
export function ListaDaCaixa({ arvore, itens }: { arvore: EspacoParaDestino[]; itens: ItemDaCaixa[] }) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const [previa, setPrevia] = useState<{ nome: string; url: string } | null>(null)
  const [destinando, setDestinando] = useState<ItemDaCaixa | null>(null)
  const [lendo, setLendo] = useState<{ nome: string; texto: string } | null>(null)
  const [editando, setEditando] = useState<{ id: string; nome: string } | null>(null)
  const renomear = () => {
    if (!editando) return
    const { id, nome } = editando
    setEditando(null)
    iniciar(async () => void avisar(await renomearItemCaixaAcao(id, nome), true))
  }
  // Atualiza sozinha enquanto algo está andando: importação do Drive ou transcrição em andamento.
  const importando = itens.some((i) => i.status === 'importando' || (i.status === 'pronto' && i.transcricao === 'processando'))
  useEffect(() => {
    if (!importando) return
    const t = setInterval(() => router.refresh(), 5000)
    return () => clearInterval(t)
  }, [importando, router])

  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center font-semibold">Na caixa<span className="ml-auto text-xs font-normal text-faint">{itens.length}</span></h2>
      {itens.length === 0 && <Card><EmptyState icon={FileVideo} title="Caixa vazia" text="Envie um vídeo, importe do Drive ou peça para a IA enviar." /></Card>}
      {itens.map((i) => (
        <Card key={i.id}>
          <div className="flex flex-wrap items-center gap-2">
            <FileVideo size={18} aria-hidden className="shrink-0 text-muted" />
            {editando?.id === i.id ? (
              <Input autoFocus className="min-w-40 flex-1" value={editando.nome} maxLength={255} aria-label="Novo nome do vídeo" onChange={(e) => setEditando({ id: i.id, nome: e.target.value })} onBlur={renomear} onKeyDown={(e) => { if (e.key === 'Enter') renomear(); if (e.key === 'Escape') setEditando(null) }} />
            ) : (
              <span className="flex min-w-40 flex-1 items-center gap-1">
                <span className="truncate font-medium">{i.nome}</span>
                <IconButton icon={Pencil} size={13} label={`Renomear ${i.nome}`} disabled={pendente} onClick={() => setEditando({ id: i.id, nome: i.nome })} className="size-7" />
              </span>
            )}
            <span title={i.clienteNome}><ClientTag id={i.clienteId} /></span>
            <span className="text-xs text-faint">{formatarTamanho(i.tamanho)}, {i.origem === 'drive' ? 'Google Drive' : i.origem === 'ia' ? 'enviado pela IA' : 'upload'}</span>
            <Select value={i.tipo} disabled={pendente} aria-label="Tag do material" className="!w-32 max-md:!w-40" onChange={(e) => iniciar(async () => void avisar(await marcarTipoCaixaAcao(i.id, e.target.value as TipoDoVideo), true))}>
              {(Object.keys(ROTULO_TIPO_VIDEO) as TipoDoVideo[]).filter((t) => t !== 'indefinido' || i.tipo === 'indefinido').map((t) => <option key={t} value={t}>{ROTULO_TIPO_VIDEO[t]}</option>)}
            </Select>
            <Badge tone={TOM[i.status]}>{ROTULO_STATUS_CAIXA[i.status]}</Badge>
            <DeleteButton label={`Excluir ${i.nome}`} text={`Excluir “${i.nome}” para sempre? O vídeo é apagado da caixa e do armazenamento. Não dá para desfazer.`} disabled={pendente} onConfirm={() => iniciar(async () => void avisar(await excluirItemCaixaAcao(i.id), true))} />
          </div>
          {i.erro && <p className="mt-1 text-xs text-bad">{i.erro}</p>}
          {(i.status === 'pronto' || i.status === 'usado' || i.postId || (i.status === 'erro' && i.origem === 'drive')) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {i.status === 'pronto' && (
                <>
                  <Badge tone={i.audioPronto ? 'ok' : 'neutral'}>{i.audioPronto ? 'Áudio extraído' : 'Áudio pendente'}</Badge>
                  <span title={i.transcricaoErro || undefined}><Badge tone={TOM_TRANSCRICAO[i.transcricao]}>{ROTULO_TRANSCRICAO[i.transcricao]}</Badge></span>
                  <Button size="sm" variant="ghost" icon={MapPin} title="Escolher para onde o vídeo vai (espaço, pasta, lista e tarefa)" onClick={() => setDestinando(i)}>{i.destino ? resumoDoDestino(i.destino) : 'Sem destino · escolher'}</Button>
                  {i.transcricao === 'erro' && i.transcricaoErro && <span className="truncate text-xs text-bad">{i.transcricaoErro}</span>}
                </>
              )}
              <span className="ml-auto flex flex-wrap items-center gap-1">
                {i.status === 'pronto' && <Button size="sm" variant="ghost" icon={Play} disabled={pendente} onClick={() => iniciar(async () => { const r = await urlDoVideoCaixaAcao(i.id); if ('erro' in r) avisar({ erro: r.erro }); else setPrevia({ nome: i.nome, url: r.url }) })}>Prévia</Button>}
                {i.status === 'pronto' && i.transcricao === 'pronta' && <Button size="sm" variant="ghost" icon={FileText} disabled={pendente} title="Ler o texto transcrito do áudio" onClick={() => iniciar(async () => { const r = await textoDaTranscricaoAcao(i.id); if ('erro' in r) avisar({ erro: r.erro }); else setLendo({ nome: i.nome, texto: r.texto }) })}>Transcrição</Button>}
                {i.status === 'pronto' && (i.transcricao === 'nao_pedida' || i.transcricao === 'erro') && <Button size="sm" variant="ghost" icon={Wand2} disabled={pendente} title="Extrair o áudio e transcrever com o Whisper" onClick={() => iniciar(async () => void avisar(await transcreverCaixaAcao(i.id, true), true))}>{i.transcricao === 'erro' ? 'Tentar de novo' : 'Transcrever'}</Button>}
                {i.postId && <Link href={`/tarefas/${i.postId}`} title={i.status === 'usado' ? undefined : 'Já usado em um post: continua aqui para usar de novo'} className="px-1.5 text-xs font-medium text-link hover:underline">{i.status === 'usado' ? 'Ver post' : 'Usado em post'}</Link>}
                {i.status === 'usado' && <Button size="sm" icon={RotateCcw} disabled={pendente} title="Trazer de volta para o banco de vídeos e usar de novo" onClick={() => iniciar(async () => void avisar(await reutilizarCaixaAcao(i.id), true))}>Reutilizar</Button>}
                {i.status === 'erro' && i.origem === 'drive' && <Button size="sm" variant="ghost" disabled={pendente} onClick={() => iniciar(async () => void avisar(await tentarDeNovoAcao(i.id), true))}>Tentar de novo</Button>}
              </span>
            </div>
          )}
        </Card>
      ))}
      {destinando && <DestinoDoVideo key={destinando.id} aberto aoFechar={() => setDestinando(null)} itemId={destinando.id} nome={destinando.nome} arvore={arvore} atual={destinando.destino} />}
      <Dialog open={!!lendo} onClose={() => setLendo(null)} title="Transcrição do áudio">
        <p className="mb-2 truncate text-xs text-faint">{lendo?.nome}</p>
        <p className="whitespace-pre-wrap text-muted">{lendo?.texto || 'Não encontrei fala neste vídeo.'}</p>
      </Dialog>
      <Dialog open={!!previa} onClose={() => setPrevia(null)} title="Prévia">
        {previa && <><p className="mb-2 truncate text-xs text-faint">{previa.nome}</p><video src={previa.url} controls autoPlay className="max-h-[60vh] w-full rounded-lg bg-black" /></>}
      </Dialog>
    </section>
  )
}
