'use server'

import type { SupabaseClient } from '@supabase/supabase-js'
import { apagarArquivos } from '@/infra/r2'
import { criarClienteAdmin } from '@/infra/supabase/admin'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { tentar, type Resultado } from '@/servicos/acao'
import { criarCanal } from '@/servicos/chat'
import { EQUIPE, type LinhaExtra } from '@/servicos/interface-extras'

const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i
const CHAVE = /^[A-Za-z0-9_:.-]{1,60}$/
const INVALIDO = { erro: 'este item ainda não está gravado.' }

async function banco() {
  const eu = await exigirEquipe()
  // As tabelas e funções da migração 94 ainda não estão nos tipos gerados.
  return { eu, sb: (await criarClienteServidor()) as unknown as SupabaseClient }
}

/** Grava (ou troca) um valor. "pessoa" é sempre quem está logado e "equipe" não tem alvo. */
export async function gravarExtraAcao(escopo: LinhaExtra['escopo'], alvo: string | null, chave: string, valor: unknown): Promise<Resultado> {
  const { eu, sb } = await banco()
  const id = escopo === 'pessoa' ? eu.id : escopo === 'equipe' ? EQUIPE : (alvo ?? '')
  if (!['tarefa', 'lista', 'equipe', 'pessoa'].includes(escopo) || !UUID.test(id) || !CHAVE.test(chave) || valor === undefined) return INVALIDO
  // Organograma, foto e lembrete têm regra própria de quem pode gravar (veja acoes/atalhos.ts).
  if (escopo === 'equipe' && (chave === 'organograma' || chave.startsWith('foto:') || chave.startsWith('lembrete:'))) return INVALIDO
  return tentar(async () => {
    const { error } = await sb.from('interface_dados').upsert({ escopo, alvo: id, chave, valor, atualizado_em: new Date().toISOString(), atualizado_por: eu.id })
    if (error) throw error
  })
}

export async function seguirTarefaAcao(tarefaId: string, seguir: boolean): Promise<Resultado> {
  const { sb } = await banco()
  if (!UUID.test(tarefaId)) return INVALIDO
  return tentar(async () => {
    const { error } = await sb.rpc('seguir_tarefa', { p_task: tarefaId, p_seguir: seguir })
    if (error) throw error
  })
}

/** Comentário com responsável: cria pelo mesmo caminho dos outros e depois atribui. */
export async function comentarAtribuindoAcao(tarefaId: string, texto: string, mencoes: string[], pessoaId: string): Promise<Resultado> {
  const { sb } = await banco()
  if (!UUID.test(tarefaId) || !UUID.test(pessoaId) || !texto.trim()) return INVALIDO
  return tentar(async () => {
    const { data, error } = await sb.rpc('criar_comentario', { p_task: tarefaId, p_body: texto, p_internal: true, p_mencoes: mencoes.filter((m) => UUID.test(m)), p_anexos: [] })
    if (error) throw error
    const atribuir = await sb.rpc('atribuir_comentario', { p_comentario: data, p_pessoa: pessoaId })
    if (atribuir.error) throw atribuir.error
  })
}

/** Exclui um arquivo da tarefa. A RLS só deixa quem enviou; o objeto sai do armazenamento se ninguém mais usar. */
export async function removerAnexoAcao(anexoId: string): Promise<Resultado> {
  const { sb } = await banco()
  if (!UUID.test(anexoId)) return INVALIDO
  const { data, error } = await sb.from('comment_attachments').delete().eq('id', anexoId).select('r2_key')
  if (error) return { erro: 'o arquivo não foi excluído.' }
  if (!data?.length) return { erro: 'só quem enviou o arquivo pode excluí-lo.' }
  return tentar(async () => {
    const chave = data[0].r2_key as string
    const { count } = await criarClienteAdmin().from('comment_attachments').select('id', { count: 'exact', head: true }).eq('r2_key', chave)
    if (count === 0) await apagarArquivos([chave])
  })
}

export type Regra = { id: string; ligada: boolean; quando: string; statusId?: string; entao: string; paraStatusId?: string; pessoaId?: string; texto?: string; canalId?: string; nome: string }

/** Grava as automações da lista. A que escreve no canal ganha o canal da própria lista. */
export async function gravarAutomacoesAcao(listaId: string, regras: Regra[]): Promise<Resultado> {
  const { eu, sb } = await banco()
  if (!UUID.test(listaId) || !Array.isArray(regras) || regras.length > 50) return INVALIDO
  return tentar(async () => {
    let canal: string | undefined
    if (regras.some((r) => r.entao === 'canal' && !r.canalId)) {
      const nome = `lista-${listaId.slice(0, 8)}`
      const achar = async () => (await sb.from('chat_channels').select('id').eq('name', nome).is('archived_at', null).maybeSingle()).data?.id as string | undefined
      canal = await achar()
      if (!canal) {
        await criarCanal(sb as unknown as Parameters<typeof criarCanal>[0], eu.id, { nome, descricao: '', privado: false, membros: [] })
        canal = await achar()
      }
    }
    const valor = regras.map((r) => (r.entao === 'canal' && !r.canalId ? { ...r, canalId: canal } : r))
    const { error } = await sb.from('interface_dados').upsert({ escopo: 'lista', alvo: listaId, chave: 'automacoes', valor, atualizado_em: new Date().toISOString(), atualizado_por: eu.id })
    if (error) throw error
  })
}
