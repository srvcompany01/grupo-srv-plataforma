'use client'
// Publicações do período em cartões grandes; no carrossel, as setas passam todas as imagens.
import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { Logo } from './pecas'
import { CAIXA } from './relatorio-pecas'
import { cn } from '@/lib/cn'

export type Publicacao = { id: string; titulo: string; detalhe: string; link: string; imagens: string[]; video: boolean; numeros: [string, string][] }

const SETA = 'absolute top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow-md hover:bg-white max-md:size-11'

function Midia({ p }: { p: Publicacao }) {
  const [atual, setAtual] = useState(0)
  const total = p.imagens.length
  const passar = (e: MouseEvent<HTMLButtonElement>, passo: number) => {
    const trilho = e.currentTarget.parentElement?.querySelector<HTMLElement>('[data-trilho]')
    if (trilho) trilho.scrollTo({ left: ((atual + passo + total) % total) * trilho.clientWidth, behavior: 'smooth' })
  }
  return (
    <div className="relative">
      <div data-trilho onScroll={(e) => setAtual(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="flex aspect-[4/5] snap-x snap-mandatory overflow-x-auto rounded-2xl bg-subtle [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(total ? p.imagens : [null]).map((src, i) => (
          <a key={i} href={p.link} target="_blank" rel="noreferrer" aria-label={`Abrir ${p.titulo} no Instagram`} className="flex h-full w-full shrink-0 snap-center items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- imagem do CDN da Meta */}
            {src ? <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="text-xs text-muted">Sem imagem</span>}
          </a>
        ))}
      </div>
      {p.video && <span aria-hidden className="pointer-events-none absolute inset-0 m-auto flex size-12 items-center justify-center rounded-full bg-black/55 text-white"><Play size={20} fill="currentColor" /></span>}
      {total > 1 && <>
        <button type="button" data-passo="-1" aria-label="Imagem anterior" onClick={(e) => passar(e, -1)} className={cn(SETA, 'left-2')}><ChevronLeft size={18} aria-hidden /></button>
        <button type="button" data-passo="1" aria-label="Próxima imagem" onClick={(e) => passar(e, 1)} className={cn(SETA, 'right-2')}><ChevronRight size={18} aria-hidden /></button>
        <span data-contador className="absolute right-2 top-2 rounded-full bg-black/65 px-2.5 py-1 text-xs font-semibold tabular-nums text-white">{atual + 1}/{total}</span>
      </>}
    </div>
  )
}

export function Publicacoes({ posts }: { posts: Publicacao[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">Publicações com mais alcance</h2>
      <div className="grid items-start gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(19rem, 100%), 1fr))' }}>
        {posts.map((p) => (
          <article key={p.id} className={cn('mx-auto flex w-full min-w-0 max-w-md flex-col gap-3 p-3', CAIXA)}>
            <div className="flex items-center gap-2">
              <Logo rede="instagram" tamanho={28} />
              <span className="min-w-0 flex-1"><a href={p.link} target="_blank" rel="noreferrer" className="block truncate font-semibold hover:text-link">{p.titulo}</a><span className="text-xs text-muted">{p.detalhe}</span></span>
            </div>
            <Midia p={p} />
            <dl className="grid grid-cols-3 gap-1.5">
              {p.numeros.map(([rotulo, valor]) => <div key={rotulo} className="rounded-xl bg-subtle px-1.5 py-1 text-center"><dt className="truncate text-[0.6875rem] leading-tight text-muted">{rotulo}</dt><dd className="text-sm font-bold leading-tight tabular-nums">{valor}</dd></div>)}
            </dl>
          </article>
        ))}
      </div>
    </section>
  )
}
