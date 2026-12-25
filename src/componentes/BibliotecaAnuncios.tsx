import { ExternalLink, Megaphone } from 'lucide-react'
import { urlBibliotecaAnuncios } from '@/dominio/biblioteca-anuncios'

/** Cartão com o link público dos anúncios ativos do cliente na Biblioteca do Meta (abre em outra aba). */
export function BibliotecaAnuncios({ paginaId, semPagina }: { paginaId: string | null; semPagina?: string }) {
  if (!paginaId && !semPagina) return null
  return (
    <div className="flex flex-wrap items-center gap-3 self-start rounded-xl border border-line bg-surface p-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-subtle text-muted"><Megaphone size={18} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-semibold">Anúncios no Meta</p>
        <p className="text-xs text-muted">{paginaId ? 'Todos os anúncios ativos no Facebook e no Instagram, na Biblioteca de Anúncios (pública).' : semPagina}</p>
      </div>
      {paginaId && <a href={urlBibliotecaAnuncios(paginaId)} target="_blank" rel="noreferrer" className="botao">Ver anúncios ativos <ExternalLink aria-hidden="true" /></a>}
    </div>
  )
}
