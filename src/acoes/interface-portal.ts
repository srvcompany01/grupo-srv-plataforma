'use server'

import { usuarioAtual } from '@/infra/supabase/sessao'
import { carregarCliente, clientesDaConta, type ClientePortal } from '@/servicos/interface-portal'
import { clientePorLink, responderPost } from '@/servicos/portal-conteudo'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Quem está abrindo: pelo link, a empresa do link; com login de cliente, as empresas da conta. A tela nunca diz qual é. */
async function quemAbre(slug: string | null): Promise<{ clientes: string[]; nome: string } | null> {
  if (slug !== null) {
    const c = typeof slug === 'string' ? await clientePorLink(slug) : null
    return c && { clientes: [c.id], nome: c.nome }
  }
  const eu = await usuarioAtual()
  if (!eu?.ativo || eu.papel !== 'cliente') return null
  return { clientes: await clientesDaConta(eu.id), nome: eu.nome }
}

/** 'equipe' = quem abriu é da equipe: a tela usa os dados da equipe. Lista vazia = link inválido ou conta sem empresa. */
export async function carregarPortal(slug: string | null): Promise<'equipe' | ClientePortal[]> {
  if (slug === null) { const eu = await usuarioAtual(); if (eu?.ativo && eu.papel !== 'cliente') return 'equipe' }
  const quem = await quemAbre(slug)
  return quem ? (await Promise.all(quem.clientes.map(carregarCliente))).filter((c): c is ClientePortal => !!c) : []
}

export async function responderPortal(slug: string | null, tarefaId: string, decisao: 'aprovado' | 'ajuste', comentario: string): Promise<{ ok?: string; erro?: string }> {
  if (!UUID.test(tarefaId) || (decisao !== 'aprovado' && decisao !== 'ajuste') || typeof comentario !== 'string') return { erro: 'Post inválido.' }
  const texto = comentario.trim().slice(0, 2000)
  if (decisao === 'ajuste' && !texto) return { erro: 'Conte o que você quer ajustar.' }
  const quem = await quemAbre(slug)
  if (!quem?.clientes.length) return { erro: 'Este link não está disponível para você.' }
  let ultimo: unknown
  // Cada tentativa filtra pela empresa: o post de outra empresa nunca é encontrado.
  for (const cliente of quem.clientes) {
    try {
      const r = await responderPost(cliente, quem.nome.slice(0, 80), tarefaId, decisao, texto)
      return { ok: decisao === 'ajuste' ? 'Pedido de ajuste enviado para a equipe.' : r.publicado ? 'Aprovado e publicado!' : 'Aprovado! O post sai no dia e hora marcados.' }
    } catch (e) {
      ultimo = e
      if (!(e instanceof Error) || e.message !== 'Post não encontrado.') break
    }
  }
  console.error(ultimo)
  return { erro: ultimo instanceof Error && ultimo.message ? ultimo.message : 'Não foi possível enviar a resposta.' }
}
