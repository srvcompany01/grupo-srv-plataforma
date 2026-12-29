import type { Aparencias } from '@/dominio/aparencia'
import { lerAparencias } from '@/dominio/aparencia'
import type { Supabase } from '@/infra/supabase/servidor'
import { definirAparencia, lerEfeitos } from './aparencia'
import { criarPasta } from './estrutura'

// Duplicar pasta e espaço: copia a estrutura (pastas, listas, status e campos). As tarefas NÃO vão junto.
// Sempre pelo cliente do usuário: vale a RLS.

/** Leva o efeito da cor do original para a cópia. Sem a migração 94 não há o que copiar. */
async function copiarEfeitos(sb: Supabase, userId: string, pares: [string, string][]) {
  try {
    const mapa: Aparencias = lerAparencias(await lerEfeitos(sb))
    for (const [de, para] of pares) if (mapa[de]) await definirAparencia(sb, userId, para, mapa[de])
  } catch (e) {
    console.error(e)
  }
}

/** `duplicar_lista` copia status e campos; aqui ela volta ao nome original e vai para o lugar novo. */
async function copiarLista(sb: Supabase, lista: { id: string; name: string; position: string }, destino: { folder_id: string | null; space_id?: string }, campos?: Map<string, string>) {
  const { data: nova, error } = await sb.rpc('duplicar_lista', { p_list: lista.id })
  if (error) throw error
  // Em outro espaço, as colunas passam a apontar para as cópias dos campos (o banco exige o mesmo espaço).
  let ligacoes: { field_id: string; position: string }[] = []
  if (campos) {
    const r = await sb.from('list_custom_fields').select('field_id, position').eq('list_id', nova)
    if (r.error) throw r.error
    ligacoes = r.data
    const apagado = await sb.from('list_custom_fields').delete().eq('list_id', nova)
    if (apagado.error) throw apagado.error
  }
  const mudado = await sb.from('lists').update({ name: lista.name, position: lista.position, ...destino }).eq('id', nova)
  if (mudado.error) throw mudado.error
  const novas = ligacoes.flatMap((l) => (campos?.has(l.field_id) ? [{ list_id: nova as string, field_id: campos.get(l.field_id)!, position: l.position }] : []))
  if (novas.length) {
    const r = await sb.from('list_custom_fields').insert(novas)
    if (r.error) throw r.error
  }
  return nova as string
}

export async function duplicarPasta(sb: Supabase, userId: string, pastaId: string): Promise<string> {
  const { data: origem, error } = await sb.from('folders').select('space_id, name, color, icon, emoji').eq('id', pastaId).is('archived_at', null).single()
  if (error) throw error
  const nova = await criarPasta(sb, origem.space_id, `${origem.name} (cópia)`, { cor: origem.color, icone: origem.icon, emoji: origem.emoji })
  const listas = await sb.from('lists').select('id, name, position').eq('folder_id', pastaId).is('archived_at', null).order('position')
  if (listas.error) throw listas.error
  const pares: [string, string][] = [[`pasta:${pastaId}`, `pasta:${nova}`]]
  for (const l of listas.data) pares.push([`lista:${l.id}`, `lista:${await copiarLista(sb, l, { folder_id: nova })}`])
  await copiarEfeitos(sb, userId, pares)
  return nova
}

/** Espaço novo com as mesmas pessoas, etiquetas, campos, pastas e listas. Sub-espaços não são copiados. */
export async function duplicarEspaco(sb: Supabase, userId: string, espacoId: string): Promise<string> {
  const { data: origem, error } = await sb.from('spaces').select('name, description, color, icon, emoji, parent_id, position, team_open').eq('id', espacoId).is('archived_at', null).single()
  if (error) throw error
  const criado = await sb.from('spaces').insert({
    name: `${origem.name} (cópia)`, description: origem.description, color: origem.color, icon: origem.icon, emoji: origem.emoji,
    parent_id: origem.parent_id, team_open: origem.team_open,
    // Logo depois do original, como `duplicar_lista` faz com as listas.
    position: `${origem.position}V`,
  }).select('id').single()
  if (criado.error) throw criado.error
  const novo = criado.data.id
  const pares: [string, string][] = [[`espaco:${espacoId}`, `espaco:${novo}`]]

  const membros = await sb.from('space_members').select('user_id, role').eq('space_id', espacoId)
  if (membros.error) throw membros.error
  if (membros.data.length) {
    const r = await sb.from('space_members').upsert(membros.data.map((m) => ({ space_id: novo, user_id: m.user_id, role: m.role })))
    if (r.error) throw r.error
  }
  const etiquetas = await sb.from('tags').select('name, color').eq('space_id', espacoId)
  if (etiquetas.error) throw etiquetas.error
  if (etiquetas.data.length) {
    const r = await sb.from('tags').insert(etiquetas.data.map((t) => ({ space_id: novo, name: t.name, color: t.color })))
    if (r.error) throw r.error
  }

  const campos = await sb.from('custom_fields').select('id, name, type, config, color, icon, position').eq('space_id', espacoId).is('archived_at', null)
  if (campos.error) throw campos.error
  const deCampo = new Map<string, string>()
  for (const c of campos.data) {
    const r = await sb.from('custom_fields').insert({ space_id: novo, name: c.name, type: c.type, config: c.config, color: c.color, icon: c.icon, position: c.position }).select('id').single()
    if (r.error) throw r.error
    deCampo.set(c.id, r.data.id)
    pares.push([`campo:${c.id}`, `campo:${r.data.id}`])
  }
  // Fórmulas apontam para outros campos pelo identificador: passam a apontar para as cópias.
  for (const c of campos.data) {
    const config = c.config as { sourceFields?: string[] } | null
    if (!config?.sourceFields?.length) continue
    const r = await sb.from('custom_fields').update({ config: { ...config, sourceFields: config.sourceFields.map((id) => deCampo.get(id) ?? id) } }).eq('id', deCampo.get(c.id)!)
    if (r.error) throw r.error
  }

  const pastas = await sb.from('folders').select('id, name, color, icon, emoji, position').eq('space_id', espacoId).is('archived_at', null).order('position')
  if (pastas.error) throw pastas.error
  const dePasta = new Map<string, string>()
  for (const p of pastas.data) {
    const r = await sb.from('folders').insert({ space_id: novo, name: p.name, color: p.color, icon: p.icon, emoji: p.emoji, position: p.position }).select('id').single()
    if (r.error) throw r.error
    dePasta.set(p.id, r.data.id)
    pares.push([`pasta:${p.id}`, `pasta:${r.data.id}`])
  }
  const listas = await sb.from('lists').select('id, name, position, folder_id').eq('space_id', espacoId).is('archived_at', null).order('position')
  if (listas.error) throw listas.error
  for (const l of listas.data) {
    const nova = await copiarLista(sb, l, { space_id: novo, folder_id: l.folder_id ? dePasta.get(l.folder_id) ?? null : null }, deCampo)
    pares.push([`lista:${l.id}`, `lista:${nova}`])
  }
  await copiarEfeitos(sb, userId, pares)
  return novo
}
