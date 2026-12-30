'use client'

import { FileText, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { excluirDocumentoAcao } from '@/acoes/documentos'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { EstrelaDocumento } from '@/componentes/documentos/EstrelaDocumento'
import { NomeCliente } from '@/componentes/NomeCliente'
import { avisar } from '@/componentes/tarefas/avisar'
import { Table } from '@/components/blocks'
import { Badge } from '@/components/ui/badge'
import { IconButton } from '@/components/ui/button'
import { ROTULO_VISIBILIDADE, type ResumoDocumento } from '@/dominio/documentos'

const dia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'America/Belem' })

export function TabelaDocumentos({ docs, euId, vazio }: { docs: ResumoDocumento[]; euId: string; vazio: string }) {
  const router = useRouter()
  const confirmar = useConfirmar()
  const [pendente, iniciar] = useTransition()
  const excluir = async (d: ResumoDocumento) => {
    if (!(await confirmar({ titulo: `Excluir "${d.titulo}"?`, descricao: 'O documento e todas as páginas são apagados para sempre.', confirmar: 'Excluir', perigo: true }))) return
    iniciar(async () => { if (avisar(await excluirDocumentoAcao(d.id), true)) router.refresh() })
  }
  return (
    <Table label="Documentos" rows={docs} empty={vazio} onOpen={(d) => router.push(`/documentos/${d.id}`)}
      columns={[
        { id: 'f', name: '', label: 'Favorito', width: '3rem', render: (d) => <EstrelaDocumento id={d.id} favorito={d.favorito} /> },
        { id: 'titulo', name: 'Título', sort: (d) => d.titulo, render: (d) => <span className="flex items-center gap-2"><FileText size={15} aria-hidden />{d.titulo}{d.wiki ? <Badge tone="warn">Wiki</Badge> : null}</span> },
        { id: 'l', name: 'Localização', render: (d) => (d.listas.length ? <span className="flex flex-wrap gap-1">{d.listas.map((l) => <Link key={l.id} href={`/listas/${l.id}?visao=documentos`}><Badge>{l.nome}</Badge></Link>)}</span> : '—') },
        { id: 'd', name: 'Dono', sort: (d) => d.donoNome, render: (d) => d.donoNome },
        { id: 'vi', name: 'Visto', render: (d) => (d.visualizadoEm ? dia.format(new Date(d.visualizadoEm)) : '—') },
        { id: 'ac', name: 'Acesso', render: (d) => ROTULO_VISIBILIDADE[d.visibilidade] },
        { id: 'c', name: 'Cliente', render: (d) => <>{d.clienteNome ? <NomeCliente nome={d.clienteNome} /> : 'Interno'}{d.clienteVisivel && <span className="ml-1 text-xs text-link" title="O cliente vê este documento">· visível</span>}</> },
        { id: 'u', name: 'Atualizado', sort: (d) => d.atualizadoEm, render: (d) => dia.format(new Date(d.atualizadoEm)) },
        { id: 'x', name: 'Ações', align: 'right', render: (d) => (d.donoId === euId ? <IconButton icon={Trash2} label={`Excluir ${d.titulo}`} disabled={pendente} onClick={() => excluir(d)} /> : null) },
      ]} />
  )
}
