'use client'

import { FileText, Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { Button, IconButton } from '@/components/ui/button'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { criarPaginaAcao, excluirPaginaAcao } from '@/acoes/documentos'
import { avisar } from '@/componentes/tarefas/avisar'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { arvoreDePaginas, type PaginaDocumento } from '@/dominio/documentos'

/** Páginas do documento em árvore (como no ClickUp): "+" cria subpágina, "Adicionar página" cria na raiz. */
export function ArvorePaginas({ documentoId, paginas, atualId, podeEditar }: { documentoId: string; paginas: PaginaDocumento[]; atualId: string; podeEditar: boolean }) {
  const router = useRouter()
  const confirmar = useConfirmar()
  const [, iniciar] = useTransition()
  const itens = arvoreDePaginas(paginas)
  const atual = paginas.find((p) => p.id === atualId)

  const criar = (paiId: string | null) =>
    iniciar(async () => {
      const r = await criarPaginaAcao(documentoId, paiId)
      if (avisar(r) && r?.id) router.push(`/documentos/${documentoId}?p=${r.id}`)
    })

  const excluir = async (p: PaginaDocumento) => {
    if (!(await confirmar({ titulo: `Excluir "${p.titulo || 'Sem título'}"?`, descricao: 'A página e as subpáginas dela são apagadas.', confirmar: 'Excluir', perigo: true }))) return
    iniciar(async () => {
      if (!avisar(await excluirPaginaAcao(p.id), true)) return
      if (p.id === atualId) router.push(`/documentos/${documentoId}`)
      else router.refresh()
    })
  }

  return (
    <nav className="max-h-56 w-full shrink-0 overflow-y-auto rounded-xl border border-line bg-surface md:max-h-none md:w-52" aria-label="Páginas do documento">
      <header className="flex min-h-10 items-center border-b border-line px-3"><h3 className="flex-1 font-semibold">Subpáginas</h3>{podeEditar && <IconButton icon={Plus} label="Nova subpágina" onClick={() => criar(null)} />}</header>
      <div className="p-2">
      {itens.map((p) => (
        <div key={p.id} className={`group flex min-h-8 items-center rounded-lg ${p.id === atualId ? 'bg-tint font-semibold text-tint-ink' : 'hover:bg-hover'}`} style={{ paddingLeft: 4 + p.nivel * 14 }}>
          <Link href={`/documentos/${documentoId}?p=${p.id}`} className="flex min-w-0 flex-1 items-center gap-2 py-1.5 pr-1">
            <FileText className="size-3.5 shrink-0" />
            <span className="truncate">{p.titulo || 'Sem título'}</span>
          </Link>
          {podeEditar && (
            <span className="mr-1 hidden items-center gap-0.5 group-hover:flex">
              <button type="button" title="Adicionar subpágina" aria-label="Adicionar subpágina" onClick={() => criar(p.id)} className="botao botao-fantasma botao-icone botao-mini"><Plus className="h-3 w-3" /></button>
              {paginas.length > 1 && <button type="button" title="Excluir página" aria-label="Excluir página" onClick={() => excluir(p)} className="botao botao-fantasma botao-icone botao-mini"><Trash2 className="h-3 w-3" /></button>}
            </span>
          )}
        </div>
      ))}
      {podeEditar && <Button size="sm" variant="ghost" icon={Plus} className="mt-2" onClick={() => criar(atualId)}>Subpágina dentro desta</Button>}
      {podeEditar && paginas.length > 1 && atual && <Button size="sm" variant="ghost" icon={Trash2} onClick={() => excluir(atual)}>Excluir subpágina</Button>}
      </div>
    </nav>
  )
}
