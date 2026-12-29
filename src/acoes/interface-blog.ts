'use server'

import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { mensagemErro } from '@/dominio/erros-banco'
import { camposDoArtigo, lerArtigo, type ArtigoCarga, type MudancaArtigo } from '@/servicos/interface-blog'
import { publicacaoAcao, salvarPostAcao } from './editor-blog'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Salva o artigo da interface. `quando`: ISO para publicar ou agendar, null para rascunho, undefined para não mexer. */
export async function salvarArtigoInterface(id: string | null, m: MudancaArtigo, quando?: string | null): Promise<{ artigo?: ArtigoCarga; feito?: string; erro?: string }> {
  await exigirEquipe()
  const textos = [m?.titulo, m?.slug, m?.resumo, m?.autor, m?.categoria, m?.palavraChave]
  if ((id !== null && !UUID.test(id)) || textos.some((x) => typeof x !== 'string') || (m.conteudo !== undefined && (typeof m.conteudo !== 'string' || m.conteudo.length > 400_000))) return { erro: 'Pedido inválido.' }
  try {
    const sb = await criarClienteServidor()
    const r = await salvarPostAcao(id, await camposDoArtigo(sb, id, m))
    if ('erro' in r) return r
    const p = quando === undefined ? null : await publicacaoAcao(r.id, quando)
    return { artigo: (await lerArtigo(sb, r.id)) ?? undefined, ...(p && 'erro' in p && p.erro ? { erro: `O texto foi salvo, mas a situação não mudou. ${p.erro}` } : { feito: p && 'ok' in p ? String(p.ok) : 'Artigo salvo.' }) }
  } catch (e) {
    console.error(e)
    return { erro: mensagemErro(e) }
  }
}
