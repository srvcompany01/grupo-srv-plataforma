'use client'

import { Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type ReactNode } from 'react'
import { excluirPostAcao } from '@/acoes/editor-blog'
import { ImportarArtigo } from '@/componentes/blog/ImportarArtigo'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { avisar } from '@/componentes/tarefas/avisar'
import { Table, Toolbar } from '@/components/blocks'
import { Badge } from '@/components/ui/badge'
import { Button, IconButton } from '@/components/ui/button'
import { Tabs } from '@/components/ui/tabs'

export type LinhaArtigo = { id: string; titulo: string; detalhe: string; atrasada: boolean; categoria: { nome: string; cor: string } | null; situacao: string; data: string; ordem: string; visitas: number; leitura: string; taxa: string }
const link = 'inline-flex h-8 items-center rounded-lg border border-line-strong bg-surface px-3 font-medium hover:bg-hover max-md:min-h-10'

/** As seções ficam montadas: o que foi digitado num formulário não se perde ao trocar de aba. */
export function TelaBlog({ linhas, resumo, autores, marca, news }: { linhas: LinhaArtigo[]; resumo: string; autores: ReactNode; marca: ReactNode; news: ReactNode }) {
  const router = useRouter()
  const confirmar = useConfirmar()
  const [pendente, iniciar] = useTransition()
  const [aba, setAba] = useState('artigos')
  const excluir = async (a: LinhaArtigo) => {
    if (!(await confirmar({ titulo: `Excluir "${a.titulo}"?`, descricao: 'Apaga o artigo de vez, com as métricas de leitura.', confirmar: 'Excluir', perigo: true }))) return
    iniciar(async () => { if (avisar(await excluirPostAcao(a.id), true)) router.refresh() })
  }
  return (
    <div className="flex flex-col gap-3">
      <Toolbar>
        <a href="/blog" target="_blank" rel="noreferrer" className={link}>Ver blog público</a>
        <ImportarArtigo />
        <a href="/editor-blog/modelo-artigo.docx" className="px-2 font-medium text-muted hover:text-ink">Baixar modelo</a>
        <Button variant="primary" icon={Plus} className="ml-auto" onClick={() => router.push('/editor-blog/novo')}>Novo artigo</Button>
      </Toolbar>
      <Tabs label="Seções do blog" value={aba} onChange={setAba} items={[{ id: 'artigos', name: 'Artigos' }, { id: 'autores', name: 'Autores' }, { id: 'marca', name: 'Contexto da marca' }, { id: 'news', name: 'Newsletter' }]} />
      <div hidden={aba !== 'artigos'} className="flex flex-col gap-2">
        <Table label="Artigos" rows={linhas} onOpen={(a) => router.push(`/editor-blog/${a.id}`)} empty="Nenhum artigo ainda. Comece pelo guia completo de cada categoria (o “pilar”)."
          columns={[
            { id: 't', name: 'Título', sort: (a) => a.titulo, render: (a) => <span className="block text-left"><Link href={`/editor-blog/${a.id}`} onClick={(e) => e.stopPropagation()} className="block">{a.titulo}</Link><span className="block text-xs font-normal text-faint">{a.detalhe}</span>{a.atrasada ? <Badge tone="warn">Hora de revisar o conteúdo</Badge> : null}</span> },
            { id: 'c', name: 'Categoria', render: (a) => (a.categoria ? <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: a.categoria.cor }} />{a.categoria.nome}</span> : '—') },
            { id: 's', name: 'Situação', sort: (a) => a.situacao, render: (a) => <Badge tone={a.situacao === 'Publicado' ? 'ok' : a.situacao === 'Rascunho' ? 'neutral' : 'info'}>{a.situacao}</Badge> },
            { id: 'd', name: 'Data', sort: (a) => a.ordem, render: (a) => a.data },
            { id: 'vi', name: 'Visitas', align: 'right', sort: (a) => a.visitas, render: (a) => a.visitas.toLocaleString('pt-BR') },
            { id: 'le', name: 'Leitura 50%', align: 'right', render: (a) => a.leitura },
            { id: 'ct', name: 'Taxa do CTA', align: 'right', render: (a) => a.taxa },
            { id: 'x', name: 'Ações', align: 'right', render: (a) => <IconButton icon={Trash2} label={`Excluir ${a.titulo}`} disabled={pendente || a.situacao === 'Publicado' || a.situacao === 'Agendado'} onClick={() => excluir(a)} /> },
          ]} />
        <p className="text-xs text-muted">{resumo}</p>
      </div>
      <div hidden={aba !== 'autores'}>{autores}</div>
      <div hidden={aba !== 'marca'}>{marca}</div>
      <div hidden={aba !== 'news'}>{news}</div>
    </div>
  )
}
