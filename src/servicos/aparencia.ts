import { CHAVE_APARENCIA, lerAparencia, lerAparencias, type Aparencia, type Aparencias } from '@/dominio/aparencia'
import type { Supabase } from '@/infra/supabase/servidor'
import { EQUIPE } from './interface-extras'

/** Troca o efeito de um item no mapa da equipe sem mexer nos outros. Precisa da migração 94 (`interface_dados`). */
export async function definirAparencia(sb: Supabase, userId: string, chave: string, aparencia: Aparencia | null): Promise<void> {
  if (!CHAVE_APARENCIA.test(chave)) throw new Error('Item inválido.')
  const banco = sb as unknown as import('@supabase/supabase-js').SupabaseClient
  const { data, error } = await banco.from('interface_dados').select('valor').eq('escopo', 'equipe').eq('alvo', EQUIPE).eq('chave', 'aparencia').maybeSingle()
  if (error) throw error
  const mapa = lerAparencias(data?.valor)
  const novo = lerAparencia(aparencia)
  if (novo) mapa[chave] = novo
  else delete mapa[chave]
  const gravado = await banco.from('interface_dados').upsert({ escopo: 'equipe', alvo: EQUIPE, chave: 'aparencia', valor: mapa, atualizado_em: new Date().toISOString(), atualizado_por: userId })
  if (gravado.error) throw gravado.error
}

/** O mapa de efeitos, para páginas montadas no servidor. Sem a migração 94 volta vazio. */
export async function lerEfeitos(sb: Supabase): Promise<Aparencias> {
  try {
    const banco = sb as unknown as import('@supabase/supabase-js').SupabaseClient
    const { data, error } = await banco.from('interface_dados').select('valor').eq('escopo', 'equipe').eq('alvo', EQUIPE).eq('chave', 'aparencia').maybeSingle()
    return error ? {} : lerAparencias(data?.valor)
  } catch {
    return {}
  }
}
