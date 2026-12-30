import Link from 'next/link'
import { NovoDocumentoDialog } from '@/componentes/documentos/NovoDocumentoDialog'
import { ABAS_DOCUMENTOS, ROTULO_ABA, filtrarDocumentos, lerAba } from '@/dominio/documentos'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes } from '@/servicos/clientes-plataforma'
import { listarDocumentos } from '@/servicos/documentos'
import { SearchInput } from '@/components/ui/field'
import { ClientSelect } from '@/components/shell/ClientSelect'
import { TabelaDocumentos } from './TabelaDocumentos'

const textoParam = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''

export default async function PaginaDocumentos({ searchParams }: PageProps<'/documentos'>) {
  const sp = await searchParams
  const eu = await exigirEquipe()
  const aba = lerAba(textoParam(sp.aba))
  const busca = textoParam(sp.busca).slice(0, 100)
  const sb = await criarClienteServidor()
  const [todos, clientes] = await Promise.all([listarDocumentos(sb), listarClientes(sb)])
  // O cliente vem da caixa seletora do topo (?cliente=).
  const cliente = textoParam(sp.cliente)
  const docs = filtrarDocumentos(todos, aba, eu.id, busca).filter((d) => !cliente || !d.clienteId || d.clienteId === cliente)
  const href = (a: string) => {
    const q = new URLSearchParams({ ...(a === 'todos' ? {} : { aba: a }), ...(busca && a === aba ? { busca } : {}), ...(cliente ? { cliente } : {}) })
    return q.size ? `/documentos?${q}` : '/documentos'
  }

  return (
    <div className="page-shell flex flex-col gap-3">
      <nav className="flex gap-1 overflow-x-auto border-b border-line" aria-label="Filtro de documentos">
        {ABAS_DOCUMENTOS.map((a) => (
          <Link key={a} href={href(a)} aria-current={a === aba ? 'page' : undefined} className={`flex h-9 shrink-0 items-center border-b-2 px-2.5 font-medium ${a === aba ? 'border-action text-ink' : 'border-transparent text-muted hover:text-ink'}`}>
            {ROTULO_ABA[a]}
          </Link>
        ))}
      </nav>
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-64 max-sm:w-full"><ClientSelect /></span>
        <form className="w-56 max-sm:w-full" action="/documentos">
          {aba !== 'todos' && <input type="hidden" name="aba" value={aba} />}
          {cliente && <input type="hidden" name="cliente" value={cliente} />}
          <SearchInput name="busca" defaultValue={busca} aria-label="Buscar documento, lista ou cliente" placeholder="Buscar documento, lista ou cliente…" />
        </form>
        <span className="ml-auto">
          <NovoDocumentoDialog key={sp.novo === '1' ? 'novo' : 'lista'} clientes={clientes.map((c) => ({ id: c.id, nome: c.nome }))} clienteInicial={cliente || null} abertoInicial={sp.novo === '1'} />
        </span>
      </div>
      <main>
        <TabelaDocumentos docs={docs} euId={eu.id} vazio={busca ? 'Nenhum documento encontrado.' : aba === 'favoritos' ? 'Marque um documento com estrela para ele aparecer aqui.' : 'Nenhum documento ainda. Crie o primeiro em "Novo documento".'} />
      </main>
    </div>
  )
}
