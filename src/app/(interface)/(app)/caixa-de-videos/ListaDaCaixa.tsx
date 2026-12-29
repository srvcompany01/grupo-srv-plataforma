'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { AudioLines, CircleAlert, CircleCheck, FileText, FileVideo, MapPin, Pencil, Play, RefreshCw, RotateCcw, Trash2 } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/field'
import { Card, EmptyState } from '@/components/ui/states'
import { SELO, TONS, type Tom } from './pecas'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { avisar } from '@/componentes/tarefas/avisar'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/componentes/ui/dialog'
import type { EspacoParaDestino } from '@/dominio/destino-caixa'
import { DestinoDoVideo } from './DestinoDoVideo'
import { formatarTamanho, resumoDoDestino, ROTULO_STATUS_CAIXA, ROTULO_TIPO_VIDEO, type TipoDoVideo } from '@/dominio/caixa-de-entrada'
import type { ItemDaCaixa } from '@/servicos/caixa-de-entrada'
import { excluirItemCaixaAcao, marcarTipoCaixaAcao, renomearItemCaixaAcao, reutilizarCaixaAcao, tentarDeNovoAcao, textoDaTranscricaoAcao, transcreverCaixaAcao, urlDoVideoCaixaAcao } from '@/acoes/caixa-de-entrada'

const TOM_TRANSCRICAO: Record<string, Tom> = { nao_pedida: 'neutro', processando: 'aviso', pronta: 'ok', erro: 'perigo' }
const ROTULO_TRANSCRICAO = { nao_pedida: '📝 Transcrição: aguardando', processando: '📝 Transcrevendo…', pronta: '📝 Transcrição pronta', erro: '📝 Transcrição falhou' } as const
const TOM: Record<string, Tom> = { aguardando_envio: 'neutro', importando: 'aviso', pronto: 'ok', usado: 'info', erro: 'perigo' }

/** Vídeos do cliente na caixa. Enquanto algum estiver importando, a lista se atualiza sozinha. */
export function ListaDaCaixa({ arvore, itens, mostrarCliente = false }: { arvore: EspacoParaDestino[]; itens: ItemDaCaixa[]; mostrarCliente?: boolean }) {
  const router = useRouter()
  const confirmar = useConfirmar()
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
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-2"><h2 className="flex-1 font-semibold">Na caixa</h2><span className="text-xs text-faint">{itens.length}</span></div>
      {itens.length === 0 && <Card><EmptyState icon={FileVideo} title="Caixa vazia" text="Nenhum vídeo ainda. Envie pelo computador, importe do Drive ou peça para a IA enviar." /></Card>}
      <ul className="flex flex-col gap-2">
        {itens.map((i) => (
          <li key={i.id} className="rounded-xl border border-line bg-surface p-3">
            <div className="flex flex-wrap items-center gap-2">
              {i.status === 'importando' ? <RefreshCw className="shrink-0 text-warn" aria-hidden /> : i.status === 'erro' ? <CircleAlert className="shrink-0 text-bad" aria-hidden /> : i.status === 'usado' ? <CircleCheck className="shrink-0 text-info" aria-hidden /> : <FileVideo className={`shrink-0 ${i.status === 'pronto' ? 'text-ok' : 'text-muted'}`} aria-hidden />}
              <span className="min-w-40 flex-1">
                {editando?.id === i.id ? (
                  <Input autoFocus value={editando.nome} maxLength={255} aria-label="Novo nome do vídeo" onChange={(e) => setEditando({ id: i.id, nome: e.target.value })} onBlur={renomear} onKeyDown={(e) => { if (e.key === 'Enter') renomear(); if (e.key === 'Escape') setEditando(null) }} />
                ) : (
                  <span className="flex items-center gap-1">
                    <span className="truncate font-medium">{i.nome}</span>
                    <IconButton icon={Pencil} size={13} label={`Renomear ${i.nome}`} title="Renomear" disabled={pendente} onClick={() => setEditando({ id: i.id, nome: i.nome })} className="!size-7" />
                  </span>
                )}
                <span className="block truncate text-xs text-faint">{mostrarCliente && <><b className="text-info">{i.clienteNome}</b> · </>}{i.origem === 'drive' ? 'Google Drive' : i.origem === 'ia' ? 'enviado pela IA' : 'upload'} · {formatarTamanho(i.tamanho)}{i.erro ? ` · ${i.erro}` : ''}</span>
              </span>
              <span className="w-32">
                <Select value={i.tipo} disabled={pendente} aria-label="Tag do material" onChange={(e) => iniciar(async () => void avisar(await marcarTipoCaixaAcao(i.id, e.target.value as TipoDoVideo), true))}>
                  {(Object.keys(ROTULO_TIPO_VIDEO) as TipoDoVideo[]).filter((t) => t !== 'indefinido' || i.tipo === 'indefinido').map((t) => <option key={t} value={t}>{ROTULO_TIPO_VIDEO[t]}</option>)}
                </Select>
              </span>
              <span className={`${SELO} ${TONS[TOM[i.status]]}`}>{ROTULO_STATUS_CAIXA[i.status]}</span>
              <IconButton icon={Trash2} label={`Excluir ${i.nome} permanentemente`} title="Excluir permanentemente" disabled={pendente} className="hover:!bg-bad-bg hover:!text-bad" onClick={async () => { if (await confirmar({ titulo: `Excluir "${i.nome}" para sempre?`, descricao: 'O vídeo é apagado da caixa e do armazenamento. Não dá para desfazer.', confirmar: 'Excluir permanentemente', perigo: true })) iniciar(async () => void avisar(await excluirItemCaixaAcao(i.id), true)) }} />
            </div>
            {(i.status === 'pronto' || i.status === 'usado' || i.postId || (i.status === 'erro' && i.origem === 'drive')) && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {i.status === 'pronto' && (
                  <>
                    <span className={`${SELO} ${i.audioPronto ? TONS.ok : TONS.neutro}`}>{i.audioPronto ? '🎧 Áudio extraído' : '🎧 Áudio pendente'}</span>
                    <span title={i.transcricaoErro || undefined} className={`${SELO} ${TONS[TOM_TRANSCRICAO[i.transcricao]]}`}>{ROTULO_TRANSCRICAO[i.transcricao]}</span>
                    <Button size="sm" variant="ghost" title="Escolher para onde o vídeo vai (espaço, pasta, lista e tarefa)" onClick={() => setDestinando(i)}><MapPin className={`h-3.5 w-3.5 ${i.destino ? 'text-info' : 'text-warn'}`} aria-hidden />{i.destino ? resumoDoDestino(i.destino) : 'Sem destino · escolher'}</Button>
                    {i.transcricao === 'erro' && i.transcricaoErro && <span className="truncate text-xs text-bad">{i.transcricaoErro}</span>}
                  </>
                )}
                <span className="ml-auto flex flex-wrap items-center gap-1">
                  {i.postId && <Link href={`/tarefas/${i.postId}`} title={i.status === 'usado' ? undefined : 'Já usado em um post: continua aqui para usar de novo'} className="px-1.5 text-xs font-medium text-link hover:underline">{i.status === 'usado' ? 'Ver post' : 'Usado em post'}</Link>}
                  {i.status === 'usado' && <Button size="sm" disabled={pendente} title="Trazer de volta para o banco de vídeos e usar de novo" onClick={() => iniciar(async () => void avisar(await reutilizarCaixaAcao(i.id), true))}><RotateCcw className="h-3.5 w-3.5" aria-hidden />Reutilizar</Button>}
                  {i.status === 'pronto' && i.transcricao === 'pronta' && <Button size="sm" variant="ghost" disabled={pendente} title="Ler o texto transcrito do áudio" onClick={() => iniciar(async () => { const r = await textoDaTranscricaoAcao(i.id); if ('erro' in r) avisar({ erro: r.erro }); else setLendo({ nome: i.nome, texto: r.texto }) })}><FileText className="h-3.5 w-3.5" aria-hidden />Transcrição</Button>}
                  {i.status === 'pronto' && (i.transcricao === 'nao_pedida' || i.transcricao === 'erro') && <Button size="sm" variant="ghost" disabled={pendente} title="Extrair o áudio e transcrever com o Whisper" onClick={() => iniciar(async () => void avisar(await transcreverCaixaAcao(i.id, true), true))}><AudioLines className="h-3.5 w-3.5" aria-hidden />{i.transcricao === 'erro' ? 'Tentar de novo' : 'Transcrever'}</Button>}
                  {i.status === 'pronto' && <Button size="sm" variant="ghost" disabled={pendente} title="Assistir ao vídeo" onClick={() => iniciar(async () => { const r = await urlDoVideoCaixaAcao(i.id); if ('erro' in r) avisar({ erro: r.erro }); else setPrevia({ nome: i.nome, url: r.url }) })}><Play className="h-3.5 w-3.5" aria-hidden />Prévia</Button>}
                  {i.status === 'erro' && i.origem === 'drive' && <Button size="sm" variant="ghost" disabled={pendente} onClick={() => iniciar(async () => void avisar(await tentarDeNovoAcao(i.id), true))}>Tentar de novo</Button>}
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
      {destinando && <DestinoDoVideo key={destinando.id} aberto aoFechar={() => setDestinando(null)} itemId={destinando.id} nome={destinando.nome} arvore={arvore} atual={destinando.destino} />}
      <Dialog open={!!lendo} onOpenChange={(a) => !a && setLendo(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>Transcrição do áudio</DialogTitle><DialogDescription className="truncate">{lendo?.nome}</DialogDescription></DialogHeader>
          <p className="whitespace-pre-wrap text-muted">{lendo?.texto || 'Não encontrei fala neste vídeo.'}</p>
        </DialogContent>
      </Dialog>
      <Dialog open={!!previa} onOpenChange={(a) => !a && setPrevia(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader><DialogTitle>Prévia</DialogTitle><DialogDescription className="truncate">{previa?.nome}</DialogDescription></DialogHeader>
          {previa && <video src={previa.url} controls autoPlay playsInline preload="metadata" className="max-h-[70vh] w-full rounded bg-black" />}
        </DialogContent>
      </Dialog>
    </section>
  )
}
