/** Selo e barra de progresso com o desenho da interface nova, só para as telas da caixa. */
export type Tom = 'neutro' | 'ok' | 'aviso' | 'perigo' | 'info'
export const TONS: Record<Tom, string> = { neutro: 'bg-subtle text-muted', ok: 'bg-ok-bg text-ok', aviso: 'bg-warn-bg text-warn', perigo: 'bg-bad-bg text-bad', info: 'bg-info-bg text-info' }
export const SELO = 'inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-xs font-medium'

export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <span role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="block h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
      <span className="block h-full rounded-full bg-action" style={{ width: `${value}%` }} />
    </span>
  )
}
