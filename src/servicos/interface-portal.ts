import 'server-only'
import { documentoParaHtml } from '@/dominio/documento-html'
import { arvoreDePaginas } from '@/dominio/documentos'
import { criarClienteAdmin } from '@/infra/supabase/admin'
import { buscarDocumento, buscarPagina } from './documentos'
import { conteudoAtual } from './documentos-yjs'
import { documentosDoCliente, postsDoCliente, type PostPortal } from './portal-conteudo'

/** O que o cliente vê: só a empresa dele, os posts que já foram enviados a ele e os documentos liberados. */
export type DocPortal = { id: string; titulo: string; atualizadoEm: string; paginas: { id: string; titulo: string; html: string }[] }
export type ClientePortal = { id: string; nome: string; cor: string; posts: PostPortal[]; docs: DocPortal[] }

/** Clientes ativos ligados à conta de quem entrou. */
export async function clientesDaConta(usuarioId: string): Promise<string[]> {
  const { data, error } = await criarClienteAdmin().from('client_users').select('client_id, clients!inner(status)').eq('user_id', usuarioId).neq('clients.status', 'encerrado')
  if (error) throw error
  return data.map((v) => v.client_id)
}

/** `clienteId` já vem conferido por quem chama (link ou conta), nunca da tela. */
export async function carregarCliente(clienteId: string): Promise<ClientePortal | null> {
  const admin = criarClienteAdmin()
  const { data: c, error } = await admin.from('clients').select('id, name, color').eq('id', clienteId).neq('status', 'encerrado').maybeSingle()
  if (error) throw error
  if (!c) return null
  const [posts, lista] = await Promise.all([postsDoCliente(clienteId, 'todas'), documentosDoCliente(clienteId)])
  const docs = await Promise.all(lista.map(async (d): Promise<DocPortal> => {
    const paginas = arvoreDePaginas((await buscarDocumento(admin, d.id))?.paginas ?? [])
    const textos = await Promise.all(paginas.map(async (p) => { const pg = await buscarPagina(admin, p.id); return { id: p.id, titulo: p.titulo || 'Sem título', html: pg ? documentoParaHtml(conteudoAtual(pg)) : '' } }))
    return { ...d, paginas: textos }
  }))
  return { id: c.id, nome: c.name, cor: c.color, posts, docs }
}
