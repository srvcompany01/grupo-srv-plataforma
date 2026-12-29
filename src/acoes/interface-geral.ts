'use server'

import { nomeDeCanal, NOME_CANAL } from '@/dominio/chat'
import { mensagemErro } from '@/dominio/erros-banco'
import { dataDeHoje } from '@/dominio/filtros'
import { exigirAdmin, exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { tentar, type Resultado } from '@/servicos/acao'
import * as agenda from '@/servicos/agenda'
import * as chat from '@/servicos/chat'
import * as financeiro from '@/servicos/financeiro'
import { eventosDoGoogle, sincronizarCompromisso } from '@/servicos/google-agenda'
import * as geral from '@/servicos/interface-geral'
import { registrarPresenca } from '@/servicos/time'
import type { ComId } from './interface'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const uuidOuNada = (v: string | null | undefined) => v == null || UUID.test(v)

async function comId(fn: () => Promise<string>): Promise<ComId> {
  try {
    return { id: await fn() }
  } catch (e) {
    console.error(e)
    return { erro: (e as { code?: string }).code === '23505' ? 'já existe um item com esse nome.' : mensagemErro(e) }
  }
}

/** Avisos, chat e equipe de agora. Também registra que a pessoa está com o site aberto. */
export async function vivoInterface(ativo: boolean): Promise<geral.Vivo> {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  await registrarPresenca(sb, ativo === true).catch(() => {})
  return geral.carregarVivo(sb, eu, dataDeHoje(new Date()))
}

/* ---------- Agenda ---------- */
export async function salvarEventoInterface(id: string | null, e: geral.MudancaEvento): Promise<ComId> {
  await exigirEquipe()
  if (!uuidOuNada(id) || !uuidOuNada(e.clienteId) || !uuidOuNada(e.categoriaId)) return { erro: 'Dados inválidos.' }
  const sb = await criarClienteServidor()
  return comId(async () => {
    const salvo = await geral.salvarEvento(sb, id, e)
    await sincronizarCompromisso(salvo)
    return salvo
  })
}

export async function atualizarCategoriaInterface(id: string, d: { nome?: string; cor?: string }): Promise<Resultado> {
  await exigirEquipe()
  if (!UUID.test(id) || (d.nome !== undefined && (!d.nome.trim() || d.nome.length > 40)) || (d.cor !== undefined && !/^#[0-9a-f]{6}$/i.test(d.cor))) return { erro: 'Dados inválidos.' }
  const sb = await criarClienteServidor()
  return tentar(() => agenda.atualizarEtiqueta(sb, 'categoria', id, d))
}

export async function eventosGoogleInterface(de: string, ate: string): Promise<{ id: string; dia: string; hora: string; titulo: string }[]> {
  const eu = await exigirEquipe()
  if (!DATA.test(de) || !DATA.test(ate)) return []
  return (await eventosDoGoogle(eu.id, de, ate)).map((o) => ({ id: o.id, titulo: o.titulo, ...geral.diaEHora(o) }))
}

/* ---------- Chat ---------- */
export async function enviarMensagemInterface(canalId: string, paiId: string | null, texto: string, mencoes: string[]): Promise<ComId> {
  await exigirEquipe()
  if (!UUID.test(canalId) || !uuidOuNada(paiId)) return { erro: 'Canal inválido.' }
  const corpo = texto.trim()
  if (!corpo || corpo.length > 8000) return { erro: 'Escreva uma mensagem de até 8000 caracteres.' }
  const sb = await criarClienteServidor()
  return comId(() => chat.enviarMensagem(sb, { canalId, paiId, texto: corpo, mencoes: mencoes.filter((m) => UUID.test(m)).slice(0, 30), anexos: [] }))
}

export async function criarCanalInterface(nome: string): Promise<ComId> {
  const eu = await exigirEquipe()
  const limpo = nomeDeCanal(nome)
  if (!NOME_CANAL.test(limpo)) return { erro: 'Dê um nome ao canal (letras, números e hífens).' }
  const sb = await criarClienteServidor()
  return comId(() => chat.criarCanal(sb, eu.id, { nome: limpo, descricao: '', privado: false, membros: [] }))
}

/** Conversa direta com a pessoa: acha a que existe ou cria. */
export async function conversaComInterface(outroId: string): Promise<ComId> {
  const eu = await exigirEquipe()
  if (!UUID.test(outroId) || outroId === eu.id) return { erro: 'Pessoa inválida.' }
  const nome = `dm-${[eu.id, outroId].map((id) => id.slice(0, 8)).sort().join('-')}`
  const sb = await criarClienteServidor()
  return comId(async () => {
    const { data, error } = await sb.from('chat_channels').select('id').eq('name', nome).maybeSingle()
    if (error) throw error
    return data?.id ?? chat.criarCanal(sb, eu.id, { nome, descricao: 'Conversa direta', privado: true, membros: [outroId] })
  })
}

/* ---------- Financeiro (só administrador) ---------- */
export async function salvarLancamentoInterface(id: string | null, l: financeiro.NovoLancamento): Promise<ComId> {
  await exigirAdmin()
  if (!uuidOuNada(id) || !uuidOuNada(l.clienteId) || !['entrada', 'saida'].includes(l.tipo)) return { erro: 'Dados inválidos.' }
  if (!Number.isSafeInteger(l.centavos) || l.centavos <= 0) return { erro: 'Informe um valor maior que zero.' }
  if (!DATA.test(l.data) || Number.isNaN(Date.parse(l.data))) return { erro: 'Data inválida.' }
  if (!l.categoria.trim() || l.categoria.length > 60) return { erro: 'Categoria inválida.' }
  if (l.descricao.length > 200) return { erro: 'A descrição passa de 200 caracteres.' }
  const sb = await criarClienteServidor()
  return comId(async () => {
    if (!id) return financeiro.criarLancamento(sb, l)
    await financeiro.atualizarLancamento(sb, id, l)
    return id
  })
}
