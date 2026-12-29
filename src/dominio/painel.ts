/**
 * Cartões do painel de um espaço ou de uma pasta: o que se guarda, os filtros, os cálculos, o agrupamento dos gráficos
 * e quais endereços podem ser inseridos num quadro. Sem React nem banco: a tela e a IA usam as mesmas regras.
 */

export const TIPOS_CARTAO = ['tarefas', 'portfolio', 'listas', 'pastas', 'calculo', 'grafico', 'tempo', 'notas', 'discussao', 'recursos', 'documentos', 'favoritos', 'recentes', 'atividade', 'insercao'] as const
export type TipoCartao = (typeof TIPOS_CARTAO)[number]
export const FORMAS = ['linha', 'barras', 'pizza', 'anel', 'bateria', 'deitadas'] as const
export type Forma = (typeof FORMAS)[number]
export const OPERACOES = ['contar', 'somar', 'media', 'minimo', 'maximo', 'percentual'] as const
export type Operacao = (typeof OPERACOES)[number]
export const PERIODOS = ['', 'atrasadas', 'hoje', '7dias', '30dias', 'mes', 'comprazo', 'semprazo'] as const
export type Periodo = (typeof PERIODOS)[number]
export const SERVICOS = ['url', 'gdoc', 'gsheet', 'gslides', 'youtube', 'figma', 'typeform', 'miro'] as const
export type Servico = (typeof SERVICOS)[number]

export const NOME_FORMA: Record<Forma, string> = { linha: 'Linhas', barras: 'Barras', pizza: 'Pizza', anel: 'Anel', bateria: 'Bateria', deitadas: 'Barras deitadas' }
export const NOME_OPERACAO: Record<Operacao, string> = { contar: 'Contar', somar: 'Somar', media: 'Média', minimo: 'Menor valor', maximo: 'Maior valor', percentual: '% concluídas' }
export const NOME_PERIODO: Record<Periodo, string> = { '': 'Qualquer prazo', atrasadas: 'Atrasadas', hoje: 'Vencem hoje', '7dias': 'Vencem em 7 dias', '30dias': 'Vencem em 30 dias', mes: 'Vencem neste mês', comprazo: 'Com prazo', semprazo: 'Sem prazo' }
export const NOME_SERVICO: Record<Servico, string> = { url: 'Página (URL)', gdoc: 'Documento Google', gsheet: 'Planilha Google', gslides: 'Apresentação Google', youtube: 'YouTube', figma: 'Figma', typeform: 'Typeform', miro: 'Miro' }

export type Filtro = {
  lista?: string; cliente?: string; status?: string; prioridade?: string; responsavel?: string; etiqueta?: string
  periodo?: Periodo; concluidas: boolean; subtarefas: boolean
}
export const filtroVazio = (parte: Partial<Filtro> = {}): Filtro => ({ concluidas: true, subtarefas: false, ...parte })

export type Cartao = {
  id: string; tipo: TipoCartao; titulo: string
  /** Colunas ocupadas (de 12) e altura em degraus. */
  w: number; h: number
  filtro: Filtro
  forma?: Forma; dimensao?: string; dataCampo?: 'due' | 'start' | 'criada'; intervalo?: 'dia' | 'semana' | 'mes'
  op?: Operacao; medida?: string; ordem?: 'prazo' | 'prioridade' | 'criacao'
  texto?: string; canal?: string; links?: { id: string; titulo: string; url: string }[]; servico?: Servico; url?: string
}

export const LARGURAS = [3, 4, 6, 8, 12] as const
export const ALTURAS = [1, 2, 3] as const
export const MAX_CARTOES = 60

/* ---------- Tarefas ---------- */

export type TarefaPainel = {
  id: string; title: string; list: string; client: string; status: string; priority: string; owners: string[]; tags: string[]
  start: string; due: string; seconds: number; estimate?: number; parent?: string
}
export type ContextoPainel = {
  hoje: string
  /** Dia em que a tarefa foi criada (AAAA-MM-DD) ou "". */
  criada: (id: string) => string
  /** Valor do campo personalizado na tarefa; várias escolhas vêm uma por linha. */
  valor: (tarefaId: string, campoId: string) => string
}

export const concluida = (t: TarefaPainel) => t.status === 'publicado'
export const atrasada = (t: TarefaPainel, hoje: string) => !concluida(t) && !!t.due && t.due < hoje
const somarDias = (dia: string, n: number) => new Date(Date.parse(`${dia}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

function noPeriodo(t: TarefaPainel, p: Periodo, hoje: string): boolean {
  switch (p) {
    case 'atrasadas': return atrasada(t, hoje)
    case 'hoje': return t.due === hoje
    case '7dias': return !!t.due && t.due >= hoje && t.due <= somarDias(hoje, 7)
    case '30dias': return !!t.due && t.due >= hoje && t.due <= somarDias(hoje, 30)
    case 'mes': return t.due.slice(0, 7) === hoje.slice(0, 7)
    case 'comprazo': return !!t.due
    case 'semprazo': return !t.due
    default: return true
  }
}

/** Recebe tarefas e subtarefas juntas; `subtarefas: false` deixa só as principais. */
export function filtrar<T extends TarefaPainel>(tarefas: T[], f: Filtro, hoje: string): T[] {
  return tarefas.filter((t) => (f.subtarefas || !t.parent) && (f.concluidas || !concluida(t))
    && (!f.lista || t.list === f.lista) && (!f.cliente || t.client === f.cliente) && (!f.status || t.status === f.status)
    && (!f.prioridade || t.priority === f.prioridade) && (!f.responsavel || t.owners.includes(f.responsavel))
    && (!f.etiqueta || t.tags.includes(f.etiqueta)) && noPeriodo(t, f.periodo ?? '', hoje))
}

/* ---------- Cálculos ---------- */

/** O número que a medida dá em uma tarefa; null quando a tarefa não tem valor. */
export function numeroDe(t: TarefaPainel, medida: string, ctx: ContextoPainel): number | null {
  if (medida === 'tarefas') return 1
  if (medida === 'tempo') return t.seconds > 0 ? t.seconds : null
  if (medida === 'estimativa') return t.estimate ? t.estimate : null
  if (!medida.startsWith('campo:')) return null
  const bruto = ctx.valor(t.id, medida.slice(6)).trim()
  if (!bruto) return null
  const n = Number(bruto.includes(',') ? bruto.replace(/\./g, '').replace(',', '.') : bruto)
  return Number.isFinite(n) ? n : null
}

export function calcular(tarefas: TarefaPainel[], op: Operacao, medida: string, ctx: ContextoPainel): number | null {
  if (op === 'percentual') return tarefas.length ? Math.round((tarefas.filter(concluida).length / tarefas.length) * 100) : 0
  if (op === 'contar') {
    if (medida === 'tarefas') return tarefas.length
    if (medida.startsWith('campo:')) return tarefas.filter((t) => ctx.valor(t.id, medida.slice(6)).trim()).length
    return tarefas.filter((t) => numeroDe(t, medida, ctx) !== null).length
  }
  const v = tarefas.map((t) => numeroDe(t, medida, ctx)).filter((n): n is number => n !== null)
  if (op === 'somar') return v.reduce((a, b) => a + b, 0)
  if (!v.length) return null
  if (op === 'media') return v.reduce((a, b) => a + b, 0) / v.length
  return op === 'minimo' ? Math.min(...v) : Math.max(...v)
}

/* ---------- Agrupamento ---------- */

export type Grupo<T> = { chave: string; tarefas: T[] }
export const DIMENSOES: [string, string][] = [['status', 'Status'], ['prioridade', 'Prioridade'], ['responsavel', 'Responsável'], ['cliente', 'Cliente'], ['etiqueta', 'Etiqueta'], ['lista', 'Lista'], ['data', 'Data']]

function inicioDoIntervalo(dia: string, intervalo: 'dia' | 'semana' | 'mes'): string {
  if (intervalo === 'dia') return dia
  if (intervalo === 'mes') return `${dia.slice(0, 7)}-01`
  return somarDias(dia, -new Date(`${dia}T00:00:00Z`).getUTCDay())
}
function proximo(dia: string, intervalo: 'dia' | 'semana' | 'mes'): string {
  if (intervalo !== 'mes') return somarDias(dia, intervalo === 'dia' ? 1 : 7)
  const d = new Date(`${dia}T00:00:00Z`)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString().slice(0, 10)
}

/**
 * Separa as tarefas pela dimensão. Quem tem vários responsáveis, etiquetas ou escolhas entra em cada um.
 * `ordem` diz a ordem das chaves conhecidas (status, prioridades, clientes…); "" é "sem valor" e vai para o fim.
 */
export function agrupar<T extends TarefaPainel>(
  tarefas: T[], dimensao: string, ctx: ContextoPainel,
  o: { ordem?: string[]; dataCampo?: 'due' | 'start' | 'criada'; intervalo?: 'dia' | 'semana' | 'mes' } = {},
): Grupo<T>[] {
  const mapa = new Map<string, T[]>()
  const por = (k: string, t: T) => { const l = mapa.get(k); if (l) l.push(t); else mapa.set(k, [t]) }
  if (dimensao === 'data') {
    const intervalo = o.intervalo ?? 'semana', campo = o.dataCampo ?? 'due'
    for (const t of tarefas) { const d = campo === 'criada' ? ctx.criada(t.id) : t[campo]; if (d) por(inicioDoIntervalo(d, intervalo), t) }
    const dias = [...mapa.keys()].sort()
    if (!dias.length) return []
    const todos: string[] = []
    for (let d = dias[0]; d <= dias[dias.length - 1] && todos.length < 1000; d = proximo(d, intervalo)) todos.push(d)
    // Mais que isso não cabe num gráfico: ficam os períodos mais recentes.
    return todos.slice(-60).map((chave) => ({ chave, tarefas: mapa.get(chave) ?? [] }))
  }
  for (const t of tarefas) {
    const chaves = dimensao === 'status' ? [t.status] : dimensao === 'prioridade' ? [t.priority] : dimensao === 'cliente' ? [t.client] : dimensao === 'lista' ? [t.list]
      : dimensao === 'responsavel' ? t.owners : dimensao === 'etiqueta' ? t.tags : dimensao.startsWith('campo:') ? ctx.valor(t.id, dimensao.slice(6)).split('\n').filter(Boolean) : []
    for (const k of chaves.length ? chaves : ['']) por(k, t)
  }
  const ordem = o.ordem ?? []
  const lugar = (k: string) => (k === '' ? 1e9 : ordem.indexOf(k) < 0 ? 1e6 : ordem.indexOf(k))
  return [...mapa].map(([chave, lista]) => ({ chave, tarefas: lista })).sort((a, b) => lugar(a.chave) - lugar(b.chave) || a.chave.localeCompare(b.chave, 'pt-BR'))
}

/* ---------- Inserções ---------- */

const PROIBIDOS = /(^|\.)(gruposrv\.com\.br|vercel\.app|supabase\.co|localhost|local|internal)$/i

/**
 * Endereço que o quadro abre. Só https e, nos serviços conhecidos, só o domínio do próprio serviço.
 * Endereços da própria plataforma ficam de fora: dentro do quadro eles teriam acesso à sessão de quem olha.
 */
export function urlDeInsercao(servico: Servico, texto: string, hostDoApp = ''): { src: string; abrir: string } | { erro: string } {
  let u: URL
  try { u = new URL(texto.trim()) } catch { return { erro: 'Cole o endereço completo, começando com https://' } }
  if (u.protocol !== 'https:') return { erro: 'Por segurança, só endereços https://' }
  if (u.username || u.password) return { erro: 'O endereço não pode ter usuário ou senha.' }
  const host = u.hostname.toLowerCase().replace(/\.$/, '')
  if (!host.includes('.') || /^[\d.]+$/.test(host) || host.startsWith('[') || PROIBIDOS.test(host) || (hostDoApp && host === hostDoApp.split(':')[0].toLowerCase())) return { erro: 'Este endereço não pode ser inserido.' }
  const abrir = u.href
  const de = (...dominios: string[]) => dominios.some((d) => host === d || host.endsWith(`.${d}`))
  const nao = { erro: `Este endereço não é do ${NOME_SERVICO[servico]}.` }
  if (servico === 'url') return { src: u.href, abrir }
  if (servico === 'gdoc' || servico === 'gsheet' || servico === 'gslides') {
    const tipo = { gdoc: 'document', gsheet: 'spreadsheets', gslides: 'presentation' }[servico]
    const m = host === 'docs.google.com' ? u.pathname.match(new RegExp(`^/${tipo}/d/(e/)?([\\w-]+)`)) : null
    if (!m) return nao
    const base = `https://docs.google.com/${tipo}/d/${m[1] ?? ''}${m[2]}`
    const publicado = !!m[1]
    const fim = servico === 'gslides' ? (publicado ? '/embed' : '/preview') : servico === 'gsheet' ? (publicado ? '/pubhtml' : '/preview') : publicado ? '/pub?embedded=true' : '/preview'
    return { src: base + fim, abrir }
  }
  if (servico === 'youtube') {
    let id = ''
    if (host === 'youtu.be') id = u.pathname.slice(1)
    else if (de('youtube.com', 'youtube-nocookie.com')) id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1] ?? ''
    return /^[\w-]{6,20}$/.test(id) ? { src: `https://www.youtube-nocookie.com/embed/${id}`, abrir } : nao
  }
  if (servico === 'figma') {
    if (!de('figma.com')) return nao
    return { src: u.pathname.startsWith('/embed') || host === 'embed.figma.com' ? u.href : `https://www.figma.com/embed?embed_host=share&url=${encodeURIComponent(u.href)}`, abrir }
  }
  if (servico === 'typeform') return de('typeform.com') ? { src: u.href, abrir } : nao
  const quadro = de('miro.com') ? u.pathname.match(/^\/app\/(?:board|live-embed)\/([^/]+)/)?.[1] : undefined
  return quadro ? { src: `https://miro.com/app/live-embed/${quadro}/`, abrir } : nao
}

/* ---------- Guardar e ler ---------- */

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : undefined)
const um = <T extends string | number>(v: unknown, opcoes: readonly T[]) => (opcoes.includes(v as T) ? (v as T) : undefined)
const sem = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as T

/** Aceita o que estiver guardado (ou vier da IA) e devolve um cartão válido; null quando o tipo não existe. */
export function lerCartao(v: unknown): Cartao | null {
  const c = (v ?? {}) as Record<string, unknown>
  const tipo = um(c.tipo, TIPOS_CARTAO)
  if (!tipo || typeof c.id !== 'string' || !c.id) return null
  const f = (c.filtro ?? {}) as Record<string, unknown>
  const filtro: Filtro = {
    ...sem({ lista: texto(f.lista, 200), cliente: texto(f.cliente, 60), status: texto(f.status, 80), prioridade: texto(f.prioridade, 20), responsavel: texto(f.responsavel, 120), etiqueta: texto(f.etiqueta, 80), periodo: um(f.periodo, PERIODOS) }),
    concluidas: f.concluidas !== false, subtarefas: f.subtarefas === true,
  }
  const links = Array.isArray(c.links)
    ? c.links.slice(0, 50).flatMap((l) => { const x = l as Record<string, unknown>; return typeof x?.url === 'string' && /^https?:\/\//i.test(x.url) ? [{ id: String(x.id ?? x.url), titulo: texto(x.titulo, 120) || x.url.slice(0, 120), url: x.url.slice(0, 1000) }] : [] })
    : undefined
  return {
    id: c.id.slice(0, 40), tipo, titulo: texto(c.titulo, 120)?.trim() || 'Cartão',
    w: um(c.w, LARGURAS) ?? 4, h: um(c.h, ALTURAS) ?? 2, filtro,
    ...sem({
      forma: um(c.forma, FORMAS), dimensao: texto(c.dimensao, 80), dataCampo: um(c.dataCampo, ['due', 'start', 'criada'] as const), intervalo: um(c.intervalo, ['dia', 'semana', 'mes'] as const),
      op: um(c.op, OPERACOES), medida: texto(c.medida, 80), ordem: um(c.ordem, ['prazo', 'prioridade', 'criacao'] as const),
      texto: texto(c.texto, 20_000), canal: texto(c.canal, 120), links, servico: um(c.servico, SERVICOS), url: texto(c.url, 2000),
    }),
  }
}

export function lerCartoes(v: unknown): Cartao[] | null {
  const lista = (v as { cartoes?: unknown } | null)?.cartoes
  return Array.isArray(lista) ? lista.slice(0, MAX_CARTOES).map(lerCartao).filter((c): c is Cartao => !!c) : null
}

export function moverCartao(cartoes: Cartao[], id: string, destino: number): Cartao[] {
  const de = cartoes.findIndex((c) => c.id === id)
  if (de < 0) return cartoes
  const novos = [...cartoes]
  const [c] = novos.splice(de, 1)
  novos.splice(Math.max(0, Math.min(novos.length, destino)), 0, c)
  return novos
}

/** A largura e a altura permitidas mais próximas do que a pessoa puxou. */
export const maisProximo = (valor: number, opcoes: readonly number[]) => opcoes.reduce((a, b) => (Math.abs(b - valor) < Math.abs(a - valor) ? b : a))

/* ---------- Galeria ---------- */

export const CATEGORIAS = ['Em destaque', 'Visão geral', 'Personalizados', 'Status', 'Etiquetas', 'Responsáveis', 'Prioridades', 'Tempo', 'Inserções'] as const
export type Categoria = (typeof CATEGORIAS)[number]
export type Modelo = { id: string; nome: string; descricao: string; categorias: Categoria[]; cartao: Omit<Cartao, 'id'> }

const m = (id: string, nome: string, descricao: string, categorias: Categoria[], tipo: TipoCartao, resto: Partial<Cartao> = {}): Modelo =>
  ({ id, nome, descricao, categorias, cartao: { tipo, titulo: nome, w: 4, h: 2, filtro: filtroVazio(), ...resto } })
const grafico = (forma: Forma, dimensao: string, aberto = false): Partial<Cartao> => ({ forma, dimensao, op: 'contar', medida: 'tarefas', filtro: filtroVazio({ concluidas: !aberto }) })
const numero = (f: Partial<Filtro>): Partial<Cartao> => ({ op: 'contar', medida: 'tarefas', w: 3, h: 1, filtro: filtroVazio(f) })
const abertas = (f: Partial<Filtro> = {}) => filtroVazio({ concluidas: false, ...f })

export const MODELOS: Modelo[] = [
  m('tarefas', 'Lista de tarefas', 'Tarefas de tudo que está aqui dentro, com os filtros que você escolher', ['Em destaque', 'Personalizados'], 'tarefas', { w: 6, ordem: 'prazo' }),
  m('atrasadas', 'Tarefas atrasadas', 'O que passou do prazo e não foi concluído', ['Em destaque'], 'tarefas', { w: 6, ordem: 'prazo', filtro: abertas({ periodo: 'atrasadas' }) }),
  m('prazo', 'Prazo próximo', 'O que vence nos próximos 7 dias', ['Em destaque'], 'tarefas', { w: 6, ordem: 'prazo', filtro: abertas({ periodo: '7dias' }) }),
  m('prioritarias', 'Tarefas prioritárias', 'Abertas, da mais urgente para a menos', ['Prioridades'], 'tarefas', { w: 6, ordem: 'prioridade', filtro: abertas() }),
  m('novas', 'Conteúdo novo', 'As tarefas criadas mais recentemente', ['Visão geral'], 'tarefas', { w: 6, ordem: 'criacao' }),
  m('portfolio', 'Portfólio', 'Andamento de cada pasta e lista', ['Em destaque', 'Personalizados'], 'portfolio', { w: 8 }),
  m('calculo', 'Cálculo', 'Contar, somar, média, menor ou maior valor de um campo', ['Em destaque', 'Personalizados'], 'calculo', numero({})),
  m('linha', 'Gráfico de linhas', 'Linhas com qualquer dado, inclusive por data', ['Personalizados'], 'grafico', { ...grafico('linha', 'data'), dataCampo: 'due', intervalo: 'semana', w: 6 }),
  m('barras', 'Gráfico de barras', 'Barras com qualquer dado', ['Personalizados'], 'grafico', { ...grafico('barras', 'cliente'), w: 6 }),
  m('pizza', 'Gráfico de pizza', 'Pizza ou anel com qualquer dado', ['Personalizados'], 'grafico', grafico('pizza', 'status')),
  m('bateria', 'Gráfico de bateria', 'Uma barra dividida pelas partes', ['Personalizados'], 'grafico', { ...grafico('bateria', 'status'), h: 1, w: 6 }),
  m('notas', 'Notas', 'Texto livre para a equipe', ['Em destaque', 'Personalizados'], 'notas'),
  m('discussao', 'Discussão', 'Um canal do Chat dentro do painel', ['Em destaque', 'Personalizados'], 'discussao', { w: 6 }),
  m('recursos', 'Recursos', 'Arquivos enviados nas tarefas daqui', ['Visão geral'], 'recursos'),
  m('documentos', 'Documentos', 'Documentos ligados às listas daqui', ['Visão geral'], 'documentos'),
  m('favoritos', 'Favoritos', 'Listas favoritas e qualquer endereço da web', ['Em destaque', 'Visão geral'], 'favoritos'),
  m('recentes', 'Recentes', 'O que você abriu por último aqui dentro, neste navegador', ['Visão geral'], 'recentes'),
  m('pastas', 'Pastas', 'Todas as pastas deste local', ['Visão geral'], 'pastas', { w: 12 }),
  m('listas', 'Listas', 'Todas as listas com progresso e prazos', ['Visão geral'], 'listas', { w: 12 }),
  m('atividade', 'Atividade recente', 'Comentários e criações mais recentes', ['Visão geral'], 'atividade'),
  m('meu', 'Atribuídas a mim', 'Minhas tarefas abertas daqui', ['Visão geral', 'Responsáveis'], 'tarefas', { ordem: 'prazo', filtro: abertas() }),
  m('status-pizza', 'Carga de trabalho por status', 'Pizza com a divisão por status', ['Em destaque', 'Status'], 'grafico', grafico('pizza', 'status')),
  m('status-bateria', 'Status em bateria', 'Detalhamento dos status numa barra', ['Status'], 'grafico', { ...grafico('bateria', 'status'), h: 1, w: 6 }),
  m('status-barras', 'Status em barras', 'Quantas tarefas há em cada status', ['Status'], 'grafico', grafico('barras', 'status')),
  m('em-andamento', 'Tarefas abertas', 'Quantas tarefas ainda não foram concluídas', ['Status'], 'calculo', numero({ concluidas: false })),
  m('concluidas', 'Tarefas concluídas', 'Quantas tarefas foram concluídas', ['Status'], 'calculo', numero({ status: 'publicado' })),
  m('etiquetas-pizza', 'Uso de etiquetas', 'Pizza das etiquetas usadas', ['Etiquetas'], 'grafico', grafico('pizza', 'etiqueta')),
  m('etiquetas-barras', 'Tarefas por etiqueta', 'Barras por etiqueta', ['Etiquetas'], 'grafico', grafico('deitadas', 'etiqueta')),
  m('responsavel-pizza', 'Tarefas por responsável', 'Pizza com o total de cada pessoa', ['Em destaque', 'Responsáveis'], 'grafico', grafico('pizza', 'responsavel')),
  m('responsavel-abertas', 'Abertas por responsável', 'O que cada pessoa ainda tem a fazer', ['Responsáveis'], 'grafico', grafico('deitadas', 'responsavel', true)),
  m('prioridade-pizza', 'Tarefas por prioridade', 'Pizza das prioridades', ['Prioridades'], 'grafico', grafico('anel', 'prioridade', true)),
  m('cliente-barras', 'Tarefas por cliente', 'Barras por cliente', ['Personalizados'], 'grafico', grafico('deitadas', 'cliente')),
  m('tempo-rastreado', 'Tempo rastreado', 'Tempo registrado nas tarefas, por responsável', ['Tempo'], 'tempo', { dimensao: 'responsavel', medida: 'tempo', w: 6, filtro: filtroVazio({ subtarefas: true }) }),
  m('tempo-estimado', 'Tempo estimado e rastreado', 'Estimativa e tempo registrado em cada lista', ['Tempo'], 'tempo', { dimensao: 'lista', medida: 'estimativa', w: 6, filtro: filtroVazio({ subtarefas: true }) }),
  m('url', 'Inserir página', 'Outra página dentro do painel, por endereço https', ['Inserções'], 'insercao', { servico: 'url', w: 6 }),
  m('gdoc', 'Documento Google', 'Inserir um Documento Google', ['Inserções'], 'insercao', { servico: 'gdoc', w: 6 }),
  m('gsheet', 'Planilha Google', 'Inserir uma Planilha Google', ['Inserções'], 'insercao', { servico: 'gsheet', w: 6 }),
  m('gslides', 'Apresentação Google', 'Inserir uma Apresentação Google', ['Inserções'], 'insercao', { servico: 'gslides', w: 6 }),
  m('youtube', 'YouTube', 'Um vídeo do YouTube', ['Inserções'], 'insercao', { servico: 'youtube', w: 6 }),
  m('figma', 'Figma', 'Um protótipo do Figma', ['Inserções'], 'insercao', { servico: 'figma', w: 6 }),
  m('typeform', 'Typeform', 'Um formulário do Typeform', ['Inserções'], 'insercao', { servico: 'typeform', w: 6 }),
  m('miro', 'Miro', 'Um quadro do Miro', ['Inserções'], 'insercao', { servico: 'miro', w: 6 }),
]

/** O painel de quem ainda não mexeu em nada: o que a visão geral já mostrava, agora em cartões. */
export function cartoesPadrao(comPastas: boolean): Cartao[] {
  const de = (modelo: string, id: string, resto: Partial<Cartao> = {}): Cartao => ({ ...structuredClone(MODELOS.find((x) => x.id === modelo)!.cartao), id, ...resto })
  return [
    de('em-andamento', 'p-abertas'),
    de('calculo', 'p-atraso', { titulo: 'Em atraso', filtro: abertas({ periodo: 'atrasadas' }) }),
    de('calculo', 'p-pct', { titulo: 'Concluídas', op: 'percentual' }),
    de('calculo', 'p-total', { titulo: 'Total de tarefas' }),
    de('recentes', 'p-recentes'),
    de('documentos', 'p-docs'),
    de('favoritos', 'p-favoritos'),
    ...(comPastas ? [de('pastas', 'p-pastas', { h: 2 as const })] : []),
    de('listas', 'p-listas'),
    de('status-barras', 'p-status', { titulo: 'Tarefas por status', forma: 'deitadas', w: 6 }),
    de('responsavel-abertas', 'p-pessoas', { titulo: 'Tarefas abertas por pessoa', w: 6 }),
    de('prazo', 'p-prazos', { titulo: 'Próximos vencimentos', filtro: abertas({ periodo: 'comprazo' }) }),
    de('atividade', 'p-atividade', { w: 6 }),
  ]
}
