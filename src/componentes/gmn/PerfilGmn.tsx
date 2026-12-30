import { Check, ExternalLink, Minus, X } from 'lucide-react'
import { Card } from '@/components/ui/states'
import { cn } from '@/lib/cn'
import type { ItemSaude } from '@/dominio/gmn'
import type { Detalhes } from '@/servicos/places'

const n = (v: number) => v.toLocaleString('pt-BR')
export const tomNota = (nota: number) => (nota >= 80 ? 'bom' : nota >= 60 ? 'atencao' : 'ruim')
export const ROTULO_TOM = { ruim: 'Fraco', atencao: 'Razoável', bom: 'Bom' } as const
const TOM = { bom: 'bg-ok-bg text-ok', atencao: 'bg-warn-bg text-warn', ruim: 'bg-bad-bg text-bad' } as const

export const Selo = ({ nota, rotulo }: { nota: number; rotulo?: string }) => <span className={cn('inline-block rounded px-1.5 py-0.5 text-xs font-semibold', TOM[tomNota(nota)])}>{rotulo ?? `${nota}/100`}</span>

/** Lista de conferência do perfil, do pior para o melhor. */
export function ItensSaude({ itens }: { itens: ItemSaude[] }) {
  const ordem = { ruim: 0, atencao: 1, bom: 2 } as const
  return (
    <ul className="flex flex-col gap-1.5">
      {[...itens].sort((a, b) => ordem[a.tom] - ordem[b.tom] || b.peso - a.peso).map((i) => {
        const Icone = i.tom === 'bom' ? Check : i.tom === 'atencao' ? Minus : X
        return (
          <li key={i.titulo} className="flex gap-2">
            <span aria-label={ROTULO_TOM[i.tom]} role="img" className={cn('mt-0.5 flex size-4 shrink-0 items-center justify-center rounded', TOM[i.tom])}><Icone size={12} aria-hidden /></span>
            <span className="min-w-0 flex-1"><strong>{i.titulo}</strong> <span className="text-muted">· {i.detalhe}</span></span>
          </li>
        )
      })}
    </ul>
  )
}

export function Placar({ nota, itens }: { nota: number; itens: ItemSaude[] }) {
  // Item sem dados (peso 0) não entra no placar.
  const conta = (t: ItemSaude['tom']) => itens.filter((i) => i.tom === t && i.peso > 0).length
  return (
    <div className="flex flex-col gap-2">
      <div role="progressbar" aria-label="Saúde do perfil" aria-valuenow={nota} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full overflow-hidden rounded-full bg-subtle"><div className="h-full rounded-full bg-action" style={{ width: `${nota}%` }} /></div>
      <p className="flex flex-wrap items-center gap-1.5"><Selo nota={nota} rotulo={`${ROTULO_TOM[tomNota(nota)]} · ${nota}%`} />{(['ruim', 'atencao', 'bom'] as const).map((t) => <span key={t} className={cn('rounded px-1.5 py-0.5 text-xs', TOM[t])}>{conta(t)} {ROTULO_TOM[t].toLowerCase()}</span>)}</p>
    </div>
  )
}

export function CartaoLugar({ d }: { d: Detalhes }) {
  const campo = (nome: string, valor: React.ReactNode) => <div><dt className="text-xs font-medium text-muted">{nome}</dt><dd className="mt-0.5 rounded-lg border border-line bg-surface px-2.5 py-1.5">{valor}</dd></div>
  return (
    <Card title="Dados do perfil">
      {d.fotos[0] && (
        // eslint-disable-next-line @next/next/no-img-element -- foto do Google pela rota com a chave no servidor
        <img src={`/api/gmn/foto?nome=${encodeURIComponent(d.fotos[0])}`} alt={`Foto de ${d.nome}`} className="mb-3 aspect-[16/9] w-full rounded-lg object-cover" />
      )}
      <dl className="flex flex-col gap-2">
        {campo('Nome', d.nome)}
        {d.categoria && campo('Categoria', d.categoria)}
        {campo('Nota', d.nota === null ? 'Sem nota' : `★ ${n(d.nota)} (${n(d.avaliacoes)} avaliações)`)}
        {campo('Endereço', d.endereco)}
        {d.telefone && campo('Telefone', d.telefone)}
        {d.site && campo('Site', <a href={d.site} target="_blank" rel="noreferrer" className="break-all text-link hover:underline">{d.site.replace(/^https?:\/\//, '')}</a>)}
        {d.horario.length > 0 && campo('Horário', <ul>{d.horario.map((h) => <li key={h}>{h}</li>)}</ul>)}
      </dl>
      {d.mapa && <a href={d.mapa} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 font-medium text-link hover:underline">Ver no Google Maps <ExternalLink size={13} aria-hidden /></a>}
    </Card>
  )
}
