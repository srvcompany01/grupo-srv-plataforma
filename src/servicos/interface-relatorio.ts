import 'server-only'
import { textoWhatsapp } from '@/dominio/relatorio-compartilhado'
import { relatorioNaTela, type RelatorioNaTela } from '@/dominio/relatorio-interface'
import type { Supabase } from '@/infra/supabase/servidor'
import { relatorioPorToken, urlDoRelatorio } from './relatorio-compartilhado'

export type RelatorioDaEquipe = { token: string; whatsapp: string; texto: string; tela: RelatorioNaTela }

/** Link público /r/<token>. Substituído ou inexistente não abre. */
export async function relatorioPublico(token: string): Promise<RelatorioNaTela | null> {
  const r = await relatorioPorToken(token)
  return r && !r.substituido ? relatorioNaTela(r.dados) : null
}

/** Último relatório válido do cliente, com o texto e o número para enviar pelo WhatsApp. */
export async function relatorioDoCliente(sb: Supabase, id: string): Promise<RelatorioDaEquipe | null> {
  const [{ data, error }, { data: cliente }] = await Promise.all([
    sb.from('client_reports').select('token').eq('client_id', id).is('revoked_at', null).order('ate', { ascending: false }).order('created_at', { ascending: false }).limit(5),
    sb.from('clients').select('whatsapp').eq('id', id).maybeSingle(),
  ])
  if (error) throw error
  for (const { token } of data) {
    const r = await relatorioPorToken(token)
    if (!r || r.substituido) continue
    return { token, whatsapp: cliente?.whatsapp ?? '', texto: textoWhatsapp(r.dados, urlDoRelatorio(token)), tela: relatorioNaTela(r.dados) }
  }
  return null
}
