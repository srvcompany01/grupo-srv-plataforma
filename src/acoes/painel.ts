'use server'

import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { documentosDasListas, lerGuardado, recursosDasListas, type DocDoLocal, type Guardado, type Recurso } from '@/servicos/painel'

const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i
const CHAVE = /^[A-Za-z0-9_:.-]{1,60}$/
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && UUID.test(x)).slice(0, 500) : [])

/** Cartões, visualizações e conteúdos que a equipe guardou para um espaço ou pasta. */
export async function lerLocalAcao(chaves: string[]): Promise<Guardado> {
  await exigirEquipe()
  return lerGuardado(await criarClienteServidor(), chaves.filter((c) => CHAVE.test(c)).slice(0, 20))
}

export async function recursosDoLocalAcao(listas: string[]): Promise<Recurso[]> {
  await exigirEquipe()
  return recursosDasListas(await criarClienteServidor(), ids(listas))
}

export async function documentosDoLocalAcao(listas: string[]): Promise<DocDoLocal[]> {
  await exigirEquipe()
  return documentosDasListas(await criarClienteServidor(), ids(listas))
}
