'use server'

import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { relatorioDoCliente } from '@/servicos/interface-relatorio'

/** Relatório mais recente do cliente, para a aba da equipe. */
export async function carregarRelatorioDoCliente(id: string) {
  await exigirEquipe()
  return /^[0-9a-f-]{36}$/i.test(String(id)) ? relatorioDoCliente(await criarClienteServidor(), id) : null
}
