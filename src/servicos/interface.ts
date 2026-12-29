import type { Aparencia } from '@/dominio/aparencia'
import { descreverAtividade } from '@/dominio/atividade'
import type { NoEspaco, NoPasta } from '@/dominio/arvore-espacos'
import { dataDeHoje, lerFiltros } from '@/dominio/filtros'
import { completarLigacoes, lerAlcance, listasDoAlcance } from '@/dominio/alcance'
import type { ConfigCampo, TipoCampoPersonalizado } from '@/dominio/personalizacao'
import type { Frequencia } from '@/dominio/recorrencia'
import type { Prioridade, StatusLista } from '@/dominio/tarefas'
import type { Perfil } from '@/infra/supabase/sessao'
import type { Supabase } from '@/infra/supabase/servidor'
import type { Json } from '@/infra/supabase/tipos'
import { listarCamposCliente, valoresDosClientes } from './clientes-galeria'
import { atualizarCadastro, listarClientes, marcasDeTrabalhoDesde, type StatusCliente } from './clientes-plataforma'
import { listarComentarios } from './comentarios'
import { carregarPosts, type PostCarga } from './interface-posts'
import { listarModelos, type ModeloTarefa } from './modelos'
import { listarArvore } from './espacos'
import { criarLista } from './estrutura'
import { statusDasListas } from './listas'
import { dados } from './resultado'
import { atualizarTarefa, criarTarefa, definirTagCliente, listarAtividade, listarTarefas } from './tarefas'
import { listarEquipe } from './usuarios'
import { criarVisao, definirFixada, excluirVisao } from './visoes-lista'
import { definirFavorita, listasFavoritas } from './visoes'
import type { VisaoTarefas } from '@/dominio/filtros'

/** Tudo o que a interface precisa de uma vez para mostrar Clientes e Tarefas. A RLS já filtra o que a pessoa pode ver. */
export type Carga = {
  hoje: string
  eu: { id: string; nome: string; papel: 'admin' | 'gestor' | 'membro'; email: string }
  pessoas: { id: string; nome: string }[]
  clientes: { id: string; nome: string; cor: string; email: string; status: StatusCliente; segmento: string; desde: string }[]
  campoSegmento: string | null
  etiquetas?: { id?: string; espacoId: string; nome: string; cor: string }[]
  espacos: { id: string | null; paiId?: string | null; nome: string; icone: string; cor?: string; pastas: { id: string | null; nome: string; cor?: string; icone?: string; listas: ListaCarga[] }[] }[]
  status: Record<string, StatusLista[]>
  tarefas: TarefaCarga[]
  comentarios: { id: string; autorId: string; tarefaId: string; autor: string; texto: string; em: string }[]
  recorrencias: { tarefaId: string; frequencia: Frequencia; cada: number; antecedencia: number; ativa: boolean }[]
  modelos: ModeloTarefa[]
  marcas: { clienteId: string; dia: string }[]
  favoritas: string[]
  campos: { id: string; espacoId: string | null; nome: string; tipo: TipoCampoPersonalizado; opcoes: string[]; cor?: string; icone?: string; coresDasOpcoes?: Record<string, string>; efeitosDasOpcoes?: Record<string, Aparencia>; formula?: string; formato?: ConfigCampo['formato']; decimals?: number }[]
  camposDasListas: { listaId: string; campoId: string }[]
  valores: { tarefaId: string; campoId: string; valor: Json }[]
  posts: PostCarga[]
  visoes: { id: string; listaId: string; tipo: string; privada: boolean; fixada: boolean; minha: boolean }[]
}

export type ListaCarga = { id: string; nome: string; cor?: string; icone?: string }

export type TarefaCarga = {
  id: string
  titulo: string
  paiId: string | null
  listaId: string
  statusId: string
  clienteId: string
  prioridade: Prioridade
  inicio: string | null
  prazo: string | null
  estimativaMin: number | null
  tempoSeg: number
  responsaveis: { id: string; nome: string }[]
  etiquetas: string[]
  descricao: Json | null
  criadoPor: string
  criadaEm: string
}

export type DetalhesTarefa = {
  historico: { quem: string; texto: string; em: string }[]
  anexos: { id: string; nome: string; tamanho: number; url: string; tipo: string }[]
}

const LOTE = 1000

/** O banco devolve no máximo 1000 linhas por consulta: busca em lotes até acabar. */
async function todas<T>(consulta: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const saida: T[] = []
  for (let de = 0; ; de += LOTE) {
    const lote = dados(await consulta(de, de + LOTE - 1))
    saida.push(...lote)
    if (lote.length < LOTE) return saida
  }
}

const resumoDasListas = (listas: ListaCarga[]) => listas.map((l) => ({ id: l.id, nome: l.nome, cor: l.cor, icone: l.icone }))

function pastasDe(espaco: { pastas: NoPasta[]; listas: ListaCarga[] }): Carga['espacos'][number]['pastas'] {
  return [
    ...espaco.pastas.map((p) => ({ id: p.id as string | null, nome: p.nome, cor: p.cor, icone: p.icone, listas: resumoDasListas(p.listas) })),
    // A interface só mostra listas dentro de pastas: as soltas aparecem juntas em "Sem pasta".
    ...(espaco.listas.length ? [{ id: null, nome: 'Sem pasta', listas: resumoDasListas(espaco.listas) }] : []),
  ]
}

function achatar(espacos: NoEspaco[], paiId: string | null = null): Carga['espacos'] {
  return espacos.flatMap((e) => [{ id: e.id, paiId, nome: e.nome, icone: e.icone, cor: e.cor, pastas: pastasDe(e) }, ...achatar(e.filhos, e.id)])
}

export async function carregarDados(sb: Supabase, eu: Perfil, email: string): Promise<Carga> {
  const hoje = dataDeHoje(new Date())
  const semanaPassada = new Date(Date.parse(`${hoje}T00:00:00Z`) - 7 * 864e5).toISOString().slice(0, 10)
  const inicioDoAno = `${hoje.slice(0, 4)}-01-01`
  const [arvore, tarefas, descricoes, clientes, datas, camposCliente, valoresCliente, pessoas, marcas, favoritas, comentarios, campos, ligacoes, valores, visoes, posts, recorrencias, modelos, etiquetas] = await Promise.all([
    listarArvore(sb),
    listarTarefas(sb, { todas: true }, lerFiltros({}), hoje),
    todas((de, ate) => sb.from('tasks').select('id, description').is('archived_at', null).not('description', 'is', null).order('id').range(de, ate)),
    listarClientes(sb),
    todas((de, ate) => sb.from('clients').select('id, created_at').order('id').range(de, ate)),
    listarCamposCliente(sb),
    valoresDosClientes(sb),
    listarEquipe(sb),
    marcasDeTrabalhoDesde(sb, semanaPassada < inicioDoAno ? semanaPassada : inicioDoAno),
    listasFavoritas(sb),
    todas((de, ate) => sb.from('comments').select('id, task_id, author_id, body, created_at, profiles!comments_author_id_fkey(full_name)').order('created_at').order('id').range(de, ate)),
    todas((de, ate) => sb.from('custom_fields').select('id, space_id, name, type, config, color, icon').is('archived_at', null).order('position').order('id').range(de, ate)),
    todas((de, ate) => sb.from('list_custom_fields').select('list_id, field_id').order('position').order('field_id').order('list_id').range(de, ate)),
    todas((de, ate) => sb.from('task_custom_field_values').select('task_id, field_id, value').order('task_id').order('field_id').range(de, ate)),
    todas((de, ate) => sb.from('list_views').select('id, list_id, kind, is_private, pinned, created_by').order('position').order('id').range(de, ate)),
    carregarPosts(sb),
    todas((de, ate) => sb.from('task_recurrences').select('task_id, frequency, every, lead_days, active').order('task_id').range(de, ate)),
    listarModelos(sb),
    todas((de, ate) => sb.from('tags').select('id, space_id, name, color').order('name').order('id').range(de, ate)),
  ])

  const espacos = achatar(arvore.espacos)
  if (arvore.pastasRaiz.length || arvore.listasRaiz.length) {
    espacos.push({ id: null, nome: 'Sem espaço', icone: '', pastas: pastasDe({ pastas: arvore.pastasRaiz, listas: arvore.listasRaiz }) })
  }
  const idsDasListas = espacos.flatMap((e) => e.pastas.flatMap((p) => p.listas.map((l) => l.id)))
  const status = await statusDasListas(sb, idsDasListas)

  const visiveis = new Set(idsDasListas)
  const descricaoDe = new Map(descricoes.map((d) => [d.id, d.description]))
  const desde = new Map(datas.map((d) => [d.id, d.created_at.slice(0, 10)]))
  const nicho = camposCliente.find((c) => /nicho|segmento/i.test(c.nome))

  return {
    hoje,
    eu: { id: eu.id, nome: eu.nome, papel: eu.papel as 'admin' | 'gestor' | 'membro', email },
    pessoas: pessoas.map((p) => ({ id: p.id, nome: p.nome })),
    clientes: clientes.map((c) => ({
      id: c.id, nome: c.nome, cor: c.cor, email: c.email ?? '', status: c.status, desde: desde.get(c.id) ?? '',
      segmento: nicho ? (valoresCliente[c.id]?.[nicho.id] ?? '') : '',
    })),
    campoSegmento: nicho?.id ?? null,
    espacos,
    status,
    tarefas: tarefas.filter((t) => visiveis.has(t.listaId)).map((t) => ({
      id: t.id, titulo: t.titulo, paiId: t.paiId, listaId: t.listaId, statusId: t.statusId, clienteId: t.clienteId, prioridade: t.prioridade,
      inicio: t.inicio ?? null, prazo: t.prazo ?? null, estimativaMin: t.estimativaMin ?? null, tempoSeg: t.tempoSeg ?? 0,
      responsaveis: t.responsaveis.map((r) => ({ id: r.id, nome: r.nome })), etiquetas: t.tags.map((x) => x.nome),
      descricao: (descricaoDe.get(t.id) ?? null) as Json | null, criadoPor: t.criadoPorNome ?? '', criadaEm: t.criadaEm ?? "",
    })),
    recorrencias: recorrencias.map((r) => ({ tarefaId: r.task_id, frequencia: r.frequency as Frequencia, cada: r.every, antecedencia: r.lead_days, ativa: r.active })),
    modelos,
    etiquetas: etiquetas.map((e) => ({ id: e.id, espacoId: e.space_id, nome: e.name, cor: e.color })),
    comentarios: comentarios.map((c) => ({ id: c.id, autorId: c.author_id, tarefaId: c.task_id, autor: c.profiles?.full_name ?? '', texto: c.body, em: c.created_at })),
    marcas,
    favoritas: favoritas.map((f) => f.id),
    campos: campos.map((c) => {
      const config = (c.config ?? {}) as ConfigCampo & { optionColors?: Record<string, string>; optionEffects?: Record<string, Aparencia> }
      const formula = c.type === 'formula' ? { formula: config.formula, formato: config.formato, decimals: typeof config.decimals === 'number' ? config.decimals : undefined } : {}
      return { id: c.id, espacoId: c.space_id, nome: c.name, tipo: c.type as TipoCampoPersonalizado, opcoes: Array.isArray(config.options) ? config.options.map(String) : [], cor: c.color, icone: c.icon, coresDasOpcoes: config.optionColors, efeitosDasOpcoes: config.optionEffects, ...formula }
    }),
    // Lista criada depois que o campo passou a valer para a pasta, o espaço ou todos também o recebe.
    camposDasListas: completarLigacoes(
      ligacoes.map((l) => ({ listaId: l.list_id, campoId: l.field_id })),
      campos.map((c) => ({ id: c.id, alcance: lerAlcance(c.config) })),
      listasDoAlcance(
        espacos.flatMap((e) => e.pastas.flatMap((p) => p.listas.map((l) => ({ id: l.id, espacoId: e.id, pastaId: p.id })))),
        espacos.flatMap((e) => (e.id ? [{ id: e.id, paiId: e.paiId }] : [])),
      ),
    ),
    valores: valores.map((v) => ({ tarefaId: v.task_id, campoId: v.field_id, valor: v.value })),
    posts,
    visoes: visoes.map((v) => ({ id: v.id, listaId: v.list_id, tipo: v.kind, privada: v.is_private, fixada: v.pinned, minha: v.created_by === eu.id })),
  }
}

/** Histórico completo e arquivos dos comentários, buscados só quando a tarefa é aberta. */
export async function buscarDetalhes(sb: Supabase, tarefaId: string): Promise<DetalhesTarefa> {
  const { data: tarefa, error } = await sb.from('tasks').select('list_id').eq('id', tarefaId).single()
  if (error) throw error
  const [atividade, comentarios, status, pessoas, etiquetas, campos] = await Promise.all([
    listarAtividade(sb, tarefaId),
    listarComentarios(sb, tarefaId),
    statusDasListas(sb, [tarefa.list_id]),
    sb.from('profiles').select('id, full_name').then(dados),
    sb.from('tags').select('id, name').then(dados),
    sb.from('custom_fields').select('id, name, type, config').then(dados),
  ])
  const nomes: Parameters<typeof descreverAtividade>[1] = {
    status: Object.fromEntries((status[tarefa.list_id] ?? []).map((s) => [s.id, s.nome])),
    usuarios: Object.fromEntries(pessoas.map((p) => [p.id, p.full_name])),
    tags: Object.fromEntries(etiquetas.map((t) => [t.id, t.name])),
    campos: Object.fromEntries(campos.map((c) => [c.id, { nome: c.name, tipo: c.type as TipoCampoPersonalizado, configuracao: (c.config ?? {}) as object }])),
  }
  return {
    historico: atividade.filter((a) => a.action !== 'created').reverse().map((a) => {
      const quem = a.ator ?? 'Sistema'
      return { quem, texto: descreverAtividade(a, nomes).slice(quem.length + 1), em: a.criadoEm }
    }),
    anexos: comentarios.flatMap((c) => c.anexos.map((a) => ({ id: a.id, nome: a.nome, tamanho: a.tamanho, url: a.url, tipo: a.mime }))),
  }
}

export type NovaTarefa = {
  listaId: string
  titulo: string
  responsaveis: string[]
  paiId: string | null
  statusId: string | null
  clienteId: string | null
  prioridade: Prioridade
  inicio: string | null
  prazo: string | null
  estimativaMin: number | null
  descricao: Json | null
}

/** Cria a tarefa. `aviso` = a tarefa existe, mas parte dos dados não entrou. */
export async function criarTarefaCompleta(sb: Supabase, t: NovaTarefa): Promise<{ id: string; incompleta: unknown }> {
  const id = await criarTarefa(sb, { listaId: t.listaId, titulo: t.titulo.trim(), responsaveis: t.responsaveis, paiId: t.paiId, statusId: t.statusId })
  try {
    await atualizarTarefa(sb, id, { prioridade: t.prioridade, inicio: t.inicio ?? null, prazo: t.prazo ?? null, estimativaMin: t.estimativaMin ?? undefined, descricao: t.descricao ?? undefined })
    // Subtarefa herda o cliente da tarefa principal no banco.
    if (!t.paiId && t.clienteId) await definirTagCliente(sb, id, t.clienteId)
    return { id, incompleta: null }
  } catch (e) {
    return { id, incompleta: e }
  }
}

export async function criarClienteSimples(sb: Supabase, nome: string, cor: string): Promise<string> {
  const { data, error } = await sb.from('clients').insert({ name: nome, color: cor }).select('id').single()
  if (error) throw error
  return data.id
}

/** Cria a lista e devolve os status que o banco deu a ela. */
export async function criarListaComStatus(sb: Supabase, d: { espacoId: string | null; pastaId: string | null; nome: string }): Promise<{ id: string; status: StatusLista[] }> {
  const id = await criarLista(sb, { ...d, mes: null, cor: '#70262d', icone: 'layers-3', emoji: null })
  return { id, status: (await statusDasListas(sb, [id]))[id] ?? [] }
}

export { atualizarCadastro, criarVisao, definirFavorita, definirFixada, excluirVisao, type VisaoTarefas }
