'use server'

/** Gerenciador de campos: onde cada campo aparece. */
import { definirAparencia } from '@/servicos/aparencia'
import type { Aparencia } from '@/dominio/aparencia'
import { revalidatePath } from 'next/cache'
import { lerAlcance, listasDoAlcance, locaisDoCampo, type Alcance } from '@/dominio/alcance'
import { limparOpcoes, normalizarHex } from '@/dominio/campos-gestao'
import { configuracaoPadrao, TIPOS_CAMPO, type ConfigCampo, type TipoCampoPersonalizado } from '@/dominio/personalizacao'
import { posicaoEntre } from '@/dominio/posicao'
import { exigirAdmin, exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import type { Json } from '@/infra/supabase/tipos'
import { tentar, type Resultado } from '@/servicos/acao'
import { carregarLocais, conferirDestino, definirLocais } from '@/servicos/campos-alcance'
import { atualizarCampo, listarCamposDaLista } from '@/servicos/campos-personalizados'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const limpo = (d: Alcance): Alcance => {
  const ids = (v: string[] | undefined) => (v ?? []).filter((x) => typeof x === 'string' && UUID.test(x))
  return { todos: d.todos === true, espacos: ids(d.espacos), pastas: ids(d.pastas), listas: ids(d.listas), fora: ids(d.fora) }
}

export async function definirLocaisAcao(campoId: string, destino: Alcance): Promise<Resultado> {
  await exigirAdmin()
  if (!UUID.test(campoId)) return { erro: 'Campo inválido.' }
  const sb = await criarClienteServidor()
  const r = await tentar(() => definirLocais(sb, campoId, limpo(destino)), 'Local do campo atualizado. Os valores preenchidos foram mantidos.')
  revalidatePath('/', 'layout')
  return r
}

/** Acrescenta o campo a mais um lugar, sem tirar dos outros. */
export async function adicionarAoLocalAcao(campoId: string, local: { tipo: 'espaco' | 'pasta' | 'lista'; id: string }): Promise<Resultado> {
  await exigirAdmin()
  if (!UUID.test(campoId) || !UUID.test(local.id)) return { erro: 'Campo ou local inválido.' }
  const sb = await criarClienteServidor()
  const r = await tentar(async () => {
    const atual = await locaisAtuais(sb, campoId)
    const chave = local.tipo === 'espaco' ? 'espacos' : local.tipo === 'pasta' ? 'pastas' : 'listas'
    await definirLocais(sb, campoId, { ...atual, [chave]: [...new Set([...(atual[chave] ?? []), local.id])], fora: (atual.fora ?? []).filter((l) => l !== local.id) })
  }, 'Campo adicionado a este local.')
  revalidatePath('/', 'layout')
  return r
}

async function locaisAtuais(sb: Awaited<ReturnType<typeof criarClienteServidor>>, campoId: string): Promise<Alcance> {
  const [campo, ligacoes, locais] = await Promise.all([
    sb.from('custom_fields').select('config').eq('id', campoId).single(),
    sb.from('list_custom_fields').select('list_id').eq('field_id', campoId),
    carregarLocais(sb),
  ])
  if (campo.error) throw campo.error
  if (ligacoes.error) throw ligacoes.error
  return locaisDoCampo(lerAlcance(campo.data.config), ligacoes.data.map((l) => l.list_id), listasDoAlcance(locais.listas, locais.espacos))
}

export type NivelDoCampo = 'lista' | 'pasta' | 'espaco' | 'todos'

/** Aberto de dentro da lista: joga o campo para a pasta, o espaço ou todos os espaços (ou volta para só esta lista). */
export async function moverCampoDaListaAcao(campoId: string, listaId: string, nivel: NivelDoCampo): Promise<Resultado> {
  await exigirAdmin()
  if (!UUID.test(campoId) || !UUID.test(listaId)) return { erro: 'Campo ou lista inválidos.' }
  const sb = await criarClienteServidor()
  const r = await tentar(async () => {
    const lista = (await carregarLocais(sb)).listas.find((l) => l.id === listaId)
    if (!lista) throw { code: 'P0001', message: 'Lista não encontrada.' }
    if (nivel === 'todos') return definirLocais(sb, campoId, { todos: true })
    if (nivel === 'pasta' && !lista.pastaId) throw { code: 'P0001', message: 'Esta lista não está numa pasta.' }
    if (nivel === 'espaco' && !lista.espacoId) throw { code: 'P0001', message: 'Esta lista não está num espaço.' }
    // Troca só o que diz respeito a esta lista: os locais do campo em outras pastas e espaços continuam.
    const atual = await locaisAtuais(sb, campoId)
    const sem = (v: string[] | undefined, id: string | null) => (v ?? []).filter((x) => x !== id)
    const destino: Alcance = { espacos: atual.espacos ?? [], pastas: atual.pastas ?? [], listas: atual.listas ?? [], fora: sem(atual.fora, listaId) }
    if (nivel === 'espaco') destino.espacos = [...sem(destino.espacos, lista.espacoId), lista.espacoId!]
    if (nivel === 'pasta') {
      destino.espacos = sem(destino.espacos, lista.espacoId)
      destino.pastas = [...sem(destino.pastas, lista.pastaId), lista.pastaId!]
    }
    if (nivel === 'lista') {
      destino.espacos = sem(destino.espacos, lista.espacoId)
      destino.pastas = sem(destino.pastas, lista.pastaId)
      destino.listas = [...sem(destino.listas, listaId), listaId]
    }
    await definirLocais(sb, campoId, destino)
  }, 'Local do campo atualizado. Os valores preenchidos foram mantidos.')
  revalidatePath('/', 'layout')
  return r
}

export type NovoCampo = { tipo: TipoCampoPersonalizado; nome: string; cor: string; icone: string; configuracao: ConfigCampo; locais: Alcance; aparencia?: Aparencia | null }

/** "Criar novo" do gerenciador: o campo já nasce nos locais escolhidos. */
export async function criarCampoNosLocaisAcao(d: NovoCampo): Promise<Resultado> {
  const eu = await exigirAdmin()
  const nome = d.nome.trim()
  if (!nome || nome.length > 80) return { erro: 'O nome deve ter de 1 a 80 caracteres.' }
  if (!TIPOS_CAMPO.has(d.tipo)) return { erro: 'Tipo de campo inválido.' }
  const cor = normalizarHex(d.cor)
  if (!cor) return { erro: 'Cor inválida. Use o formato #RRGGBB.' }
  if (!/^[a-z0-9-]{1,40}$/.test(d.icone)) return { erro: 'Ícone inválido.' }
  const destino = limpo(d.locais)
  const sb = await criarClienteServidor()
  let semEfeito = false
  const r = await tentar(async () => {
    await conferirDestino(sb, destino)
    const { data: ultimos, error: e1 } = await sb.from('custom_fields').select('position').order('position', { ascending: false }).limit(1)
    if (e1) throw e1
    // Nasce no espaço do primeiro local (ou na raiz); definirLocais acerta em seguida.
    const locais = await carregarLocais(sb)
    const espaco = destino.todos ? null
      : destino.espacos?.[0] ?? locais.pastas.find((p) => p.id === destino.pastas?.[0])?.espacoId ?? locais.listas.find((l) => l.id === destino.listas?.[0])?.espacoId ?? null
    const { data, error } = await sb.from('custom_fields').insert({
      space_id: espaco, name: nome, type: d.tipo, color: cor, icon: d.icone, position: posicaoEntre(ultimos[0]?.position ?? null, null),
      config: limparOpcoes({ ...configuracaoPadrao(d.tipo), ...d.configuracao, alcance: undefined, criadoPor: eu.id }) as Json,
    }).select('id').single()
    if (error) throw error
    await definirLocais(sb, data.id, destino)
    if (d.aparencia) await definirAparencia(sb, eu.id, `campo:${data.id}`, d.aparencia).catch(() => { semEfeito = true })
  }, 'Campo criado.')
  revalidatePath('/', 'layout')
  return semEfeito && !r?.erro ? { ok: 'Campo criado. O efeito da cor só grava depois da atualização do banco.' } : r
}

/** Edita nome, cor, ícone e configuração; o local é mudado à parte. */
export async function editarCampoAcao(campoId: string, d: { nome: string; cor: string; icone: string; configuracao: ConfigCampo; aparencia?: Aparencia | null }): Promise<Resultado> {
  const eu = await exigirAdmin()
  if (!UUID.test(campoId)) return { erro: 'Campo inválido.' }
  const sb = await criarClienteServidor()
  const { alcance: _a, criadoPor: _c, ...configuracao } = d.configuracao
  const { aparencia, ...dados } = d
  let semEfeito = false
  const r = await tentar(async () => {
    await atualizarCampo(sb, campoId, { ...dados, configuracao })
    if (aparencia !== undefined) await definirAparencia(sb, eu.id, `campo:${campoId}`, aparencia).catch(() => { semEfeito = true })
  }, 'Campo atualizado.')
  revalidatePath('/', 'layout')
  return semEfeito && !r?.erro ? { ok: 'Campo atualizado. O efeito da cor só grava depois da atualização do banco.' } : r
}

export async function camposDaListaComLocalAcao(listaId: string) {
  const eu = await exigirEquipe()
  if (!UUID.test(listaId)) return null
  const sb = await criarClienteServidor()
  const [campos, locais] = await Promise.all([listarCamposDaLista(sb, listaId), carregarLocais(sb)])
  const lista = locais.listas.find((l) => l.id === listaId)
  if (!lista) return null
  const [daqui] = listasDoAlcance([lista], locais.espacos)
  const pasta = locais.pastas.find((p) => p.id === lista.pastaId)?.nome ?? null
  const espaco = locais.espacos.find((e) => e.id === lista.espacoId)?.nome ?? null
  return {
    podeMudar: eu.papel === 'admin',
    pasta,
    espaco,
    campos: campos.map((c) => {
      const a = lerAlcance(c.configuracao)
      const nivel: NivelDoCampo = a.todos ? 'todos' : daqui.espacos.some((e) => a.espacos?.includes(e)) ? 'espaco' : lista.pastaId && a.pastas?.includes(lista.pastaId) ? 'pasta' : 'lista'
      return { id: c.id, nome: c.nome, tipo: c.tipo, nivel }
    }),
  }
}
