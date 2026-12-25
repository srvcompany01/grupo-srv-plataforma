import { FileText, Lock, Users } from 'lucide-react'
import Link from 'next/link'
import { ROTULO_VISIBILIDADE, type ResumoDocumento } from '@/dominio/documentos'
import { DesvincularDocumento, VincularExistente } from './VincularExistente'
import { NovoDocumentoDialog } from './NovoDocumentoDialog'
import { Cartao, Etiqueta, EtiquetaCliente, Vazio } from '@/componentes/ui/blocos'

const dia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })

/** Visualização "Documentos" de uma lista: os documentos ligados a ela (criados aqui ou vinculados). */
export function VisaoDocumentos({ listaId, docs, candidatos, clientes, clienteDaLista }: { listaId: string; docs: ResumoDocumento[]; candidatos: { id: string; titulo: string; donoNome: string }[]; clientes: { id: string; nome: string }[]; clienteDaLista: string | null }) {
  return (
    <Cartao titulo="Documentos da lista" acao={<span className="flex items-center gap-1.5"><VincularExistente listaId={listaId} candidatos={candidatos} /><NovoDocumentoDialog listaId={listaId} clientes={clientes} clienteInicial={clienteDaLista} compacto /></span>}>
      {docs.length === 0 ? <Vazio icone={FileText} titulo="Nenhum documento nesta lista" texto="Crie um documento novo ou vincule um que já existe. Todos aparecem também em Documentos." /> : (
        <ul className="-my-3 divide-y divide-line">
          {docs.map((d) => {
            const Icone = d.visibilidade === 'team' ? Users : Lock
            return (
              <li key={d.id} className="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1 py-1.5">
                <FileText size={15} aria-hidden="true" className="shrink-0 text-muted" />
                <Link href={`/documentos/${d.id}`} className="min-w-0 flex-1 basis-40 truncate hover:text-link hover:underline">{d.titulo}</Link>
                {d.clienteNome && <EtiquetaCliente nome={d.clienteVisivel ? `${d.clienteNome} (vê)` : d.clienteNome} />}
                <Etiqueta icone={Icone}>{ROTULO_VISIBILIDADE[d.visibilidade]}</Etiqueta>
                <span className="text-xs text-faint">{d.donoNome} · {dia.format(new Date(d.atualizadoEm))}</span>
                <DesvincularDocumento listaId={listaId} documentoId={d.id} />
              </li>
            )
          })}
        </ul>
      )}
    </Cartao>
  )
}
