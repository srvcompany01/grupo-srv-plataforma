'use client'

import { Download, FileText } from 'lucide-react'
import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/componentes/ui/dialog'
import type { AnexoComentario } from '@/servicos/comentarios'

export function tamanhoLegivel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

export function ListaAnexos({ anexos }: { anexos: AnexoComentario[] }) {
  const [ampliado, setAmpliado] = useState<AnexoComentario | null>(null)
  if (anexos.length === 0) return null
  return (
    <div className="mt-1.5 flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-1.5 empty:hidden">
        {anexos
          .filter((a) => a.tipo === 'arquivo' && a.mime.startsWith('image/'))
          .map((a) => (
            <button key={a.id} type="button" onClick={() => setAmpliado(a)} aria-label={`Ampliar ${a.nome}`} className="cursor-zoom-in">
              {/* URL assinada do R2: next/image exigiria configurar o domínio. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img loading="lazy" decoding="async" src={a.url} alt={a.nome} className="block max-h-40 max-w-full rounded-lg object-cover sm:max-w-75" />
            </button>
          ))}
      </div>
      {anexos.map((a) => {
        if (a.tipo === 'audio') {
          return (
            <audio key={a.id} controls preload="metadata" src={a.url} aria-label={a.nome} className="max-w-full rounded-lg">
              <track kind="captions" />
            </audio>
          )
        }
        if (a.tipo === 'video') {
          return (
            <video key={a.id} controls preload="metadata" src={a.url} aria-label={a.nome} className="max-w-full rounded-lg">
              <track kind="captions" />
            </video>
          )
        }
        if (a.mime.startsWith('image/')) return null
        return (
          <a key={a.id} href={a.url} download={a.nome} target="_blank" rel="noreferrer" className="flex min-h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 hover:bg-hover">
            <FileText size={15} aria-hidden="true" className="text-muted" />
            <span className="min-w-0 flex-1 truncate">{a.nome}</span>
            <span className="text-xs text-faint">{tamanhoLegivel(a.tamanho)}</span>
            <Download size={15} aria-hidden="true" className="text-muted" />
          </a>
        )
      })}
      <Dialog open={!!ampliado} onOpenChange={(aberto) => !aberto && setAmpliado(null)}>
        <DialogContent>
          <DialogTitle className="sr-only">{ampliado?.nome}</DialogTitle>
          <DialogDescription className="sr-only">Imagem ampliada</DialogDescription>
          {ampliado && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ampliado.url} alt={ampliado.nome} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
