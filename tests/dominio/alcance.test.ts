import { describe, expect, it } from 'vitest'
import { cobre, completarLigacoes, listasDoAlcance, locaisDoCampo } from '@/dominio/alcance'

const listas = listasDoAlcance(
  [{ id: 'l1', espacoId: 'sub', pastaId: 'p1' }, { id: 'l2', espacoId: 'e2', pastaId: null }, { id: 'l3', espacoId: null, pastaId: null }],
  [{ id: 'e1' }, { id: 'sub', paiId: 'e1' }, { id: 'e2' }],
)

describe('alcance do campo', () => {
  it('vale para lista, pasta, espaço (com os de baixo) e todos, menos as exceções', () => {
    expect(listas.filter((l) => cobre({ espacos: ['e1'] }, l)).map((l) => l.id)).toEqual(['l1'])
    expect(listas.filter((l) => cobre({ pastas: ['p1'] }, l)).map((l) => l.id)).toEqual(['l1'])
    expect(listas.filter((l) => cobre({ todos: true, fora: ['l2'] }, l)).map((l) => l.id)).toEqual(['l1', 'l3'])
  })

  it('completa as ligações sem repetir', () => {
    expect(completarLigacoes([{ listaId: 'l1', campoId: 'c' }], [{ id: 'c', alcance: { todos: true } }], listas)).toHaveLength(3)
  })

  it('mostra só as listas que espaço ou pasta não explicam', () => {
    expect(locaisDoCampo({ espacos: ['e1'] }, ['l1', 'l2'], listas).listas).toEqual(['l2'])
  })
})
