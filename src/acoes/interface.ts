'use server'

import { lerAparencia, type Aparencia } from '@/dominio/aparencia'
import { mensagemErro } from '@/dominio/erros-banco'
import { dataDeHoje } from '@/dominio/filtros'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { tentar, type Resultado } from '@/servicos/acao'
import { arquivarCampo, atualizarCampo, excluirCampo } from '@/servicos/campos-personalizados'
import type { StatusCliente } from '@/servicos/clientes-plataforma'
import { criarPasta } from '@/servicos/estrutura'
import * as interfaceNova from '@/servicos/interface'
import { carregarGeral, type Geral } from '@/servicos/interface-geral'
import { carregarEstrategias, type EstrategiaCarga } from '@/servicos/interface-estrategia'
import { carregarBlogDaEquipe, type BlogEquipe } from '@/servicos/interface-blog'
import { carregarMarketing, type Marketing } from '@/servicos/interface-marketing'
import { carregarExtras, type Extras } from '@/servicos/interface-extras'

// Ligação da interface com o banco. Tudo usa a sessão da pessoa: a RLS decide o que ela vê e altera.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export type ComId = { id?: string; erro?: string }

export async function carregarInterface(): Promise<interfaceNova.Carga & { geral: Geral; marketing: Marketing; blog: BlogEquipe | null; estrategias: Record<string, EstrategiaCarga> | null; extras: Extras }> {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const { data } = await sb.auth.getClaims()
  const hoje = dataDeHoje(new Date())
  const [base, geral, marketing, blog, estrategias, extras] = await Promise.all([interfaceNova.carregarDados(sb, eu, String(data?.claims?.email ?? '')), carregarGeral(sb, eu, hoje), carregarMarketing(sb, hoje), carregarBlogDaEquipe(sb), carregarEstrategias(sb), carregarExtras(sb, eu.id)])
  return { ...base, geral, marketing, blog, estrategias, extras }
}

export async function detalhesTarefa(id: string): Promise<interfaceNova.DetalhesTarefa | null> {
  await exigirEquipe()
  if (!UUID.test(id)) return null
  try {
    return await interfaceNova.buscarDetalhes(await criarClienteServidor(), id)
  } catch (e) {
    console.error(e)
    return null
  }
}

async function comId(fn: () => Promise<string>): Promise<ComId> {
  try {
    return { id: await fn() }
  } catch (e) {
    console.error(e)
    return { erro: mensagemErro(e) }
  }
}

export async function criarTarefaInterface(t: interfaceNova.NovaTarefa): Promise<ComId> {
  await exigirEquipe()
  if (!t.titulo.trim()) return { erro: 'Dê um título à tarefa.' }
  try {
    const r = await interfaceNova.criarTarefaCompleta(await criarClienteServidor(), t)
    if (r.incompleta) console.error(r.incompleta)
    return { id: r.id, erro: r.incompleta ? `a tarefa foi criada, mas parte dos dados não entrou (${mensagemErro(r.incompleta)})` : undefined }
  } catch (e) {
    console.error(e)
    return { erro: mensagemErro(e) }
  }
}

export async function criarClienteInterface(nome: string, cor: string): Promise<ComId> {
  await exigirEquipe()
  if (!nome.trim()) return { erro: 'Informe o nome do cliente.' }
  const sb = await criarClienteServidor()
  return comId(() => interfaceNova.criarClienteSimples(sb, nome.trim().slice(0, 120), /^#[0-9a-f]{6}$/i.test(cor) ? cor : '#64748b'))
}

/** Grava só nome, e-mail e situação: o resto do cadastro fica como está. */
export async function salvarCadastroInterface(id: string, d: { nome?: string; email?: string; status?: StatusCliente }): Promise<Resultado> {
  await exigirEquipe()
  if (!UUID.test(id)) return { erro: 'Cliente inválido.' }
  if (d.status && !['ativo', 'pausado', 'encerrado'].includes(d.status)) return { erro: 'Situação inválida.' }
  const sb = await criarClienteServidor()
  return tentar(() => interfaceNova.atualizarCadastro(sb, id, { nome: d.nome, email: d.email, status: d.status }))
}

export async function criarPastaInterface(espacoId: string | null, nome: string): Promise<ComId> {
  await exigirEquipe()
  if (!nome.trim()) return { erro: 'Informe o nome da pasta.' }
  const sb = await criarClienteServidor()
  return comId(() => criarPasta(sb, espacoId, nome.trim(), { cor: '#70262d', icone: 'layers-3', emoji: null }))
}

export async function criarListaInterface(d: { espacoId: string | null; pastaId: string | null; nome: string }) {
  await exigirEquipe()
  if (!d.nome.trim()) return { erro: 'Informe o nome da lista.' }
  const sb = await criarClienteServidor()
  try {
    return await interfaceNova.criarListaComStatus(sb, { espacoId: d.espacoId, pastaId: d.pastaId, nome: d.nome.trim() })
  } catch (e) {
    console.error(e)
    return { erro: mensagemErro(e) }
  }
}

export async function atualizarCampoInterface(id: string, d: { nome?: string; opcoes?: string[]; cor?: string; icone?: string; cores?: Record<string, string>; efeitos?: Record<string, Aparencia>; conta?: { formula: string; formato: 'auto' | 'numero' | 'moeda' | 'percentual'; decimals: number | null } }): Promise<Resultado> {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  const efeitos = d.efeitos ? Object.fromEntries(Object.entries(d.efeitos).flatMap(([o, a]) => { const lida = lerAparencia(a); return lida ? [[o, lida]] : []; })) : undefined
  const configuracao = d.opcoes || d.conta || d.cores || efeitos ? { ...(d.opcoes ? { options: d.opcoes } : {}), ...(d.cores ? { optionColors: d.cores } : {}), ...(efeitos ? { optionEffects: efeitos } : {}), ...(d.conta ? { formula: String(d.conta.formula).slice(0, 4000), formato: d.conta.formato, decimals: d.conta.decimals as number } : {}) } : undefined
  return tentar(() => atualizarCampo(sb, id, { nome: d.nome, cor: d.cor, icone: d.icone, configuracao }))
}

export async function arquivarCampoInterface(id: string): Promise<Resultado> {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  return tentar(() => arquivarCampo(sb, id))
}

export async function excluirCampoInterface(id: string): Promise<Resultado> {
  const eu = await exigirEquipe()
  if (eu.papel !== 'admin') return { erro: 'Só o administrador pode excluir um campo de vez.' }
  const sb = await criarClienteServidor()
  return tentar(() => excluirCampo(sb, id))
}

export async function favoritarListaInterface(listaId: string, favorita: boolean): Promise<Resultado> {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  return tentar(() => interfaceNova.definirFavorita(sb, eu.id, listaId, favorita))
}

const VISOES = ['lista', 'calendario', 'kanban', 'tabela', 'galeria', 'cronograma', 'carga', 'atividade', 'painel', 'documentos']

export async function criarVisaoInterface(d: { listaId: string; tipo: string; privada: boolean; fixada: boolean }): Promise<ComId> {
  const eu = await exigirEquipe()
  if (!VISOES.includes(d.tipo)) return { erro: 'Visualização inválida.' }
  const sb = await criarClienteServidor()
  return comId(() => interfaceNova.criarVisao(sb, eu.id, { ...d, tipo: d.tipo as interfaceNova.VisaoTarefas }))
}

export async function mudarVisaoInterface(id: string, d: { fixada?: boolean; privada?: boolean }): Promise<Resultado> {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  return tentar(async () => {
    if (d.fixada !== undefined) await interfaceNova.definirFixada(sb, id, d.fixada)
    if (d.privada !== undefined) {
      const { error } = await sb.from('list_views').update({ is_private: d.privada }).eq('id', id)
      if (error) throw error
    }
  })
}

export async function excluirVisaoInterface(id: string): Promise<Resultado> {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  return tentar(() => interfaceNova.excluirVisao(sb, id))
}

