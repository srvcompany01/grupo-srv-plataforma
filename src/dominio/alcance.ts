/**
 * Onde um campo personalizado aparece, como no ClickUp: em listas, pastas, espaços ou em todos os espaços.
 * Fica em custom_fields.config.alcance. A ligação com cada lista (list_custom_fields) continua sendo gravada;
 * o alcance diz de onde ela vem e vale também para as listas criadas depois.
 * A mesma regra está no banco (função campo_cobre_lista, migração 98).
 */
export type Alcance = {
  todos?: boolean
  espacos?: string[]
  pastas?: string[]
  /** Listas escolhidas uma a uma. */
  listas?: string[]
  /** Listas de onde o campo foi tirado, mesmo que o espaço ou a pasta o tragam. */
  fora?: string[]
}

/** `espacos` = o espaço da lista e os que estão acima dele. */
export type ListaDoAlcance = { id: string; espacos: string[]; pastaId: string | null }

const textos = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

export function lerAlcance(config: unknown): Alcance {
  const a = (config as { alcance?: Record<string, unknown> } | null)?.alcance
  if (!a || typeof a !== 'object') return {}
  return { todos: a.todos === true, espacos: textos(a.espacos), pastas: textos(a.pastas), listas: textos(a.listas), fora: textos(a.fora) }
}

export function cobre(a: Alcance, lista: ListaDoAlcance): boolean {
  if (a.fora?.includes(lista.id)) return false
  return !!a.todos || !!a.listas?.includes(lista.id) || (!!lista.pastaId && !!a.pastas?.includes(lista.pastaId)) || lista.espacos.some((e) => !!a.espacos?.includes(e))
}

/** Cada lista com os espaços dela e de cima. */
export function listasDoAlcance(
  listas: { id: string; espacoId: string | null; pastaId: string | null }[],
  espacos: { id: string; paiId?: string | null }[],
): ListaDoAlcance[] {
  const pai = new Map(espacos.map((e) => [e.id, e.paiId ?? null]))
  return listas.map((l) => {
    const acima: string[] = []
    for (let e = l.espacoId; e && !acima.includes(e); e = pai.get(e) ?? null) acima.push(e)
    return { id: l.id, espacos: acima, pastaId: l.pastaId }
  })
}

/** As ligações gravadas mais as que o alcance garante (ex.: lista criada depois). */
export function completarLigacoes(
  ligacoes: { listaId: string; campoId: string }[],
  campos: { id: string; alcance: Alcance }[],
  listas: ListaDoAlcance[],
): { listaId: string; campoId: string }[] {
  const tem = new Set(ligacoes.map((l) => `${l.listaId}|${l.campoId}`))
  const saida = [...ligacoes]
  for (const c of campos) {
    if (!c.alcance.todos && !c.alcance.espacos?.length && !c.alcance.pastas?.length && !c.alcance.listas?.length) continue
    for (const l of listas) if (!tem.has(`${l.id}|${c.id}`) && cobre(c.alcance, l)) saida.push({ listaId: l.id, campoId: c.id })
  }
  return saida
}

/** Os locais do campo como a pessoa vê: o alcance e as listas ligadas que nenhum espaço ou pasta explica. */
export function locaisDoCampo(a: Alcance, ligadas: string[], listas: ListaDoAlcance[]): Alcance {
  const amplo: Alcance = { todos: a.todos, espacos: a.espacos ?? [], pastas: a.pastas ?? [], fora: a.fora }
  const soltas = a.todos ? [] : listas.filter((l) => (ligadas.includes(l.id) || a.listas?.includes(l.id)) && !cobre(amplo, l)).map((l) => l.id)
  return { ...amplo, listas: soltas.filter((id) => !a.fora?.includes(id)) }
}
