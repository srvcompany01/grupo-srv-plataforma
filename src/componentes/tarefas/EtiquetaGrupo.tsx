import { textoSobreCor, type IconeStatusInfo } from '@/dominio/status-icone'

/**
 * Título de um grupo (status, prioridade, mês, cliente…): pílula compacta, em maiúsculas, na cor do grupo.
 * "A fazer" usa o estilo claro com aro tracejado; as demais cores são cheias, com texto branco ou escuro conforme a cor.
 */
export function EtiquetaGrupo({ nome, cor, icone, contagem }: { nome: string; cor: string; icone?: IconeStatusInfo; contagem?: number }) {
  const claro = icone?.categoria === 'todo'
  return (
    <span>
      <span
        className="etiqueta-grupo"
        data-claro={claro || undefined}
        style={claro ? undefined : { background: cor, color: textoSobreCor(cor) }}
      >
        <span className="etiqueta-grupo-aro" aria-hidden="true" />
        <span>{nome}</span>
      </span>
      {contagem !== undefined && <span className="etiqueta-grupo-n">{contagem}</span>}
    </span>
  )
}
