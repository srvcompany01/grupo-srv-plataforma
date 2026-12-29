/** Onde cada campo aparece: ler, mudar e manter as ligações com as listas sem perder valor preenchido. */
import type { SupabaseClient } from '@supabase/supabase-js'
import { cobre, lerAlcance, listasDoAlcance, locaisDoCampo, type Alcance } from '@/dominio/alcance'
import { posicaoEntre } from '@/dominio/posicao'
import type { Supabase } from '@/infra/supabase/servidor'
import type { Json } from '@/infra/supabase/tipos'
import { dados } from './resultado'

export type EspacoDoCampo = { id: string; nome: string; paiId: string | null; cor: string; icone: string }
export type PastaDoCampo = { id: string; nome: string; espacoId: string | null }
export type ListaDoCampo = { id: string; nome: string; espacoId: string | null; pastaId: string | null }
export type Locais = { espacos: EspacoDoCampo[]; pastas: PastaDoCampo[]; listas: ListaDoCampo[] }

const LOTE = 1000
async function todas<T>(consulta: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const saida: T[] = []
  for (let de = 0; ; de += LOTE) {
    const lote = dados(await consulta(de, de + LOTE - 1))
    saida.push(...lote)
    if (lote.length < LOTE) return saida
  }
}
const recusar = (message: string): never => { throw { code: 'P0001', message } }

export async function carregarLocais(sb: Supabase): Promise<Locais> {
  const [espacos, pastas, listas] = await Promise.all([
    todas((de, ate) => sb.from('spaces').select('id, name, parent_id, color, icon').is('archived_at', null).order('position').order('id').range(de, ate)),
    todas((de, ate) => sb.from('folders').select('id, name, space_id').is('archived_at', null).order('position').order('id').range(de, ate)),
    todas((de, ate) => sb.from('lists').select('id, name, space_id, folder_id').is('archived_at', null).order('position').order('id').range(de, ate)),
  ])
  return {
    espacos: espacos.map((e) => ({ id: e.id, nome: e.name, paiId: e.parent_id, cor: e.color, icone: e.icon })),
    pastas: pastas.map((p) => ({ id: p.id, nome: p.name, espacoId: p.space_id })),
    listas: listas.map((l) => ({ id: l.id, nome: l.name, espacoId: l.space_id, pastaId: l.folder_id })),
  }
}

/** O banco já deixa um campo atravessar espaços (migração 98)? */
export async function alcanceEntreEspacos(sb: Supabase): Promise<boolean> {
  const { error } = await (sb as unknown as SupabaseClient).rpc('campos_alcance_ativo')
  return !error
}
const SEM_MIGRACAO = 'Para usar o campo em mais de um espaço, o banco precisa receber a atualização 98 (alcance dos campos). Nada foi mudado.'

async function lerCampo(sb: Supabase, campoId: string) {
  const { data, error } = await sb.from('custom_fields').select('id, space_id, config').eq('id', campoId).is('archived_at', null).maybeSingle()
  if (error) throw error
  return data ?? recusar('Campo não encontrado, arquivado ou sem acesso.')
}

/** Em que espaço o campo "mora": um só, ou nenhum quando aparece em vários. */
function casaDoCampo(destino: Alcance, locais: Locais, atual: string | null) {
  const dl = listasDoAlcance(locais.listas, locais.espacos)
  const alvo = dl.filter((l) => cobre(destino, l)).map((l) => locais.listas.find((x) => x.id === l.id)!)
  const espacos = new Set<string | null>([
    ...alvo.map((l) => l.espacoId),
    ...(destino.espacos ?? []),
    ...locais.pastas.filter((p) => destino.pastas?.includes(p.id)).map((p) => p.espacoId),
  ])
  const casa = destino.todos ? null : espacos.size === 1 ? [...espacos][0] : espacos.size === 0 ? atual : null
  const atravessa = casa === null && (!!destino.todos || [...espacos].some((e) => e !== null))
  return { alvo, casa, atravessa }
}

/** Antes de criar um campo já num local: recusa o que o banco ainda não aceita. */
export async function conferirDestino(sb: Supabase, destino: Alcance): Promise<void> {
  const { atravessa } = casaDoCampo(destino, await carregarLocais(sb), null)
  if (atravessa && !(await alcanceEntreEspacos(sb))) recusar(SEM_MIGRACAO)
}

/**
 * Passa o campo a aparecer exatamente em `destino`. Só as ligações com as listas mudam:
 * os valores preenchidos ficam no banco e voltam se o campo voltar para a lista.
 */
export async function definirLocais(sb: Supabase, campoId: string, destino: Alcance): Promise<void> {
  const campo = await lerCampo(sb, campoId)
  const locais = await carregarLocais(sb)
  const novo: Alcance = {
    todos: !!destino.todos,
    espacos: destino.todos ? [] : (destino.espacos ?? []).filter((id) => locais.espacos.some((e) => e.id === id)),
    pastas: destino.todos ? [] : (destino.pastas ?? []).filter((id) => locais.pastas.some((p) => p.id === id)),
    listas: destino.todos ? [] : (destino.listas ?? []).filter((id) => locais.listas.some((l) => l.id === id)),
    fora: (destino.fora ?? []).filter((id) => locais.listas.some((l) => l.id === id)),
  }
  const { alvo, casa, atravessa } = casaDoCampo(novo, locais, campo.space_id)
  if (atravessa && !(await alcanceEntreEspacos(sb))) recusar(SEM_MIGRACAO)

  const config = { ...(campo.config as Record<string, unknown>) }
  if (novo.todos || novo.espacos!.length || novo.pastas!.length || novo.listas!.length) config.alcance = novo
  else delete config.alcance
  const { data: mudou, error } = await sb.from('custom_fields').update({ space_id: casa, config: config as Json, updated_at: new Date().toISOString() }).eq('id', campoId).select('id')
  if (error) throw error
  if (!mudou.length) recusar('Sem permissão para mudar o local deste campo.')

  try {
    const atuais = await todas((de, ate) => sb.from('list_custom_fields').select('list_id').eq('field_id', campoId).order('list_id').range(de, ate))
    const tem = new Set(atuais.map((x) => x.list_id))
    const quer = new Set(alvo.map((l) => l.id))
    await inserirLigacoes(sb, campoId, [...quer].filter((l) => !tem.has(l)))
    // Ligações de listas arquivadas ficam como estão.
    const sobra = [...tem].filter((l) => !quer.has(l) && locais.listas.some((x) => x.id === l))
    for (let i = 0; i < sobra.length; i += 100) {
      const r = await sb.from('list_custom_fields').delete().eq('field_id', campoId).in('list_id', sobra.slice(i, i + 100))
      if (r.error) throw r.error
    }
  } catch (e) {
    await sb.from('custom_fields').update({ space_id: campo.space_id, config: campo.config }).eq('id', campoId)
    throw e
  }
}

/** Liga o campo ao fim de cada lista. */
async function inserirLigacoes(sb: Supabase, campoId: string, listaIds: string[]): Promise<void> {
  for (let i = 0; i < listaIds.length; i += 100) {
    const parte = listaIds.slice(i, i + 100)
    const posicoes = await todas((de, ate) => sb.from('list_custom_fields').select('list_id, position').in('list_id', parte).order('list_id').order('field_id').range(de, ate))
    const ultima = new Map<string, string>()
    for (const p of posicoes) if (p.position > (ultima.get(p.list_id) ?? '')) ultima.set(p.list_id, p.position)
    const { error } = await sb.from('list_custom_fields').insert(parte.map((l) => ({ list_id: l, field_id: campoId, position: posicaoEntre(ultima.get(l) ?? null, null) })))
    if (error) throw error
  }
}

async function listaNoAlcance(sb: Supabase, listaId: string) {
  const locais = await carregarLocais(sb)
  const lista = listasDoAlcance(locais.listas, locais.espacos).find((l) => l.id === listaId)
  return { locais, lista, linha: locais.listas.find((l) => l.id === listaId) }
}

async function gravarAlcance(sb: Supabase, campoId: string, config: unknown, alcance: Alcance) {
  const { data, error } = await sb.from('custom_fields').update({ config: { ...(config as Record<string, unknown>), alcance } as Json, updated_at: new Date().toISOString() }).eq('id', campoId).select('id')
  if (error) throw error
  if (!data.length) recusar('Este campo vem de uma pasta, de um espaço ou de todos os espaços: só quem gerencia o campo pode tirá-lo ou recolocá-lo nesta lista.')
}

/** Liga um campo a uma lista, mesmo que ele tenha sido tirado dela antes ou venha de outro espaço. */
export async function ligarCampoNaLista(sb: Supabase, listaId: string, campoId: string): Promise<void> {
  const campo = await lerCampo(sb, campoId)
  let alcance = lerAlcance(campo.config)
  const { data: lista, error } = await sb.from('lists').select('space_id').eq('id', listaId).single()
  if (error) throw error
  if (alcance.fora?.includes(listaId)) {
    alcance = { ...alcance, fora: alcance.fora.filter((l) => l !== listaId) }
    await gravarAlcance(sb, campoId, campo.config, alcance)
  }
  const { data: atuais, error: e2 } = await sb.from('list_custom_fields').select('list_id').eq('field_id', campoId)
  if (e2) throw e2
  if (atuais.some((x) => x.list_id === listaId)) return
  if (lista.space_id !== campo.space_id) {
    const { lista: daqui, locais } = await listaNoAlcance(sb, listaId)
    // De outro espaço: a lista entra nos locais do campo (precisa da migração 98).
    if (!(campo.space_id === null && daqui && cobre(alcance, daqui))) {
      const hoje = locaisDoCampo(alcance, atuais.map((x) => x.list_id), listasDoAlcance(locais.listas, locais.espacos))
      return definirLocais(sb, campoId, { ...hoje, listas: [...(hoje.listas ?? []), listaId] })
    }
  }
  await inserirLigacoes(sb, campoId, [listaId])
}

/** Tira o campo de uma lista. Se ele vinha da pasta ou do espaço, a lista fica anotada como exceção. */
export async function tirarCampoDaLista(sb: Supabase, listaId: string, campoId: string): Promise<void> {
  const { data: campo, error: e1 } = await sb.from('custom_fields').select('config').eq('id', campoId).maybeSingle()
  if (e1) throw e1
  let vinhaDoAlcance = false
  const alcance = lerAlcance(campo?.config)
  if (alcance.todos || alcance.espacos?.length || alcance.pastas?.length || alcance.listas?.length) {
    const { lista } = await listaNoAlcance(sb, listaId)
    if (lista && cobre(alcance, lista)) {
      vinhaDoAlcance = true
      const semEla = { ...alcance, listas: (alcance.listas ?? []).filter((l) => l !== listaId) }
      await gravarAlcance(sb, campoId, campo!.config, cobre(semEla, lista) ? { ...semEla, fora: [...(semEla.fora ?? []), listaId] } : semEla)
    }
  }
  const { data, error } = await sb.from('list_custom_fields').delete().eq('list_id', listaId).eq('field_id', campoId).select('field_id')
  if (error) throw error
  if (!data.length && !vinhaDoAlcance) throw new Error('O campo não está ligado a essa lista (ou sem permissão).')
}

/** Lista criada depois do alcance e antes da migração 98: liga na hora do primeiro valor. */
export async function ligarPeloAlcance(sb: Supabase, listaIds: string[], campoId: string): Promise<boolean> {
  const campo = await lerCampo(sb, campoId)
  const alcance = lerAlcance(campo.config)
  const locais = await carregarLocais(sb)
  const faltam = listasDoAlcance(locais.listas, locais.espacos).filter((l) => listaIds.includes(l.id) && cobre(alcance, l)).map((l) => l.id)
  if (!faltam.length) return false
  const { data, error } = await sb.from('list_custom_fields').select('list_id').eq('field_id', campoId).in('list_id', faltam)
  if (error) throw error
  const novas = faltam.filter((l) => !data.some((x) => x.list_id === l))
  if (!novas.length) return false
  await inserirLigacoes(sb, campoId, novas)
  return true
}
