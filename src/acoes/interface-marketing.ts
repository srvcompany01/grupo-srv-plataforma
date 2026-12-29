'use server'

import { mensagemErro } from '@/dominio/erros-banco'
import { EntradaFormularioSchema } from '@/dominio/formularios'
import { exigirAdmin, exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { tentar, type Resultado } from '@/servicos/acao'
import { alternarFormulario, duplicarFormulario, salvarFormulario } from '@/servicos/formularios'
import { salvarBio, type MudancaBio } from '@/servicos/interface-marketing'
import type { ComId } from './interface'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const falha = (e: unknown) => { console.error(e); return { erro: mensagemErro(e) } }

/** Página da bio e quiz. Devolve os códigos dos botões na ordem em que ficaram. */
export async function salvarBioInterface(clienteId: string, m: MudancaBio): Promise<{ ids?: string[]; erro?: string }> {
  const eu = await exigirEquipe()
  if (eu.papel !== 'admin' && eu.papel !== 'gestor') return { erro: 'só admin e gestor mudam a página da bio.' }
  const texto = (v: unknown) => v === undefined || typeof v === 'string'
  const certo = UUID.test(clienteId) && m && texto(m.botao) && texto(m.final) && texto(m.telefone)
    && (m.links === undefined || (Array.isArray(m.links) && m.links.every((l) => typeof l?.titulo === 'string' && typeof l.url === 'string' && (l.id === undefined || UUID.test(l.id)))))
    && (m.perguntas === undefined || (Array.isArray(m.perguntas) && m.perguntas.every((p) => typeof p?.pergunta === 'string' && Array.isArray(p.opcoes) && p.opcoes.every((o) => typeof o === 'string'))))
  if (!certo) return { erro: 'Pedido inválido.' }
  try {
    return { ids: await salvarBio(await criarClienteServidor(), clienteId, m) }
  } catch (e) {
    return falha(e)
  }
}

export async function duplicarFormularioInterface(id: string): Promise<ComId> {
  await exigirAdmin()
  if (!UUID.test(id)) return { erro: 'Formulário inválido.' }
  try {
    return { id: await duplicarFormulario(await criarClienteServidor(), id) }
  } catch (e) {
    return falha(e)
  }
}

/** Publicar põe no ar também o rascunho que estiver esperando. Voltar para rascunho só tira o link do ar. */
export async function publicarFormularioInterface(id: string, publicar: boolean): Promise<Resultado> {
  await exigirAdmin()
  if (!UUID.test(id)) return { erro: 'Formulário inválido.' }
  return tentar(async () => {
    const sb = await criarClienteServidor()
    if (!publicar) return alternarFormulario(sb, id, false)
    const { data } = await sb.from('forms').select('draft').eq('id', id).is('archived_at', null).maybeSingle()
    const rascunho = EntradaFormularioSchema.safeParse(data?.draft)
    if (rascunho.success) await salvarFormulario(sb, id, rascunho.data, true)
    else await alternarFormulario(sb, id, true)
  })
}
