/** Como as subtarefas aparecem numa visualização, e se a tarefa-mãe (a que tem subtarefas) fica escondida. */
export type ModoSubtarefas = 'recolhidas' | 'expandidas' | 'tarefas'
export type PrefSubtarefas = { modo: ModoSubtarefas; ocultarMae: boolean }

/** Cada subtarefa vira um item próprio: no modo "como tarefas" ou quando a tarefa-mãe está escondida. */
export const subtarefasSoltas = (p: PrefSubtarefas) => p.ocultarMae || p.modo === 'tarefas'

/**
 * Os itens de uma visualização sem árvore (quadro, calendário, gantt…).
 * `tarefas` traz mães e subtarefas; `passa` são os filtros da tela, aplicados a cada item.
 */
export function itensComSubtarefas<T extends { id: string; parent?: string }>(
  tarefas: T[],
  filhasDe: (id: string) => T[],
  pref: PrefSubtarefas,
  passa: (t: T) => boolean = () => true,
): T[] {
  if (subtarefasSoltas(pref)) return tarefas.filter((t) => passa(t) && !(pref.ocultarMae && !t.parent && filhasDe(t.id).length > 0))
  const maes = tarefas.filter((t) => !t.parent && passa(t))
  return pref.modo === 'expandidas' ? maes.flatMap((m) => [m, ...filhasDe(m.id).filter(passa)]) : maes
}

/**
 * Seleção de um grupo da tabela: o que a tabela devolve substitui só o que era daquele grupo.
 * `familia` são as tarefas do grupo e as subtarefas delas.
 */
export function selecaoDoGrupo(selecionadas: string[], familia: string[]) {
  return {
    marcadas: selecionadas.filter((i) => familia.includes(i)),
    trocar: (escolhidas: string[]) => [...selecionadas.filter((i) => !familia.includes(i)), ...escolhidas],
  }
}
