import 'server-only'
import type { Aprovacao, Formato } from '@/dominio/conteudo'
import type { Alvo, EstrategiaTeste, ModoPublicacao, StatusPublicacao } from '@/dominio/publicacao'
import { urlLeitura } from '@/infra/r2'
import type { Supabase } from '@/infra/supabase/servidor'
import { dados } from './resultado'

/** O post de uma tarefa como a interface precisa: só a versão atual. */
export type PostCarga = {
  tarefaId: string
  formato: Formato
  aprovacao: Aprovacao
  legenda: string
  ideia: string
  objetivo: string
  em: string | null
  alvos: Alvo[]
  modo: ModoPublicacao
  status: StatusPublicacao
  erro: string
  teste: EstrategiaTeste | null
  pedido: string
  midias: { id: string; tipo: 'imagem' | 'video'; nome: string; tamanho: number; chave: string; url: string }[]
}

const CAMPOS = `task_id, format, approval, current_version, publish_at, published_at, publish_targets, publish_mode, publish_status, publish_error, trial_graduation,
  content_versions(number, idea, objective, caption, content_media(id, kind, r2_key, position, original_name, size_bytes, arquivado_em), content_responses(decision, comment))` as const

function consulta(sb: Supabase) {
  return sb.from('content_posts').select(CAMPOS)
}
type Linha = NonNullable<Awaited<ReturnType<typeof consulta>>['data']>[number]

/** Sem o endereço do arquivo o post continua aparecendo, só que sem a prévia. */
const endereco = (chave: string, arquivado: string | null) => urlLeitura(chave, { arquivado }).catch((e) => { console.error(e); return '' })

async function paraCarga(l: Linha): Promise<PostCarga> {
  const atual = l.content_versions.find((v) => v.number === l.current_version)
  return {
    tarefaId: l.task_id, formato: l.format as Formato, aprovacao: l.approval as Aprovacao, legenda: atual?.caption ?? '', ideia: atual?.idea ?? '', objetivo: atual?.objective ?? '',
    em: l.publish_status === 'publicado' ? (l.published_at ?? l.publish_at) : l.publish_at, alvos: l.publish_targets as Alvo[], modo: l.publish_mode as ModoPublicacao, status: l.publish_status as StatusPublicacao, erro: l.publish_error ?? '',
    teste: (l.trial_graduation as EstrategiaTeste | null) ?? null, pedido: l.approval === 'ajuste' ? (atual?.content_responses?.comment ?? '') : '',
    midias: await Promise.all([...(atual?.content_media ?? [])].sort((a, b) => a.position - b.position).map(async (m) => ({
      id: m.id, tipo: (m.arquivado_em ? 'imagem' : m.kind) as 'imagem' | 'video', nome: m.original_name, tamanho: m.size_bytes, chave: m.r2_key, url: await endereco(m.r2_key, m.arquivado_em),
    }))),
  }
}

export async function carregarPosts(sb: Supabase): Promise<PostCarga[]> {
  const linhas: Linha[] = []
  for (let de = 0; ; de += 1000) {
    const lote = dados(await consulta(sb).order('task_id').range(de, de + 999))
    linhas.push(...lote)
    if (lote.length < 1000) break
  }
  return Promise.all(linhas.map(paraCarga))
}

export async function buscarPost(sb: Supabase, tarefaId: string): Promise<PostCarga | null> {
  const linha = dados(await consulta(sb).eq('task_id', tarefaId).maybeSingle())
  return linha ? paraCarga(linha) : null
}

/** Uma tarefa comum vira post: rascunho com a versão 1. */
export async function criarPostDaTarefa(sb: Supabase, tarefaId: string, p: { formato: Formato; alvos: Alvo[]; em: string | null; legenda: string }): Promise<void> {
  dados(await sb.from('content_posts').insert({ task_id: tarefaId, format: p.formato, publish_targets: p.alvos, publish_at: p.em }).select('task_id'))
  const { error } = await sb.from('content_versions').insert({ task_id: tarefaId, number: 1, caption: p.legenda })
  if (error) throw error
}

/** Data e redes de um post que ainda não está agendado: só guarda, nada é publicado. */
export async function guardarPlano(sb: Supabase, tarefaId: string, p: { em?: string; alvos?: Alvo[] }): Promise<void> {
  const linhas = dados(await sb.from('content_posts').update({ ...(p.em ? { publish_at: p.em } : {}), ...(p.alvos ? { publish_targets: p.alvos } : {}) }).eq('task_id', tarefaId).in('publish_status', ['nao_agendado', 'agendado', 'falhou']).select('task_id'))
  if (!linhas.length) throw { code: '42501' }
}

/** Volta para rascunho o que o cliente ainda não respondeu e cancela a publicação marcada. */
export async function retirarDaAprovacao(sb: Supabase, tarefaId: string): Promise<boolean> {
  return dados(await sb.from('content_posts').update({ approval: 'rascunho', publish_status: 'nao_agendado', publish_error: null }).eq('task_id', tarefaId).eq('approval', 'aguardando').in('publish_status', ['nao_agendado', 'agendado', 'falhou']).select('task_id')).length > 0
}

/** A equipe publicou por fora: a plataforma não publica de novo. */
export async function marcarPublicado(sb: Supabase, tarefaId: string): Promise<boolean> {
  return dados(await sb.from('content_posts').update({ publish_status: 'publicado', publish_error: null, published_at: new Date().toISOString() }).eq('task_id', tarefaId).in('publish_status', ['nao_agendado', 'agendado', 'falhou']).select('task_id')).length > 0
}
