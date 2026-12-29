'use server'

import { revalidatePath } from 'next/cache'
import type { Aparencia } from '@/dominio/aparencia'
import type { Categoria } from '@/dominio/tarefas'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { tentar, type Resultado } from '@/servicos/acao'
import { definirAparencia } from '@/servicos/aparencia'
import { criarStatus } from '@/servicos/status'

export async function definirAparenciaAcao(chave: string, aparencia: Aparencia | null): Promise<Resultado> {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  return tentar(() => definirAparencia(sb, eu.id, chave, aparencia))
}

/** Status novo já com o efeito da cor. O status é criado mesmo se o efeito não puder ser gravado. */
export async function criarStatusComEfeitoAcao(listaId: string, nome: string, cor: string, categoria: Categoria, aparencia: Aparencia): Promise<Resultado> {
  const eu = await exigirEquipe()
  if (!nome.trim()) return { erro: 'Informe o nome do status.' }
  const sb = await criarClienteServidor()
  let semEfeito = false
  const r = await tentar(async () => {
    const id = await criarStatus(sb, listaId, nome.trim(), cor, categoria)
    await definirAparencia(sb, eu.id, `status:${id}`, aparencia).catch((e) => { console.error(e); semEfeito = true })
  }, 'Status criado.')
  revalidatePath('/', 'layout')
  return semEfeito ? { erro: 'Status criado, mas o efeito da cor não foi salvo.' } : r
}
