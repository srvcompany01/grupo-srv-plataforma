/** Liga o avaliador de fórmulas aos campos de uma tarefa. Usado pela tela e pelo servidor. */
import { avaliarFormula, dataDeTexto, trocarReferencias, type Resultado, type Valor } from './formulas'

export type CampoDeFormula = { id: string; nome: string; tipo: string; formula?: string }

/** O que toda tarefa tem. Ausente ou null = sem valor. */
export type TarefaDeFormula = {
  titulo: string; inicio?: string | null; vencimento?: string | null; criadaEm?: string | null; status?: string | null; concluida: boolean
  prioridade?: string | null; estimativaHoras?: number | null; rastreadoHoras?: number | null; responsaveis?: string[]; cliente?: string | null
  etiquetas?: string[]; formato?: string | null; canal?: string | null; departamento?: string | null
}

type Nativo = { nome: string; apelidos: string[]; tipo: 'data' | 'numero' | 'texto' | 'logico'; ler: (t: TarefaDeFormula) => Valor }
const data = (v: string | null | undefined): Valor => (v ? dataDeTexto(v.slice(0, 10)) : null)

export const CAMPOS_DA_TAREFA: Nativo[] = [
  { nome: 'Vencimento', apelidos: ['due date', 'data de vencimento'], tipo: 'data', ler: (t) => data(t.vencimento) },
  { nome: 'Início', apelidos: ['start date', 'data de inicio'], tipo: 'data', ler: (t) => data(t.inicio) },
  { nome: 'Criada em', apelidos: ['date created', 'data de criacao'], tipo: 'data', ler: (t) => data(t.criadaEm) },
  { nome: 'Status', apelidos: [], tipo: 'texto', ler: (t) => t.status || null },
  { nome: 'Concluída', apelidos: [], tipo: 'logico', ler: (t) => t.concluida },
  { nome: 'Prioridade', apelidos: ['priority'], tipo: 'texto', ler: (t) => t.prioridade || null },
  { nome: 'Título', apelidos: ['task name', 'name'], tipo: 'texto', ler: (t) => t.titulo },
  { nome: 'Tempo estimado', apelidos: ['time estimated', 'time estimated in hours'], tipo: 'numero', ler: (t) => t.estimativaHoras ?? null },
  { nome: 'Tempo rastreado', apelidos: ['time tracked', 'time tracked in hours'], tipo: 'numero', ler: (t) => t.rastreadoHoras ?? null },
  { nome: 'Responsáveis', apelidos: ['assignees'], tipo: 'texto', ler: (t) => t.responsaveis ?? [] },
  { nome: 'Cliente', apelidos: [], tipo: 'texto', ler: (t) => t.cliente || null },
  { nome: 'Etiquetas', apelidos: ['tags'], tipo: 'texto', ler: (t) => t.etiquetas ?? [] },
  { nome: 'Formato', apelidos: [], tipo: 'texto', ler: (t) => t.formato || null },
  { nome: 'Canal', apelidos: [], tipo: 'texto', ler: (t) => t.canal || null },
  { nome: 'Departamento', apelidos: [], tipo: 'texto', ler: (t) => t.departamento || null },
]

export const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

export function campoCitado<T extends { id: string; nome: string }>(campos: T[], referencia: string): T | undefined {
  if (referencia.startsWith('#')) return campos.find((c) => c.id === referencia.slice(1))
  const alvo = semAcento(referencia)
  return campos.find((c) => semAcento(c.nome) === alvo)
}
export function nativoCitado(referencia: string): Nativo | undefined {
  const alvo = semAcento(referencia)
  return CAMPOS_DA_TAREFA.find((n) => semAcento(n.nome) === alvo || n.apelidos.includes(alvo))
}

/** Valor gravado no banco → valor da fórmula, conforme o tipo do campo. */
export function valorNaFormula(tipo: string, bruto: unknown): Valor {
  if (bruto === null || bruto === undefined || bruto === '') return null
  if (tipo === 'date') return typeof bruto === 'string' ? dataDeTexto(bruto) : null
  if (tipo === 'checkbox') return bruto === true || bruto === 'sim'
  if (Array.isArray(bruto)) return bruto.map(String)
  if (['number', 'money', 'rating', 'progress_auto', 'progress_manual', 'vote', 'progressAuto', 'progress', 'voting', 'rollup', 'aggregate'].includes(tipo)) {
    const n = typeof bruto === 'number' ? bruto : Number(String(bruto).replace(',', '.'))
    return Number.isFinite(n) ? n : null
  }
  if (typeof bruto === 'number' || typeof bruto === 'boolean') return bruto
  // Lista suspensa só com números também calcula, como no ClickUp.
  return typeof bruto === 'string' ? bruto : null
}

export type AmbienteDeFormula = {
  tarefa: TarefaDeFormula
  campos: CampoDeFormula[]
  /** Valor dos campos que não são fórmula. */
  valorDe: (campo: CampoDeFormula) => Valor
  /** AAAA-MM-DD */
  hoje: string
}

/**
 * Resultado de um campo de fórmula numa tarefa. Sem fórmula escrita (campos criados antes do editor),
 * continua mostrando os dias até o vencimento.
 */
export function calcularCampoDeFormula(campo: CampoDeFormula, ambiente: AmbienteDeFormula, abertos: ReadonlySet<string> = new Set()): Resultado {
  const formula = campo.formula?.trim() || 'DAYS(field("Vencimento"), TODAY())'
  const caminho = new Set(abertos).add(campo.id)
  let problema: string | null = null
  const r = avaliarFormula(formula, (referencia) => {
    const outro = campoCitado(ambiente.campos, referencia)
    if (outro) {
      if (outro.tipo !== 'formula') return ambiente.valorDe(outro)
      if (caminho.has(outro.id) || caminho.size > 8) { problema = `A fórmula de “${outro.nome}” volta para ela mesma.`; return null }
      const x = calcularCampoDeFormula(outro, ambiente, caminho)
      if (!x.ok) { problema = `Erro em “${outro.nome}”: ${x.erro}`; return null }
      return x.valor
    }
    return nativoCitado(referencia)?.ler(ambiente.tarefa)
  }, ambiente.hoje)
  return problema ? { ok: false, erro: problema } : r
}

/** Na hora de gravar, os campos citados viram o identificador: renomear um campo não quebra a fórmula. */
export function formulaParaGravar(formula: string, campos: { id: string; nome: string }[], semId?: (id: string) => boolean): string {
  return trocarReferencias(formula, (ref) => {
    const c = campoCitado(campos, ref)
    return c && !semId?.(c.id) ? `#${c.id}` : null
  })
}
/** No editor, volta a aparecer o nome de cada campo. */
export function formulaParaEditar(formula: string, campos: { id: string; nome: string }[]): string {
  return trocarReferencias(formula, (ref) => (ref.startsWith('#') ? campos.find((c) => c.id === ref.slice(1))?.nome ?? null : null))
}
