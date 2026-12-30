// Ranking dos anúncios ativos da Meta pelo menor custo por contato, com a arte ao lado.
import { anunciosAtivos } from '@/servicos/meta-anuncios'
import type { PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { Logo } from './pecas'

const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export async function MelhoresAnuncios({ contaId, periodo }: { contaId: string; periodo: PeriodoAnuncios }) {
  const r = await anunciosAtivos(contaId, periodo)
  if ('erro' in r) return null
  const lista = r.anuncios.filter((a) => a.resultados > 0 && a.custoPorResultado !== null).sort((a, b) => a.custoPorResultado! - b.custoPorResultado!).slice(0, 5)
  if (!lista.length) return null
  const menor = lista[0].custoPorResultado!
  return (
    <section className="rounded-3xl bg-surface p-5 shadow-[0_10px_30px_rgb(20_20_35/0.07)]">
      <h3 className="mb-1 text-base font-semibold">Anúncios com menor custo por contato</h3>
      <ul className="divide-y divide-line">
        {lista.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-3 py-3">
            <span className="size-16 shrink-0 overflow-hidden rounded-2xl bg-subtle">
              {/* eslint-disable-next-line @next/next/no-img-element -- imagem do CDN da Meta */}
              {a.imagem && <img src={a.imagem} alt="" loading="lazy" className="h-full w-full object-cover" />}
            </span>
            <span className="flex min-w-52 flex-1 flex-col gap-1.5">
              <span className="flex min-w-0 items-center gap-1.5"><Logo rede="facebook" tamanho={18} /><Logo rede="instagram" tamanho={18} /><strong className="truncate">{a.titulo || a.nome}</strong></span>
              <span className="text-xs text-muted">{reais(a.gasto)} investidos · {a.resultados.toLocaleString('pt-BR')} contatos</span>
              <span className="h-2 overflow-hidden rounded-full bg-subtle"><span className="block h-full rounded-full bg-action" style={{ width: `${a.custoPorResultado ? Math.round((menor / a.custoPorResultado) * 100) : 100}%` }} /></span>
            </span>
            <span className="flex flex-col items-end"><strong className="text-xl tabular-nums">{reais(a.custoPorResultado!)}</strong><span className="text-xs text-muted">por contato</span></span>
          </li>
        ))}
      </ul>
    </section>
  )
}
