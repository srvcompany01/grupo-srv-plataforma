import { PilulaStatus } from '@/componentes/ui/blocos'
import type { IconeStatusInfo } from '@/dominio/status-icone'

/** Título de um grupo: a pílula do status quando o grupo é um status; nos demais (prioridade, mês, cliente…), ponto na cor do grupo e o nome. */
export function EtiquetaGrupo({ nome, cor, icone, contagem }: { nome: string; cor: string; icone?: IconeStatusInfo; contagem?: number }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      {icone ? <PilulaStatus nome={nome} cor={cor} categoria={icone.categoria} /> : (
        <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: cor }} /><span className="truncate">{nome}</span>
        </span>
      )}
      {contagem !== undefined && <span className="text-xs text-faint">{contagem}</span>}
    </span>
  )
}
