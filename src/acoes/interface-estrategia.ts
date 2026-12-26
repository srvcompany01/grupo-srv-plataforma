'use server'

import { ehMetodo } from '@/dominio/estrategia'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { tentar, type Resultado } from '@/servicos/acao'
import { salvarEstrategiaDaTela, type MudancaEstrategia } from '@/servicos/interface-estrategia'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const objeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

/** Grava a estratégia como a interface mostra. Os campos do catálogo passam pela mesma limpeza de sempre. */
export async function salvarEstrategiaInterface(cliente: string, m: MudancaEstrategia): Promise<Resultado> {
  await exigirEquipe()
  if (!UUID.test(cliente) || !objeto(m?.metodos) || !objeto(m.tela) || !Object.keys(m.metodos).every(ehMetodo)) return { erro: 'Pedido inválido.' }
  if (JSON.stringify(m.tela).length > 180_000) return { erro: 'A estratégia ficou grande demais para gravar.' }
  return tentar(async () => salvarEstrategiaDaTela(await criarClienteServidor(), cliente, m))
}
