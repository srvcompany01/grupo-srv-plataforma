import { cartoesPadrao, lerCartao, lerCartoes, MAX_CARTOES, type Cartao } from '@/dominio/painel'
import { urlLeitura } from '@/infra/r2'
import type { Supabase } from '@/infra/supabase/servidor'
import { listarDocumentos } from './documentos'
import { EQUIPE } from './interface-extras'

/** `interface_dados` (migração 94) ainda não está nos tipos gerados. */
const semTipos = (sb: Supabase) => sb as unknown as import('@supabase/supabase-js').SupabaseClient

export type Guardado = { disponivel: boolean; valores: Record<string, unknown> }

/** O que a equipe guardou para um espaço ou pasta. `disponivel: false` = o banco ainda não tem a tabela. */
export async function lerGuardado(sb: Supabase, chaves: string[]): Promise<Guardado> {
  const { data, error } = await semTipos(sb).from('interface_dados').select('chave, valor').eq('escopo', 'equipe').eq('alvo', EQUIPE).in('chave', chaves)
  if (error) {
    // Só a falta da tabela libera guardar no navegador; qualquer outra falha sobe, para não perder o que a equipe montar.
    if (error.code === 'PGRST205' || error.code === '42P01') return { disponivel: false, valores: {} }
    throw error
  }
  return { disponivel: true, valores: Object.fromEntries((data ?? []).map((l) => [l.chave as string, l.valor as unknown])) }
}

export type Recurso = { id: string; nome: string; mime: string; tamanho: number; url: string; tarefaId: string; tarefa: string; lista: string; em: string }

/** Arquivos enviados nas tarefas destas listas, os mais novos primeiro. A RLS filtra o que a pessoa vê. */
export async function recursosDasListas(sb: Supabase, listas: string[]): Promise<Recurso[]> {
  if (!listas.length) return []
  const { data, error } = await sb.from('comment_attachments')
    .select('id, task_id, r2_key, file_name, mime_type, size_bytes, created_at, arquivado_em, tasks!comment_attachments_task_id_fkey!inner(title, list_id, archived_at)')
    .in('tasks.list_id', listas).is('tasks.archived_at', null).order('created_at', { ascending: false }).limit(100)
  if (error) throw error
  type Linha = { id: string; r2_key: string; file_name: string; mime_type: string; size_bytes: number; created_at: string; arquivado_em: string | null; task_id: string; tasks: { title: string; list_id: string } }
  return Promise.all((data as unknown as Linha[]).map(async (a) => ({
    id: a.id, nome: a.file_name, mime: a.mime_type, tamanho: a.size_bytes, tarefaId: a.task_id, tarefa: a.tasks.title, lista: a.tasks.list_id, em: a.created_at,
    url: await urlLeitura(a.r2_key, { download: a.mime_type.startsWith('image/') || a.mime_type === 'application/pdf' ? undefined : a.file_name, arquivado: a.arquivado_em }),
  })))
}

export type DocDoLocal = { id: string; titulo: string; listas: string[]; atualizadoEm: string }

export async function documentosDasListas(sb: Supabase, listas: string[]): Promise<DocDoLocal[]> {
  const dentro = new Set(listas)
  return (await listarDocumentos(sb))
    .filter((d) => !d.arquivadoEm && d.listas.some((l) => dentro.has(l.id)))
    .map((d) => ({ id: d.id, titulo: d.titulo, listas: d.listas.map((l) => l.nome), atualizadoEm: d.atualizadoEm }))
}

/* ---------- Usado pela IA ---------- */

export type Local = { tipo: 'espaco' | 'pasta'; id: string }

async function conferirLocal(sb: Supabase, local: Local): Promise<void> {
  const { data, error } = await sb.from(local.tipo === 'espaco' ? 'spaces' : 'folders').select('id').eq('id', local.id).maybeSingle()
  if (error) throw error
  if (!data) throw new Error(local.tipo === 'espaco' ? 'Espaço não encontrado.' : 'Pasta não encontrada.')
}

export async function lerPainel(sb: Supabase, local: Local): Promise<{ salvo: boolean; cartoes: Cartao[] }> {
  await conferirLocal(sb, local)
  const g = await lerGuardado(sb, [`painel:${local.id}`])
  if (!g.disponivel) throw new Error('O banco ainda não recebeu a migração 20261229000094 (interface_dados).')
  const salvo = lerCartoes(g.valores[`painel:${local.id}`])
  return { salvo: !!salvo, cartoes: salvo ?? cartoesPadrao(local.tipo === 'espaco') }
}

/** Acrescenta um cartão, ou troca o que tiver o mesmo id. Excluir é só pela tela. */
export async function salvarCartao(sb: Supabase, eu: string, local: Local, cartao: Record<string, unknown>): Promise<Cartao> {
  const { cartoes } = await lerPainel(sb, local)
  const antigo = cartoes.find((c) => c.id === cartao.id)
  const filtro = { ...antigo?.filtro, ...(cartao.filtro as object | undefined) }
  const novo = lerCartao({ ...antigo, ...cartao, filtro, id: antigo?.id ?? crypto.randomUUID() })
  if (!novo) throw new Error('Tipo de cartão inválido.')
  if (!antigo && cartoes.length >= MAX_CARTOES) throw new Error(`O painel já tem ${MAX_CARTOES} cartões.`)
  const lista = antigo ? cartoes.map((c) => (c.id === antigo.id ? novo : c)) : [...cartoes, novo]
  const { error } = await semTipos(sb).from('interface_dados').upsert({ escopo: 'equipe', alvo: EQUIPE, chave: `painel:${local.id}`, valor: { cartoes: lista }, atualizado_em: new Date().toISOString(), atualizado_por: eu })
  if (error) throw error
  return novo
}
