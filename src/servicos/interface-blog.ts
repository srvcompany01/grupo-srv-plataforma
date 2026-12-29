import { createHash } from 'node:crypto'
import { renderizar, slugify } from '@/dominio/blog'
import type { Supabase } from '@/infra/supabase/servidor'
import * as blog from './blog'
import { recusa, secao } from './interface-geral'

/** Blog da equipe no formato da interface nova. */
export type ArtigoCarga = { id: string; titulo: string; slug: string; resumo: string; autor: string; categoria: string; palavraChave: string; status: blog.StatusPost; publicadoEm: string | null; visto: string; capa: string | null; html: string }
export type AutorCarga = { id: string; nome: string; cargo: string; bio: string; links: string[] }
export type BlogEquipe = { artigos: ArtigoCarga[]; autores: AutorCarga[]; categorias: string[] }
export type MudancaArtigo = { titulo: string; slug: string; resumo: string; autor: string; categoria: string; palavraChave: string; conteudo?: string; capa?: string | null; visto?: string }

/** Marca do que está guardado, para não salvar por cima da mudança de outra pessoa. */
const marca = (p: blog.PostEquipe) => createHash('sha256').update(JSON.stringify([p.titulo, p.slug, p.resumo, p.palavraChave, p.conteudo, p.capaChave, p.categoriaId, p.autorId, p.status, p.publicadoEmBruto])).digest('hex').slice(0, 20)

const paraCarga = (p: blog.PostEquipe): ArtigoCarga => ({
  id: p.id, titulo: p.titulo, slug: p.slug, resumo: p.resumo, autor: p.autor?.nome ?? '', categoria: p.categoria?.nome ?? '', palavraChave: p.palavraChave, status: p.status,
  publicadoEm: p.publicadoEmBruto, visto: marca(p), capa: p.capa, html: renderizar(p.conteudo),
})

export async function lerArtigo(sb: Supabase, id: string): Promise<ArtigoCarga | null> {
  const p = await blog.postDaEquipe(sb, id)
  return p && paraCarga(p)
}

export const carregarBlogDaEquipe = (sb: Supabase): Promise<BlogEquipe | null> => secao('blog', async () => {
  const [posts, autores, categorias] = await Promise.all([blog.postsDaEquipe(sb), blog.autores(sb), blog.categorias()])
  const artigos: ArtigoCarga[] = []
  // De 10 em 10, para não abrir centenas de pedidos ao banco ao mesmo tempo.
  for (let i = 0; i < posts.length; i += 10) artigos.push(...(await Promise.all(posts.slice(i, i + 10).map((p) => lerArtigo(sb, p.id)))).filter((a) => !!a))
  return { artigos, autores: autores.map((a) => ({ id: a.id, nome: a.nome, cargo: a.cargo, bio: a.bio, links: a.links })), categorias: categorias.map((c) => c.nome) }
})

const mesmo = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Junta o que a tela muda com o que já está guardado (a tela não mostra todos os campos do artigo). */
export async function camposDoArtigo(sb: Supabase, id: string | null, m: MudancaArtigo): Promise<blog.CamposPost> {
  const [atual, autores, categorias] = await Promise.all([id ? blog.postDaEquipe(sb, id) : null, blog.autores(sb), blog.categorias()])
  if (id && !atual) throw recusa('Artigo não encontrado.')
  if (atual && m.visto && marca(atual) !== m.visto) throw recusa('Este artigo mudou em outro lugar. Recarregue a página antes de salvar.')
  const categoria = m.categoria.trim() ? categorias.find((c) => mesmo(c.nome, m.categoria)) : null
  if (categoria === undefined && !(atual?.categoria && mesmo(atual.categoria.nome, m.categoria))) throw recusa(`A categoria “${m.categoria.trim()}” não existe no blog. Use uma destas: ${categorias.map((c) => c.nome).join(', ')}.`)
  const autor = m.autor.trim() ? autores.find((a) => mesmo(a.nome, m.autor)) : null
  return {
    ...(atual ?? { seoTitulo: '', publico: '', tema: '', palavrasSecundarias: [], pilar: false }),
    titulo: m.titulo, slug: slugify(m.slug || m.titulo), resumo: m.resumo, palavraChave: m.palavraChave,
    conteudo: m.conteudo ?? atual?.conteudo ?? '',
    capaChave: m.capa === undefined ? atual?.capaChave ?? null : m.capa,
    capaAlt: atual && atual.capaAlt !== atual.titulo ? atual.capaAlt : '',
    categoriaId: categoria ? categoria.id : categoria === null ? null : atual?.categoriaId ?? null,
    autorId: autor ? autor.id : autor === null ? null : atual?.autorId ?? null,
  }
}
