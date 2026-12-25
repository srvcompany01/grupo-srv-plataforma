import { Bookmark, Heart, MessageCircle, Send } from 'lucide-react'
import { LogoRede } from '@/componentes/redes/LogoRede'
import type { MidiaDoPost } from '@/servicos/conteudo'

/** Como o post aparece na rede. Sem mídia, o quadro usa a cor do cliente e o título da tarefa. */
export function PreviaPost({ cliente, formato, titulo, legenda, hashtags, midia, previsto }: {
  cliente: { nome: string | null; cor: string | null }; formato: string; titulo: string; legenda: string; hashtags: string[]; midia?: MidiaDoPost; previsto: string | null
}) {
  return (
    <figure aria-label="Prévia do post" className="mx-auto w-full max-w-xs self-start overflow-hidden rounded-xl border border-line bg-surface">
      <figcaption className="flex items-center gap-2 px-2.5 py-2">
        <LogoRede slug="instagram" tamanho={24} /><span className="min-w-0 flex-1 truncate font-semibold">{cliente.nome ?? 'Sem cliente'}</span><span className="text-xs text-faint">{formato}</span>
      </figcaption>
      {midia?.tipo === 'video' ? (
        <video src={midia.url} controls preload="metadata" aria-label={midia.nome} className="aspect-square w-full bg-black object-contain" />
      ) : midia ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2
        <img loading="lazy" decoding="async" src={midia.url} alt={midia.nome} className="aspect-square w-full object-cover" />
      ) : (
        <div className="flex aspect-square items-end p-4 text-[#fff]" style={{ background: `linear-gradient(150deg, ${cliente.cor ?? '#d9246d'}, #1c1d22 120%)` }}><p className="text-xl font-semibold leading-tight wrap-anywhere">{titulo}</p></div>
      )}
      <div aria-hidden="true" className="flex gap-3 px-2.5 pt-2 text-muted"><Heart size={18} /><MessageCircle size={18} /><Send size={18} /><Bookmark size={18} className="ml-auto" /></div>
      <div className="px-2.5 pb-3 pt-1.5">
        {legenda ? <p className="whitespace-pre-wrap wrap-anywhere">{legenda}</p> : <p className="text-faint">Sem legenda ainda.</p>}
        {hashtags.length > 0 && <p className="mt-1 text-link wrap-anywhere">{hashtags.join(' ')}</p>}
        {previsto && <p className="mt-1 text-xs text-faint">{previsto}</p>}
      </div>
    </figure>
  )
}
