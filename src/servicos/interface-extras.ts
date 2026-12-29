import type { Supabase } from '@/infra/supabase/servidor'
import type { Json } from '@/infra/supabase/tipos'

/** O que a interface nova guarda em `interface_dados` (veja a migração 94). */
export type LinhaExtra = { escopo: 'tarefa' | 'lista' | 'equipe' | 'pessoa'; alvo: string; chave: string; valor: Json }
/** `disponivel: false` = o banco ainda não recebeu a migração; as telas avisam em vez de gravar. */
export type Extras = { disponivel: boolean; eu: string; linhas: LinhaExtra[]; atribuidos: { comentarioId: string; pessoaId: string }[] }

export const EQUIPE = '00000000-0000-0000-0000-000000000000'
const LOTE = 1000

export async function carregarExtras(sb: Supabase, eu: string): Promise<Extras> {
  const vazio: Extras = { disponivel: false, eu, linhas: [], atribuidos: [] }
  // A tabela ainda não está nos tipos gerados.
  const banco = sb as unknown as import('@supabase/supabase-js').SupabaseClient
  const linhas: LinhaExtra[] = []
  for (let de = 0; ; de += LOTE) {
    const { data, error } = await banco.from('interface_dados').select('escopo, alvo, chave, valor').order('escopo').order('alvo').order('chave').range(de, de + LOTE - 1)
    if (error) return vazio
    linhas.push(...((data ?? []) as LinhaExtra[]))
    if ((data ?? []).length < LOTE) break
  }
  const { data, error } = await banco.from('comments').select('id, assigned_to').not('assigned_to', 'is', null).limit(LOTE)
  if (error) return vazio
  return { disponivel: true, eu, linhas, atribuidos: (data ?? []).map((c) => ({ comentarioId: c.id as string, pessoaId: c.assigned_to as string })) }
}

type Item = { id: string; title: string; done: boolean }
const semTipos = (sb: Supabase) => sb as unknown as import('@supabase/supabase-js').SupabaseClient

async function extrasDaTarefa(sb: Supabase, tarefaId: string): Promise<Record<string, unknown>> {
  const { data, error } = await semTipos(sb).from('interface_dados').select('valor').eq('escopo', 'tarefa').eq('alvo', tarefaId).eq('chave', 'extras').maybeSingle()
  if (error) throw error
  return (data?.valor ?? {}) as Record<string, unknown>
}

export async function lerChecklist(sb: Supabase, tarefaId: string): Promise<{ texto: string; feito: boolean }[]> {
  const itens = ((await extrasDaTarefa(sb, tarefaId)).checklist ?? []) as Item[]
  return itens.map((i) => ({ texto: i.title, feito: i.done }))
}

/** Troca o checklist inteiro da tarefa, sem mexer no que mais estiver guardado com ela. */
export async function definirChecklist(sb: Supabase, userId: string, tarefaId: string, itens: { texto: string; feito?: boolean }[]): Promise<void> {
  const checklist = itens.map((i) => ({ id: crypto.randomUUID(), title: i.texto, done: !!i.feito }))
  const valor = { ...(await extrasDaTarefa(sb, tarefaId)), checklist }
  const { error } = await semTipos(sb).from('interface_dados').upsert({ escopo: 'tarefa', alvo: tarefaId, chave: 'extras', valor, atualizado_em: new Date().toISOString(), atualizado_por: userId })
  if (error) throw error
}

export async function lerAutomacoes(sb: Supabase, listaId: string): Promise<{ regra: string; ligada: boolean; mensagem?: string }[]> {
  const { data, error } = await semTipos(sb).from('interface_dados').select('valor').eq('escopo', 'lista').eq('alvo', listaId).eq('chave', 'automacoes').maybeSingle()
  if (error) throw error
  return ((data?.valor ?? []) as { nome: string; ligada: boolean; texto?: string }[]).map((r) => ({ regra: r.nome, ligada: r.ligada, ...(r.texto ? { mensagem: r.texto } : {}) }))
}
