import 'server-only'
import { cache } from 'react'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { ehRobo, origemDaBio, slugValido } from '@/dominio/bio'
import { lerQuizDaPagina, TEXTO_PADRAO_BOTAO } from '@/dominio/bio-quiz'
import { renderizar } from '@/dominio/blog'
import { configuracaoFormulario, configuracaoParaNavegador, type CampoFormulario, type ConfigFormulario } from '@/dominio/formularios'
import { escopoPedido } from '@/dominio/oauth'
import { criarClienteAdmin } from '@/infra/supabase/admin'
import { criarClientePublico } from '@/infra/supabase/publico'
import { usuarioAtual } from '@/infra/supabase/sessao'
import { urlLeitura } from '@/infra/r2'
import { postPublicado, publicados, type PostResumo } from './blog'
import { buscarFormularioPublico } from './formularios'
import { clienteOAuth } from './oauth'

/** O que cada link público entrega ao navegador: só o que aquela página mostra, nunca dados da equipe. */
export type BioPublica = { nome: string; temWhatsapp: boolean; botao: string; links: { id: string; rotulo: string }[]; perguntas: { pergunta: string; opcoes: string[] }[] }
export type FormularioPublico = { nome: string; descricao: string; campos: CampoFormulario[]; config: ConfigFormulario; cliente: { nome: string; cor: string } | null }
export type ArtigoPublico = { slug: string; titulo: string; resumo: string; capa: string | null; categoria: { slug: string; nome: string } | null; autor: { slug: string; nome: string; bio: string } | null; publicadoEm: string; html?: string }
export type AutorizacaoPublica = { nome: string; leitura: boolean }

const lerBio = cache(async (slug: string) => {
  if (!slugValido(slug)) return null
  const sb = criarClientePublico()
  const [{ data }, { data: quiz }] = await Promise.all([sb.rpc('bio_pagina', { p_slug: slug }), sb.rpc('bio_quiz_pagina', { p_slug: slug })])
  return data?.[0] ? { pagina: data[0], quiz: lerQuizDaPagina(quiz) } : null
})

export async function bioPublica(slug: string): Promise<BioPublica | null> {
  const b = await lerBio(slug)
  if (!b) return null
  // O número do WhatsApp fica no servidor: só sai depois do quiz (rota /quiz).
  return {
    nome: b.pagina.nome, temWhatsapp: !!b.pagina.whatsapp, botao: b.quiz.aparencia.botaoTexto || TEXTO_PADRAO_BOTAO,
    links: ((b.pagina.links ?? []) as { id: string; rotulo: string }[]).map((l) => ({ id: l.id, rotulo: l.rotulo })),
    perguntas: b.quiz.perguntas.map((p) => ({ pergunta: p.pergunta, opcoes: p.opcoes })),
  }
}

/** Título e ícone da aba da página da bio. */
export async function cabecalhoDaBio(slug: string): Promise<{ nome: string; logo: string | null } | null> {
  const b = await lerBio(slug)
  return b && { nome: b.pagina.nome, logo: b.pagina.logo ? await urlLeitura(b.pagina.logo).catch(() => null) : null }
}

/** O clique conta ao pedir a página; a visualização, quando ela abre no aparelho (rota /v). */
export async function contarCliqueDaBio(slug: string, origem: string | null): Promise<void> {
  if (!slugValido(slug) || ehRobo((await headers()).get('user-agent'))) return
  after(async () => { await criarClientePublico().rpc('bio_visita', { p_slug: slug, p_origem: origemDaBio(origem) }) })
}

export async function formularioPublico(token: string, slug?: string): Promise<FormularioPublico | null> {
  const sb = criarClienteAdmin()
  const f = await buscarFormularioPublico(sb, token, slug)
  if (!f) return null
  const { data } = await sb.from('forms').select('clients(name, color)').eq('token', token).maybeSingle()
  const c = (Array.isArray(data?.clients) ? data?.clients[0] : data?.clients) as { name: string; color: string } | null | undefined
  return { nome: f.nome, descricao: f.descricao ?? '', campos: f.campos, config: configuracaoParaNavegador(configuracaoFormulario(f.configuracao)), cliente: c ? { nome: c.name, cor: c.color } : null }
}

const artigo = (p: PostResumo, html?: string): ArtigoPublico => ({
  slug: p.slug, titulo: p.titulo, resumo: p.resumo, capa: p.capa, publicadoEm: p.publicadoEm, html,
  categoria: p.categoria && { slug: p.categoria.slug, nome: p.categoria.nome }, autor: p.autor && { slug: p.autor.slug, nome: p.autor.nome, bio: p.autor.bio || p.autor.cargo },
})
/** Os artigos no ar e, quando pedido, o texto de um deles. null = o artigo pedido não existe ou não está no ar. */
export async function blogPublico(slug?: string): Promise<ArtigoPublico[] | null> {
  const [{ posts }, aberto] = await Promise.all([publicados({ limite: 200 }), slug ? postPublicado(slug) : null])
  if (slug && !aberto) return null
  const outros = posts.filter((p) => p.slug !== slug).map((p) => artigo(p))
  return aberto ? [artigo(aberto, renderizar(aberto.conteudo)), ...outros] : outros
}

/** Pedido de acesso do Claude: confere o app, o endereço de volta e quem está logado. */
export async function autorizacaoPublica(pedido: Record<string, string>): Promise<AutorizacaoPublica | 'entrar' | null> {
  const cliente = await clienteOAuth(pedido.client_id ?? '')
  if (!cliente || !cliente.retornos.includes(pedido.redirect_uri ?? '')) return null
  if (pedido.response_type !== 'code' || pedido.code_challenge_method !== 'S256' || !pedido.code_challenge) return null
  const eu = await usuarioAtual()
  if (!eu || !eu.ativo) return 'entrar'
  if (eu.papel === 'cliente') return null
  return { nome: eu.nome, leitura: escopoPedido(pedido.scope) === 'read' }
}
