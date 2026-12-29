import { expect, it } from 'vitest'
import { itensComSubtarefas, selecaoDoGrupo, type PrefSubtarefas } from '@/dominio/subtarefas'

type T = { id: string; parent?: string; feita?: boolean }
const tarefas: T[] = [{ id: 'tema' }, { id: 'post1', parent: 'tema' }, { id: 'post2', parent: 'tema', feita: true }, { id: 'solta' }]
const filhas = (id: string) => tarefas.filter((t) => t.parent === id)
const ids = (pref: Partial<PrefSubtarefas>, passa?: (t: T) => boolean) => itensComSubtarefas(tarefas, filhas, { modo: 'recolhidas', ocultarMae: false, ...pref }, passa).map((t) => t.id)

it('cada modo monta os itens da visualização', () => {
  expect(ids({})).toEqual(['tema', 'solta'])
  expect(ids({ modo: 'expandidas' })).toEqual(['tema', 'post1', 'post2', 'solta'])
  expect(ids({ modo: 'tarefas' })).toEqual(['tema', 'post1', 'post2', 'solta'])
})

it('ocultar a tarefa-mãe deixa as subtarefas e quem não tem subtarefa', () => {
  expect(ids({ ocultarMae: true })).toEqual(['post1', 'post2', 'solta'])
  expect(ids({ modo: 'expandidas', ocultarMae: true }, (t) => !t.feita)).toEqual(['post1', 'solta'])
})

it('marca e desmarca subtarefa sem mexer na seleção dos outros grupos', () => {
  const grupo = selecaoDoGrupo(['outra', 'post1'], ['tema', 'post1', 'post2'])
  expect(grupo.marcadas).toEqual(['post1'])
  expect(grupo.trocar([...grupo.marcadas, 'tema'])).toEqual(['outra', 'post1', 'tema'])
  expect(grupo.trocar([])).toEqual(['outra'])
})
