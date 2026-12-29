import { CHAVE_APARENCIA, chaveEtiqueta, ICONE_PADRAO, lerAparencia, lerAparencias, type Aparencia, type Aparencias } from '@/dominio/aparencia'
import { normalizarHex } from '@/dominio/campos-gestao'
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

const TABELAS = { espaco: 'spaces', pasta: 'folders', lista: 'lists', etiqueta: 'tags', status: 'list_statuses', campo: 'custom_fields', cliente: 'clients' } as const
const COM_ICONE: string[] = ['espaco', 'pasta', 'lista', 'campo']

export type Personalizacao = { tipo: keyof typeof TABELAS; id: string; cor?: string; icone?: string; efeito?: 'solido' | 'vidro' | 'degrade'; cor2?: string }

/** Cor, ícone e efeito de um item, como as telas gravam. A RLS decide quem pode. */
export async function personalizar(sb: Supabase, userId: string, d: Personalizacao): Promise<void> {
  const banco = sb as unknown as import('@supabase/supabase-js').SupabaseClient
  const tabela = TABELAS[d.tipo]
  const cor = d.cor === undefined ? undefined : normalizarHex(d.cor)
  if (cor === null) throw new Error('Cor inválida. Use o formato #RRGGBB.')
  if (d.icone !== undefined && !COM_ICONE.includes(d.tipo)) throw new Error('Este tipo de item não tem ícone.')
  if (d.icone !== undefined && d.icone !== 'nenhum' && !/^[a-z0-9-]{1,37}$/.test(d.icone)) throw new Error('Ícone inválido: use o nome do ícone no lucide (ex.: rocket).')
  const efeito = d.efeito && d.efeito !== 'solido' ? lerAparencia({ efeito: d.efeito, cor2: d.cor2 }) : null
  if (d.efeito === 'degrade' && !efeito) throw new Error('O degradê precisa da segunda cor (cor2, #RRGGBB).')

  const colunas = d.tipo === 'etiqueta' ? 'color, name, space_id' : COM_ICONE.includes(d.tipo) ? 'color, icon' : 'color'
  const { data, error } = await banco.from(tabela).select(colunas).eq('id', d.id).maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Item não encontrado ou sem acesso.')
  const atual = data as unknown as { color: string; icon?: string; name?: string; space_id?: string }

  const mudancas: Record<string, string | null> = {}
  if (cor) mudancas.color = cor
  if (d.icone !== undefined) mudancas.icon = d.icone === 'nenhum' ? 'nenhum' : `lc-${d.icone}`
  // Sem a marca "lc-" as telas continuam com o desenho original, sem a cor escolhida.
  else if (cor && COM_ICONE.includes(d.tipo) && !atual.icon?.startsWith('lc-')) mudancas.icon = ICONE_PADRAO
  if (mudancas.icon !== undefined && d.tipo !== 'campo') mudancas.emoji = null
  if (Object.keys(mudancas).length) {
    const r = await banco.from(tabela).update(mudancas, { count: 'exact' }).eq('id', d.id)
    if (r.error) throw r.error
    if (!r.count) throw { code: '42501' }
  }
  if (d.efeito) {
    const chave = d.tipo === 'etiqueta' ? chaveEtiqueta(atual.space_id!, atual.name!) : `${d.tipo}:${d.id}`
    await definirAparencia(sb, userId, chave, efeito)
  }
}
