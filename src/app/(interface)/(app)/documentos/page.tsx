import { FileText, Lock, Users } from 'lucide-react'
import Link from 'next/link'
import { EstrelaDocumento } from '@/componentes/documentos/EstrelaDocumento'
import { NovoDocumentoDialog } from '@/componentes/documentos/NovoDocumentoDialog'
import { ABAS_DOCUMENTOS, ROTULO_ABA, ROTULO_VISIBILIDADE, filtrarDocumentos, lerAba, type ResumoDocumento } from '@/dominio/documentos'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes } from '@/servicos/clientes-plataforma'
import { listarDocumentos } from '@/servicos/documentos'
import { NomeCliente } from '@/componentes/NomeCliente'
import { SearchInput } from '@/components/ui/field'
import { Card, EmptyState } from '@/components/ui/states'

const dia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
const textoParam = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''

function IconeAcesso({ d }: { d: ResumoDocumento }) {
  const Icone = d.visibilidade === 'team' ? Users : Lock
  return <span title={ROTULO_VISIBILIDADE[d.visibilidade]}><Icone className="size-3.5 text-faint" /></span>
}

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
        <form className="w-64 max-sm:w-full" action="/documentos">
          {aba !== 'todos' && <input type="hidden" name="aba" value={aba} />}
          {cliente && <input type="hidden" name="cliente" value={cliente} />}
          <SearchInput name="busca" defaultValue={busca} aria-label="Buscar documento, lista ou cliente" placeholder="Buscar documento, lista ou cliente…" />
        </form>
        <span className="ml-auto">
          <NovoDocumentoDialog key={sp.novo === '1' ? 'novo' : 'lista'} clientes={clientes.map((c) => ({ id: c.id, nome: c.nome }))} clienteInicial={cliente || null} abertoInicial={sp.novo === '1'} />
        </span>
      </div>
      <main>
        {docs.length === 0 ? (
          <Card>
            <EmptyState title="Nada por aqui" text={busca ? 'Nenhum documento encontrado.' : aba === 'favoritos' ? 'Marque um documento com estrela para ele aparecer aqui.' : 'Nenhum documento ainda. Crie o primeiro em "Novo documento".'} />
          </Card>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  <th className="h-9 w-10 px-2" />
                  <th className="h-9 px-3 font-medium">Nome</th>
                  <th className="h-9 px-3 font-medium">Localização</th>
                  <th className="h-9 px-3 font-medium">Cliente</th>
                  <th className="h-9 px-3 font-medium">Dono</th>
                  <th className="h-9 px-3 font-medium">Atualizado</th>
                  <th className="h-9 px-3 font-medium">Visto</th>
                  <th className="h-9 w-10 px-3" />
                </tr>
              </thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id} className="border-b border-line last:border-0 hover:bg-hover">
                    <td className="h-10 px-2 py-1"><EstrelaDocumento id={d.id} favorito={d.favorito} /></td>
                    <td className="h-10 px-3 py-1">
                      <Link href={`/documentos/${d.id}`} className="flex items-center gap-2 font-medium hover:text-link hover:underline">
                        <FileText className="size-[15px] shrink-0 text-faint" aria-hidden="true" /> <span className="truncate">{d.titulo}</span>
                        {d.wiki && <span className="inline-flex h-5 items-center rounded-md bg-warn-bg px-1.5 text-xs font-medium text-warn">Wiki</span>}
                      </Link>
                    </td>
                    <td className="h-10 px-3 py-1">
                      <div className="flex flex-wrap gap-1">
                        {d.listas.length === 0 && <span className="text-faint">—</span>}
                        {d.listas.map((l) => <Link key={l.id} href={`/listas/${l.id}?visao=documentos`} className="inline-flex h-5 items-center rounded-md bg-subtle px-1.5 text-xs font-medium text-muted hover:text-link">{l.nome}</Link>)}
                      </div>
                    </td>
                    <td className="h-10 px-3 py-1">{d.clienteNome ? <NomeCliente nome={d.clienteNome} /> : '—'}{d.clienteVisivel && <span className="ml-1 text-xs text-link" title="O cliente vê este documento">· visível</span>}</td>
                    <td className="h-10 px-3 py-1">{d.donoNome}</td>
                    <td className="h-10 px-3 py-1 tabular-nums">{dia.format(new Date(d.atualizadoEm))}</td>
                    <td className="h-10 px-3 py-1 tabular-nums">{d.visualizadoEm ? dia.format(new Date(d.visualizadoEm)) : '—'}</td>
                    <td className="h-10 px-3 py-1"><IconeAcesso d={d} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  )
}
