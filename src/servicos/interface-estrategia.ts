import { mesclar, normalizar, VAZIO, type DadosEstrategia, type Metodo } from '@/dominio/estrategia'
import type { Json } from '@/infra/supabase/tipos'
import type { Supabase } from '@/infra/supabase/servidor'
import { alterarEstrategia, estrategiasDeTodos } from './estrategia'
import { secao } from './interface-geral'

/** Estratégia no formato da interface nova: os campos do catálogo (que a IA também lê) e o que só a tela tem (cores, ícones, mapa da jornada). */
export type EstrategiaCarga = { textos: Record<string, string>; listas: Record<string, string[]>; tela: Record<string, unknown> | null }
export type MudancaEstrategia = { metodos: Partial<Record<Metodo, { textos: Record<string, string>; listas: Record<string, string[]> }>>; tela: Record<string, unknown> }

const telaDe = (data: unknown): Record<string, unknown> | null => {
  const t = data && typeof data === 'object' ? (data as { tela?: unknown }).tela : null
  return t && typeof t === 'object' && !Array.isArray(t) ? (t as Record<string, unknown>) : null
}

export const carregarEstrategias = (sb: Supabase): Promise<Record<string, EstrategiaCarga> | null> => secao('estrategia', async () => {
  const [todas, jornadas] = await Promise.all([estrategiasDeTodos(sb), sb.from('client_strategy').select('client_id, data').eq('method', 'jornada')])
  if (jornadas.error) throw jornadas.error
  const r: Record<string, EstrategiaCarga> = {}
  for (const [id, metodos] of Object.entries(todas)) {
    const partes: DadosEstrategia[] = Object.values(metodos)
    r[id] = { textos: Object.assign({}, ...partes.map((p) => p.textos)), listas: Object.assign({}, ...partes.map((p) => p.listas)), tela: null }
  }
  for (const l of jornadas.data) if (r[l.client_id]) r[l.client_id].tela = telaDe(l.data)
  return r
})

export async function salvarEstrategiaDaTela(sb: Supabase, cliente: string, m: MudancaEstrategia): Promise<void> {
  for (const [metodo, parte] of Object.entries(m.metodos)) if (metodo !== 'jornada' && parte) await alterarEstrategia(sb, cliente, metodo as Metodo, parte)
  const { data, error } = await sb.from('client_strategy').select('data').eq('client_id', cliente).eq('method', 'jornada').maybeSingle()
  if (error) throw error
  const base = data ? normalizar(data.data) : VAZIO
  const jornada = { ...mesclar(base, m.metodos.jornada ?? {}), tela: m.tela }
  const r = await sb.from('client_strategy').upsert({ client_id: cliente, method: 'jornada', data: jornada as unknown as Json, updated_at: new Date().toISOString() }, { onConflict: 'client_id,method' })
  if (r.error) throw r.error
}
