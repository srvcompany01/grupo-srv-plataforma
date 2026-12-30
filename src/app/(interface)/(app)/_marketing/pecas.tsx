// Peças do desenho novo: cartão de número com minigráfico e a logo redonda de cada rede.
import { NetLogo } from '@/components/blocks'
import { LogoRede } from '@/componentes/redes/LogoRede'
import type { SlugRede } from '@/dominio/redes-sociais'
import { cn } from '@/lib/cn'
import './estilo-novo.css'

export type Rede = SlugRede | 'facebook' | 'google' | 'google-ads'
export function Logo({ rede, tamanho = 24 }: { rede: Rede; tamanho?: number }) {
  return (
    <span aria-hidden className="inline-flex shrink-0 overflow-hidden rounded-full ring-1 ring-line [&>*]:!rounded-full" style={{ width: tamanho, height: tamanho }}>
      {rede === 'facebook' ? <NetLogo name="Facebook" size={tamanho} /> : rede === 'google' ? <NetLogo name="Google" size={tamanho} /> : rede === 'google-ads' ? <NetLogo name="Google Ads" size={tamanho} /> : <LogoRede slug={rede} tamanho={tamanho} />}
    </span>
  )
}

export type CartaoDeNumero = { rotulo: string; valor: string; delta?: string; bom?: boolean; extra?: string; serie?: number[] | null; cor?: string; destaque?: boolean }

function Mini({ serie, cor }: { serie: number[]; cor: string }) {
  const max = Math.max(...serie, 1), min = Math.min(...serie, 0)
  const linha = 'M' + serie.map((v, i) => `${((i * 200) / (serie.length - 1)).toFixed(1)} ${(46 - ((v - min) / (max - min || 1)) * 40).toFixed(1)}`).join(' L')
  return (
    <svg aria-hidden width="100%" height="48" viewBox="0 0 200 50" preserveAspectRatio="none" className="mt-auto block">
      <path d={`${linha} L200 50 L0 50 Z`} fill={cor} fillOpacity="0.12" />
      <path d={linha} fill="none" stroke={cor} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function CartoesNumero({ itens, minimo = '11rem' }: { itens: CartaoDeNumero[]; minimo?: string }) {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${minimo}, 100%), 1fr))` }}>
      {itens.map((n) => (
        <div key={n.rotulo} className={cn('flex min-w-0 flex-col overflow-hidden rounded-3xl shadow-[0_10px_30px_rgb(20_20_35/0.07)]', n.destaque ? 'bg-action text-white' : 'bg-surface')}>
          <div className="flex flex-col gap-1 px-4 pb-3 pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className={cn('truncate text-xs', !n.destaque && 'text-muted')}>{n.rotulo}</span>
              {n.delta && <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold', n.bom ? 'bg-ok-bg text-ok' : 'bg-bad-bg text-bad')}>{n.delta}</span>}
            </div>
            <strong className="text-3xl font-bold tabular-nums tracking-tight">{n.valor}</strong>
            {n.extra && <span className={cn('text-xs', !n.destaque && 'text-muted')}>{n.extra}</span>}
          </div>
          {n.serie && n.serie.length > 1 && <Mini serie={n.serie} cor={n.destaque ? '#ffffff' : n.cor ?? 'var(--action)'} />}
        </div>
      ))}
    </div>
  )
}
