'use server'

import { autorizacaoPublica, bioPublica, blogPublico, formularioPublico } from '@/servicos/interface-publica'
import { relatorioPublico } from '@/servicos/interface-relatorio'

const texto = (v: unknown, max = 300) => (typeof v === 'string' && v.length <= max ? v : '')

/** Dados das páginas abertas por link, sem login. Cada uma devolve só o que a própria página mostra. */
export async function carregarBio(slug: string) { return bioPublica(texto(slug, 100)) }
export async function carregarFormulario(token: string, slug?: string) {
  return /^[a-zA-Z0-9_-]{16,100}$/.test(texto(token, 100)) ? formularioPublico(token, texto(slug, 100) || undefined) : null
}
export async function carregarRelatorio(token: string) { return relatorioPublico(texto(token, 100)) }
export async function carregarBlog(slug?: string) { return blogPublico(texto(slug, 200) || undefined) }
export async function carregarAutorizacao(pedido: Record<string, string>) {
  return pedido && typeof pedido === 'object' ? autorizacaoPublica(Object.fromEntries(Object.entries(pedido).map(([k, v]) => [k, texto(v, 2000)]))) : null
}
