'use server'

import { instante } from '@/dominio/agenda'
import { FORMATOS, type Formato } from '@/dominio/conteudo'
import { ALVOS, type Alvo } from '@/dominio/publicacao'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { tentar, type Resultado } from '@/servicos/acao'
import * as posts from '@/servicos/interface-posts'

// Post da tarefa na interface: o que falta em acoes/conteudo.ts. A RLS decide quem mexe em qual post.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATA = /^\d{4}-\d{2}-\d{2}$/
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/
const somenteAlvos = (l: Alvo[]) => l.filter((a) => ALVOS.includes(a))
const momento = (data: string, hora: string) => (DATA.test(data) && HORA.test(hora) ? instante(data, hora).toISOString() : null)

export async function postDaTarefaInterface(tarefaId: string): Promise<posts.PostCarga | null> {
  await exigirEquipe()
  if (!UUID.test(tarefaId)) return null
  return posts.buscarPost(await criarClienteServidor(), tarefaId)
}

export async function criarPostInterface(tarefaId: string, p: { formato: string; alvos: Alvo[]; data: string; hora: string; legenda: string }): Promise<Resultado> {
  await exigirEquipe()
  if (!UUID.test(tarefaId) || !(FORMATOS as readonly string[]).includes(p.formato)) return { erro: 'Post inválido.' }
  const sb = await criarClienteServidor()
  return tentar(() => posts.criarPostDaTarefa(sb, tarefaId, { formato: p.formato as Formato, alvos: somenteAlvos(p.alvos), em: momento(p.data, p.hora), legenda: p.legenda.slice(0, 5000) }))
}

export async function guardarPlanoInterface(tarefaId: string, p: { data?: string; hora?: string; alvos?: Alvo[] }): Promise<Resultado> {
  await exigirEquipe()
  if (!UUID.test(tarefaId)) return { erro: 'Post inválido.' }
  const em = p.data !== undefined ? momento(p.data, p.hora ?? '') : undefined
  if (em === null) return { erro: 'Informe o dia e a hora da publicação.' }
  const sb = await criarClienteServidor()
  return tentar(() => posts.guardarPlano(sb, tarefaId, { em, alvos: p.alvos ? somenteAlvos(p.alvos) : undefined }))
}

export async function retirarDaAprovacaoInterface(tarefaId: string): Promise<Resultado> {
  await exigirEquipe()
  if (!UUID.test(tarefaId)) return { erro: 'Post inválido.' }
  const sb = await criarClienteServidor()
  let mudou = false
  const r = await tentar(async () => { mudou = await posts.retirarDaAprovacao(sb, tarefaId) })
  return r?.erro ? r : mudou ? null : { erro: 'O cliente já respondeu ou o post já está sendo publicado.' }
}

export async function marcarPublicadoInterface(tarefaId: string): Promise<Resultado> {
  await exigirEquipe()
  if (!UUID.test(tarefaId)) return { erro: 'Post inválido.' }
  const sb = await criarClienteServidor()
  let mudou = false
  const r = await tentar(async () => { mudou = await posts.marcarPublicado(sb, tarefaId) })
  return r?.erro ? r : mudou ? null : { erro: 'O post já está sendo publicado.' }
}
