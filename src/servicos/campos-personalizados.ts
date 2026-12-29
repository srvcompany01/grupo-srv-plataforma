import { cobre, lerAlcance, listasDoAlcance } from '@/dominio/alcance'
import { limparOpcoes, normalizarHex } from '@/dominio/campos-gestao'
import { dataDeHoje } from '@/dominio/filtros'
import { calcularCampoDeFormula, valorNaFormula, type AmbienteDeFormula, type TarefaDeFormula } from '@/dominio/formula-campos'
import { dataIso, ehData, type Valor } from '@/dominio/formulas'
import { calcularFormula, configuracaoPadrao, type ConfigCampo, type DefinicaoCampo, type TipoCampoPersonalizado } from '@/dominio/personalizacao'
import { posicaoEntre } from '@/dominio/posicao'
import type { TarefaResumo } from '@/dominio/tarefas'
import type { Supabase } from '@/infra/supabase/servidor'
import type { Json } from '@/infra/supabase/tipos'
import { carregarLocais, ligarCampoNaLista, ligarPeloAlcance, tirarCampoDaLista } from './campos-alcance'
import { dados } from './resultado'

type LinhaCampo = {
  id: string
  space_id: string | null
  name: string
  type: string
  config: Json
  color: string
  icon: string
}

function paraCampo(campo: LinhaCampo): DefinicaoCampo {
  return {
    id: campo.id,
    espacoId: campo.space_id,
    nome: campo.name,
    tipo: campo.type as TipoCampoPersonalizado,
    configuracao: campo.config as ConfigCampo,
    cor: campo.color,
    icone: campo.icon,
  }
}

export async function listarCamposDoEspaco(sb: Supabase, espacoId: string): Promise<DefinicaoCampo[]> {
  const linhas = dados(
    await sb
      .from('custom_fields')
      .select('id, space_id, name, type, config, color, icon')
      .eq('space_id', espacoId)
      .is('archived_at', null)
      .order('position'),
  )
  return (linhas as LinhaCampo[]).map(paraCampo)
}

/** Campos reutilizáveis disponíveis no mesmo contexto da lista, inclusive na raiz. */
export async function listarCamposDoContexto(sb: Supabase, espacoId: string | null): Promise<DefinicaoCampo[]> {
  let consulta = sb
    .from('custom_fields')
    .select('id, space_id, name, type, config, color, icon')
    .is('archived_at', null)
    .order('position')
  consulta = espacoId ? consulta.eq('space_id', espacoId) : consulta.is('space_id', null)
  return (dados(await consulta) as LinhaCampo[]).map(paraCampo)
}

export async function listarCamposDaLista(sb: Supabase, listaId: string): Promise<DefinicaoCampo[]> {
  const linhas = dados(
    await sb
      .from('list_custom_fields')
      .select('position, custom_fields!inner(id, space_id, name, type, config, color, icon, archived_at)')
      .eq('list_id', listaId)
      .is('custom_fields.archived_at', null)
      .order('position'),
  ) as unknown as { custom_fields: LinhaCampo | null }[]
  const ligados = linhas.flatMap((linha) => (linha.custom_fields ? [paraCampo(linha.custom_fields)] : []))
  return [...ligados, ...(await camposSoPeloAlcance(sb, listaId, new Set(ligados.map((c) => c.id))))]
}

/** Campos que a pasta, o espaço ou "todos os espaços" trazem para uma lista criada depois. */
async function camposSoPeloAlcance(sb: Supabase, listaId: string, jaTem: Set<string>): Promise<DefinicaoCampo[]> {
  const linhas = dados(
    await sb.from('custom_fields').select('id, space_id, name, type, config, color, icon').not('config->alcance', 'is', null).is('archived_at', null).order('position'),
  ) as LinhaCampo[]
  const candidatos = linhas.filter((c) => !jaTem.has(c.id))
  if (!candidatos.length) return []
  const locais = await carregarLocais(sb)
  const lista = listasDoAlcance(locais.listas, locais.espacos).find((l) => l.id === listaId)
  return lista ? candidatos.filter((c) => cobre(lerAlcance(c.config), lista)).map(paraCampo) : []
}

export async function listarCamposDaTarefa(sb: Supabase, tarefaId: string, listaId: string): Promise<DefinicaoCampo[]> {
  const [campos, valores, subtarefas] = await Promise.all([
    listarCamposDaLista(sb, listaId),
    sb.from('task_custom_field_values').select('field_id, value').eq('task_id', tarefaId),
    sb.from('tasks').select('id, completed_at').eq('parent_task_id', tarefaId).is('archived_at', null),
  ])
  if (valores.error) throw valores.error
  if (subtarefas.error) throw subtarefas.error
  const mapa = new Map<string, Json | null>((valores.data ?? []).map((item) => [item.field_id, item.value]))
  const total = subtarefas.data.length
  const progresso = total ? Math.round((subtarefas.data.filter((item) => !!item.completed_at).length / total) * 100) : 0

  for (const campo of campos) {
    if (campo.tipo === 'progress_auto') mapa.set(campo.id, progresso)
    campo.valor = mapa.get(campo.id) ?? null
  }
  if (campos.some((c) => c.tipo === 'formula')) {
    const tarefa = await tarefaParaFormula(sb, tarefaId)
    calcularFormulas(campos, mapa, tarefa)
    for (const campo of campos) if (campo.tipo === 'formula') campo.valor = mapa.get(campo.id) ?? null
  }
  return campos
}

async function tarefaParaFormula(sb: Supabase, tarefaId: string): Promise<TarefaDeFormula> {
  const { data: t, error } = await sb
    .from('tasks')
    .select('title, start_date, due_date, priority, status_id, created_at, completed_at, estimate_minutes, clients(name)')
    .eq('id', tarefaId)
    .single()
  if (error) throw error
  const [status, tempos] = await Promise.all([
    sb.from('list_statuses').select('name').eq('id', t.status_id).maybeSingle(),
    sb.from('time_entries').select('duration_seconds').eq('task_id', tarefaId),
  ])
  if (status.error) throw status.error
  if (tempos.error) throw tempos.error
  return {
    titulo: t.title, inicio: t.start_date, vencimento: t.due_date, criadaEm: t.created_at, prioridade: t.priority, status: status.data?.name,
    concluida: !!t.completed_at, estimativaHoras: t.estimate_minutes == null ? null : t.estimate_minutes / 60,
    rastreadoHoras: (tempos.data ?? []).reduce((s, x) => s + (x.duration_seconds ?? 0), 0) / 3600,
    cliente: (t.clients as unknown as { name: string } | null)?.name,
  }
}

/** Calcula as fórmulas sobre os valores já carregados. Erro na fórmula deixa o valor vazio. */
function calcularFormulas(campos: DefinicaoCampo[], valores: Map<string, Json | null>, tarefa: TarefaDeFormula): void {
  const ambiente: AmbienteDeFormula = {
    tarefa,
    hoje: dataDeHoje(new Date()),
    campos: campos.map((c) => ({ id: c.id, nome: c.nome, tipo: c.tipo, formula: c.configuracao.formula })),
    valorDe: (c) => valorNaFormula(c.tipo, valores.get(c.id)),
  }
  const calculados = campos.filter((c) => c.tipo === 'formula').map((c): [string, Json | null] => {
    // Campos antigos (operação sobre campos escolhidos) continuam como eram.
    if (!c.configuracao.formula && c.configuracao.sourceFields?.length) return [c.id, calcularFormula(c.configuracao, valores)]
    const r = calcularCampoDeFormula(ambiente.campos.find((x) => x.id === c.id)!, ambiente)
    return [c.id, r.ok ? paraJson(r.valor) : null]
  })
  for (const [id, v] of calculados) valores.set(id, v)
}
const paraJson = (v: Valor): Json => (ehData(v) ? dataIso(v) : Array.isArray(v) ? v.map(paraJson) : v)

type LinhaValor = { task_id: string; field_id: string; value: Json }

/**
 * Anexa os valores tipados às tarefas para que a visão de lista use exatamente a
 * mesma fonte do painel da tarefa. Fórmulas e progresso automático são calculados
 * na leitura, sem duplicar resultados derivados no banco.
 */
export function anexarValoresPersonalizados(
  tarefas: TarefaResumo[],
  campos: DefinicaoCampo[],
  linhas: LinhaValor[],
): TarefaResumo[] {
  const porTarefa = new Map<string, Map<string, Json | null>>()
  for (const tarefa of tarefas) porTarefa.set(tarefa.id, new Map())
  for (const linha of linhas) porTarefa.get(linha.task_id)?.set(linha.field_id, linha.value)

  const filhos = new Map<string, TarefaResumo[]>()
  for (const tarefa of tarefas) {
    if (tarefa.paiId) filhos.set(tarefa.paiId, [...(filhos.get(tarefa.paiId) ?? []), tarefa])
  }

  return tarefas.map((tarefa) => {
    const valores = porTarefa.get(tarefa.id) ?? new Map<string, Json | null>()
    const subtarefas = filhos.get(tarefa.id) ?? []
    const concluidas = subtarefas.filter((item) => !!item.concluidaEm).length
    for (const campo of campos) {
      if (campo.tipo === 'progress_auto') valores.set(campo.id, subtarefas.length ? Math.round((concluidas / subtarefas.length) * 100) : 0)
    }
    if (campos.some((c) => c.tipo === 'formula')) calcularFormulas(campos, valores, {
      titulo: tarefa.titulo, inicio: tarefa.inicio, vencimento: tarefa.prazo, criadaEm: tarefa.criadaEm, prioridade: tarefa.prioridade,
      concluida: !!tarefa.concluidaEm, estimativaHoras: tarefa.estimativaMin == null ? null : tarefa.estimativaMin / 60,
      rastreadoHoras: tarefa.tempoSeg == null ? null : tarefa.tempoSeg / 3600, responsaveis: tarefa.responsaveis.map((r) => r.nome),
      cliente: tarefa.clienteNome, etiquetas: tarefa.tags.map((x) => x.nome),
    })
    return { ...tarefa, camposPersonalizados: Object.fromEntries(valores) }
  })
}

export async function carregarValoresPersonalizados(
  sb: Supabase,
  tarefas: TarefaResumo[],
  campos: DefinicaoCampo[],
): Promise<TarefaResumo[]> {
  if (!tarefas.length || !campos.length) return tarefas
  const linhas = dados(
    await sb
      .from('task_custom_field_values')
      .select('task_id, field_id, value')
      .in('task_id', tarefas.map((tarefa) => tarefa.id))
      .in('field_id', campos.map((campo) => campo.id)),
  ) as LinhaValor[]
  return anexarValoresPersonalizados(tarefas, campos, linhas)
}

/** Dados numéricos já normalizados para relatórios, somas, médias e séries. */
export async function valoresNumericosParaRelatorio(sb: Supabase, campoId: string) {
  return dados(
    await sb
      .from('task_custom_field_values')
      .select('task_id, number_value, updated_at')
      .eq('field_id', campoId)
      .not('number_value', 'is', null),
  )
}

/** Fonte tipada completa para painéis: cada tipo usa sua coluna normalizada. */
export async function valoresParaRelatorio(sb: Supabase, campoId: string) {
  return dados(
    await sb
      .from('task_custom_field_values')
      .select('task_id, field_id, value, number_value, text_value, date_value, boolean_value, updated_at')
      .eq('field_id', campoId),
  )
}

/** Liga um campo existente a uma lista (mesmo espaço; de outro espaço precisa da migração 98). */
export async function vincularCampoALista(sb: Supabase, listaId: string, campoId: string): Promise<void> {
  await ligarCampoNaLista(sb, listaId, campoId)
}

/** Cria o campo no espaço (ou na raiz) e já o liga à lista. Devolve o id do campo. */
export async function criarCampo(
  sb: Supabase,
  d: { espacoId: string | null; listaId: string; nome: string; tipo: TipoCampoPersonalizado; configuracao: ConfigCampo; cor: string; icone: string; criadoPor?: string },
): Promise<string> {
  let consulta = sb.from('custom_fields').select('position').order('position', { ascending: false }).limit(1)
  consulta = d.espacoId ? consulta.eq('space_id', d.espacoId) : consulta.is('space_id', null)
  const { data: ultimos, error: e1 } = await consulta
  if (e1) throw e1
  const { data, error } = await sb
    .from('custom_fields')
    .insert({
      space_id: d.espacoId,
      name: d.nome.trim(),
      type: d.tipo,
      config: limparOpcoes({ ...configuracaoPadrao(d.tipo), ...d.configuracao, ...(d.criadoPor ? { criadoPor: d.criadoPor } : {}) }) as Json,
      color: /^#[0-9a-f]{6}$/i.test(d.cor) ? d.cor : '#70262d',
      icon: d.icone,
      position: posicaoEntre(ultimos[0]?.position ?? null, null),
    })
    .select('id')
    .single()
  if (error) throw error
  await vincularCampoALista(sb, d.listaId, data.id)
  return data.id
}

const FORA_DA_LISTA = /disponível na lista/

/** Grava (ou apaga, se vazio) o valor de um campo numa tarefa. Devolve a lista da tarefa. */
export async function salvarValorDoCampo(sb: Supabase, tarefaId: string, campoId: string, valor: Json | null): Promise<string> {
  const { data: tarefa, error: e1 } = await sb.from('tasks').select('list_id').eq('id', tarefaId).single()
  if (e1) throw e1
  const vazio = valor == null || valor === '' || (Array.isArray(valor) && valor.length === 0)
  const gravar = () => vazio
    ? sb.from('task_custom_field_values').delete().eq('task_id', tarefaId).eq('field_id', campoId)
    : sb.from('task_custom_field_values').upsert({ task_id: tarefaId, field_id: campoId, value: valor })
  let { error } = await gravar()
  // Lista que só recebeu o campo pelo alcance: cria a ligação que o banco exige e tenta de novo.
  if (error && FORA_DA_LISTA.test(error.message) && (await ligarPeloAlcance(sb, [tarefa.list_id], campoId))) ({ error } = await gravar())
  if (error) throw error
  return tarefa.list_id
}

/** Grava (ou limpa, se vazio) o mesmo valor do campo em várias tarefas de uma vez. A trigger do banco valida cada uma. */
export async function salvarValorEmLote(sb: Supabase, tarefaIds: string[], campoId: string, valor: Json | null): Promise<void> {
  const vazio = valor == null || valor === '' || (Array.isArray(valor) && valor.length === 0)
  const gravar = () => vazio
    ? sb.from('task_custom_field_values').delete().in('task_id', tarefaIds).eq('field_id', campoId)
    : sb.from('task_custom_field_values').upsert(tarefaIds.map((id) => ({ task_id: id, field_id: campoId, value: valor })))
  let { error } = await gravar()
  if (error && FORA_DA_LISTA.test(error.message)) {
    const listas = dados(await sb.from('tasks').select('list_id').in('id', tarefaIds)).map((t) => t.list_id)
    if (await ligarPeloAlcance(sb, listas, campoId)) ({ error } = await gravar())
  }
  if (error) throw error
}

/** Edita nome, cor, ícone e/ou configuração (só o que vier; a configuração é mesclada). O tipo não muda. Exige ser gestor do espaço. */
export async function atualizarCampo(
  sb: Supabase,
  campoId: string,
  d: { nome?: string; cor?: string; icone?: string; configuracao?: ConfigCampo },
): Promise<void> {
  const { data: atual, error: e1 } = await sb.from('custom_fields').select('config').eq('id', campoId).is('archived_at', null).maybeSingle()
  if (e1) throw e1
  if (!atual) throw new Error('Campo não encontrado, arquivado ou sem acesso.')
  const mudancas: { name?: string; color?: string; icon?: string; config?: Json; updated_at: string } = { updated_at: new Date().toISOString() }
  if (d.nome !== undefined) {
    const nome = d.nome.trim()
    if (!nome || nome.length > 80) throw new Error('O nome deve ter de 1 a 80 caracteres.')
    mudancas.name = nome
  }
  if (d.cor !== undefined) {
    const cor = normalizarHex(d.cor)
    if (!cor) throw new Error('Cor inválida. Use o formato #RRGGBB.')
    mudancas.color = cor
  }
  if (d.icone !== undefined) {
    if (!/^[a-z0-9-]{1,40}$/.test(d.icone)) throw new Error('Ícone inválido.')
    mudancas.icon = d.icone
  }
  if (d.configuracao) mudancas.config = limparOpcoes({ ...(atual.config as ConfigCampo), ...d.configuracao }) as Json
  const { data, error } = await sb.from('custom_fields').update(mudancas).eq('id', campoId).select('id')
  if (error) throw error
  if (!data.length) throw new Error('Sem permissão para editar este campo (só gestor do espaço).')
}

/** Tira o campo de uma lista. Os valores já gravados nas tarefas continuam no banco. */
export async function desvincularCampoDaLista(sb: Supabase, listaId: string, campoId: string): Promise<void> {
  await tirarCampoDaLista(sb, listaId, campoId)
}

/** Arquiva o campo: some de todas as listas, mas os valores preenchidos são preservados. Não exclui. */
export async function arquivarCampo(sb: Supabase, campoId: string): Promise<void> {
  const { data, error } = await sb.from('custom_fields').update({ archived_at: new Date().toISOString() }).eq('id', campoId).is('archived_at', null).select('id')
  if (error) throw error
  if (!data.length) throw new Error('Campo não encontrado, já arquivado ou sem permissão (só gestor do espaço).')
}

/**
 * Exclui o campo de vez: o banco apaga junto os vínculos com as listas e os valores das tarefas.
 * Quem chama precisa enxergar os formulários (admin): campo que é pergunta de formulário não sai, senão o envio quebraria.
 */
export async function excluirCampo(sb: Supabase, campoId: string): Promise<void> {
  const formularios = await sb.from('forms').select('*').is('archived_at', null)
  if (formularios.error) throw formularios.error
  const usa = (campos: unknown) => Array.isArray(campos) && campos.some((c) => (c as { key?: string }).key === campoId)
  const nomes = formularios.data.filter((f) => usa(f.fields) || usa((f.draft as { campos?: unknown } | null)?.campos)).map((f) => `“${f.name}”`)
  // P0001 = mensagem de regra: chega à tela como está escrita.
  const recusar = (mensagem: string) => Object.assign(new Error(mensagem), { code: 'P0001' })
  if (nomes.length) throw recusar(`Este campo é uma pergunta do formulário ${nomes.join(', ')}. Tire a pergunta em Formulários, publique e exclua o campo de novo.`)
  const { data, error } = await sb.from('custom_fields').delete().eq('id', campoId).select('id')
  if (error) throw error
  if (!data.length) throw recusar('campo não encontrado ou sem permissão para excluir.')
}
